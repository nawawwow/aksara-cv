import { NextResponse } from "next/server";
import { cvDocumentSchema, normalizeLegacyCvInput } from "@/lib/cv-schema";
import { buildCvDocxBuffer, sanitizeDownloadFilename } from "@/lib/docx-builder";

const MAX_DOCX_PAYLOAD_BYTES = 512 * 1024;

function logExportTelemetry(status: number, durationMs: number): void {
  console.info(
    JSON.stringify({
      route: "/api/export/docx",
      status,
      durationMs,
      templateId: "harvard",
    })
  );
}

/**
 * Generates an ATS-compliant single-column Pure Harvard .docx document from a validated CvDocument JSON payload.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const startedAt = Date.now();

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const parsedLength = Number(contentLengthHeader);
    if (Number.isFinite(parsedLength) && parsedLength > MAX_DOCX_PAYLOAD_BYTES) {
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

  if (Buffer.byteLength(rawBody, "utf8") > MAX_DOCX_PAYLOAD_BYTES) {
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
    const firstMessage = validation.error.issues[0]?.message ?? "Data CV tidak valid.";
    logExportTelemetry(400, Date.now() - startedAt);
    return NextResponse.json({ error: firstMessage }, { status: 400 });
  }

  const doc = validation.data;
  if (doc.fullName.trim().length < 2) {
    logExportTelemetry(400, Date.now() - startedAt);
    return NextResponse.json(
      { error: "Isi nama lengkap Anda (minimal 2 karakter) sebelum mengunduh DOCX." },
      { status: 400 }
    );
  }

  const docxBuffer = await buildCvDocxBuffer(doc);
  const filename = sanitizeDownloadFilename(doc.fullName);

  logExportTelemetry(200, Date.now() - startedAt);

  return new NextResponse(new Uint8Array(docxBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
