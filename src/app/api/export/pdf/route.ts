import { NextResponse } from "next/server";
import { cvDocumentSchema, normalizeLegacyCvInput } from "@/lib/cv-schema";
import { buildCvPdfBuffer, sanitizePdfDownloadFilename } from "@/lib/pdf-builder";
import { createSlidingWindowRateLimiter } from "@/lib/rate-limit";

export const runtime = "nodejs";

const MAX_PDF_PAYLOAD_BYTES = 512 * 1024;

const pdfPerIpLimiter = createSlidingWindowRateLimiter({
  limit: 30,
  windowMs: 60_000,
});

/**
 * Resets in-memory PDF export rate limiter (intended for deterministic integration tests).
 */
export function resetPdfRateLimiter(): void {
  pdfPerIpLimiter.reset();
}

function getClientIp(request: Request): string {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0]?.trim();
    if (first) return first;
  }

  return "unknown";
}

function toSafeIndonesianValidationMessage(rawMessage: string | undefined): string {
  if (!rawMessage) return "Data CV tidak valid. Periksa kembali isian formulir Anda.";
  if (/^Invalid input|^Expected |received undefined/i.test(rawMessage)) {
    return "Data CV tidak lengkap atau tidak sesuai format yang diharapkan.";
  }
  return rawMessage;
}

function logExportTelemetry(status: number, durationMs: number): void {
  console.info(
    JSON.stringify({
      route: "/api/export/pdf",
      status,
      durationMs,
      templateId: "harvard",
    })
  );
}

/**
 * Generates an ATS-compliant single-column Pure Harvard vector .pdf document from a validated CvDocument JSON payload.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const startedAt = Date.now();

  const limitResult = pdfPerIpLimiter.check(getClientIp(request));
  if (!limitResult.allowed) {
    const retryAfter = Math.max(limitResult.retryAfterSeconds, 1);
    logExportTelemetry(429, Date.now() - startedAt);
    return NextResponse.json(
      { error: "Terlalu banyak permintaan ekspor PDF. Silakan tunggu beberapa saat." },
      {
        status: 429,
        headers: {
          "Retry-After": String(retryAfter),
        },
      }
    );
  }

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const parsedLength = Number(contentLengthHeader);
    if (Number.isFinite(parsedLength) && parsedLength > MAX_PDF_PAYLOAD_BYTES) {
      logExportTelemetry(413, Date.now() - startedAt);
      return NextResponse.json(
        { error: "Ukuran data CV melebihi batas maksimal 512KB." },
        { status: 413 }
      );
    }
  }

  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    logExportTelemetry(400, Date.now() - startedAt);
    return NextResponse.json({ error: "Gagal membaca body permintaan." }, { status: 400 });
  }

  if (Buffer.byteLength(rawBody, "utf8") > MAX_PDF_PAYLOAD_BYTES) {
    logExportTelemetry(413, Date.now() - startedAt);
    return NextResponse.json(
      { error: "Ukuran data CV melebihi batas maksimal 512KB." },
      { status: 413 }
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawBody);
  } catch {
    logExportTelemetry(400, Date.now() - startedAt);
    return NextResponse.json({ error: "Format JSON permintaan tidak valid." }, { status: 400 });
  }

  const validation = cvDocumentSchema.safeParse(normalizeLegacyCvInput(parsedJson));
  if (!validation.success) {
    const safeMessage = toSafeIndonesianValidationMessage(validation.error.issues[0]?.message);
    logExportTelemetry(400, Date.now() - startedAt);
    return NextResponse.json({ error: safeMessage }, { status: 400 });
  }

  const doc = validation.data;
  if (doc.fullName.trim().length < 2) {
    logExportTelemetry(400, Date.now() - startedAt);
    return NextResponse.json(
      { error: "Isi nama lengkap Anda (minimal 2 karakter) sebelum mengunduh PDF." },
      { status: 400 }
    );
  }

  try {
    const pdfBuffer = await buildCvPdfBuffer(doc);
    const filename = sanitizePdfDownloadFilename(doc.fullName);

    logExportTelemetry(200, Date.now() - startedAt);

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    logExportTelemetry(500, Date.now() - startedAt);
    return NextResponse.json(
      { error: "Gagal menyusun file PDF di server. Silakan coba lagi beberapa saat." },
      { status: 500 }
    );
  }
}
