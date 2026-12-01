import { NextResponse } from "next/server";
import { z } from "zod";
import { createSlidingWindowRateLimiter } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/request-ip";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_TTS_BODY_BYTES = 4 * 1024;
const GEMINI_TTS_TIMEOUT_MS = 20_000;
const DEFAULT_TTS_MODEL = "gemini-3.8-flash-tts";
const DEFAULT_TTS_VOICE = "Sulafat";
const CONSULTANT_TTS_STYLE = "warm, friendly";
const GEMINI_INTERACTIONS_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/interactions";

const perIpLimiter = createSlidingWindowRateLimiter({
  limit: 240,
  windowMs: 10 * 60_000,
});

const globalBurstLimiter = createSlidingWindowRateLimiter({
  limit: 1200,
  windowMs: 10 * 60_000,
});

const ttsRequestSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Teks untuk suara tidak boleh kosong.")
    .max(500, "Teks suara maksimal 500 karakter per bubble."),
});

interface InteractionContentBlock {
  type?: string;
  data?: string;
  mime_type?: string;
}

interface InteractionStep {
  type?: string;
  content?: InteractionContentBlock[];
}

interface GeminiInteractionResponse {
  steps?: InteractionStep[];
}

/**
 * Resets in-memory TTS rate limiters (intended for deterministic integration tests).
 */
export function resetTtsRateLimiter(): void {
  perIpLimiter.reset();
  globalBurstLimiter.reset();
}

class UpstreamHttpError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`Gemini TTS HTTP ${status}`);
    this.name = "UpstreamHttpError";
    this.status = status;
  }
}

function logTtsTelemetry(params: {
  status: number;
  durationMs: number;
  chars: number;
  bytes: number;
  rateLimited: boolean;
  upstreamStatus?: number;
}): void {
  console.info(
    JSON.stringify({
      route: "/api/ai/tts",
      ...params,
    })
  );
}

function extractLastAudioBlock(
  payload: GeminiInteractionResponse
): { data: string; mimeType: string } | null {
  const steps = Array.isArray(payload.steps) ? payload.steps : [];
  let found: { data: string; mimeType: string } | null = null;

  for (const step of steps) {
    if (step?.type !== "model_output" || !Array.isArray(step.content)) continue;
    for (const item of step.content) {
      if (item?.type === "audio" && typeof item.data === "string" && item.data.trim().length > 0) {
        const mimeType =
          typeof item.mime_type === "string" && item.mime_type.startsWith("audio/")
            ? item.mime_type
            : "audio/wav";
        found = { data: item.data.trim(), mimeType };
      }
    }
  }

  return found;
}

/**
 * Synthesizes a single short AI interview bubble into a WAV audio clip using
 * Gemini 3.8 Flash TTS via the Interactions API (store: false, no PII logging).
 */
export async function POST(request: Request): Promise<NextResponse> {
  const startedAt = Date.now();
  let charCount = 0;

  const clientIp = getClientIp(request);
  const ipLimit = perIpLimiter.check(clientIp);
  const globalLimit = globalBurstLimiter.check("__global__");

  if (!ipLimit.allowed || !globalLimit.allowed) {
    const retryAfter = Math.max(ipLimit.retryAfterSeconds, globalLimit.retryAfterSeconds, 1);
    logTtsTelemetry({
      status: 429,
      durationMs: Date.now() - startedAt,
      chars: charCount,
      bytes: 0,
      rateLimited: true,
    });
    return NextResponse.json(
      {
        error:
          "Batas penggunaan layanan suara AI sementara tercapai. Coba lagi beberapa saat lagi.",
      },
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
    if (Number.isFinite(parsedLength) && parsedLength > MAX_TTS_BODY_BYTES) {
      logTtsTelemetry({
        status: 413,
        durationMs: Date.now() - startedAt,
        chars: charCount,
        bytes: 0,
        rateLimited: false,
      });
      return NextResponse.json(
        { error: "Ukuran teks suara melebihi batas maksimal 4KB." },
        { status: 413 }
      );
    }
  }

  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    logTtsTelemetry({
      status: 400,
      durationMs: Date.now() - startedAt,
      chars: charCount,
      bytes: 0,
      rateLimited: false,
    });
    return NextResponse.json({ error: "Gagal membaca body permintaan suara." }, { status: 400 });
  }

  if (Buffer.byteLength(rawBody, "utf8") > MAX_TTS_BODY_BYTES) {
    logTtsTelemetry({
      status: 413,
      durationMs: Date.now() - startedAt,
      chars: charCount,
      bytes: 0,
      rateLimited: false,
    });
    return NextResponse.json(
      { error: "Ukuran teks suara melebihi batas maksimal 4KB." },
      { status: 413 }
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawBody);
  } catch {
    logTtsTelemetry({
      status: 400,
      durationMs: Date.now() - startedAt,
      chars: charCount,
      bytes: 0,
      rateLimited: false,
    });
    return NextResponse.json(
      { error: "Format JSON permintaan suara tidak valid." },
      { status: 400 }
    );
  }

  const validation = ttsRequestSchema.safeParse(parsedJson);
  if (!validation.success) {
    const firstIssue = validation.error.issues[0]?.message ?? "Permintaan suara tidak valid.";
    logTtsTelemetry({
      status: 400,
      durationMs: Date.now() - startedAt,
      chars: charCount,
      bytes: 0,
      rateLimited: false,
    });
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  const { text } = validation.data;
  charCount = text.length;

  const serverKey = process.env.GEMINI_API_KEY?.trim() || "";
  if (!serverKey) {
    logTtsTelemetry({
      status: 503,
      durationMs: Date.now() - startedAt,
      chars: charCount,
      bytes: 0,
      rateLimited: false,
    });
    return NextResponse.json(
      {
        error:
          "Layanan suara AI sedang tidak tersedia karena konfigurasi GEMINI_API_KEY server belum aktif.",
      },
      { status: 503 }
    );
  }

  const modelName = process.env.AI_TTS_MODEL_NAME?.trim() || DEFAULT_TTS_MODEL;
  const voiceName = process.env.AI_TTS_VOICE?.trim() || DEFAULT_TTS_VOICE;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEMINI_TTS_TIMEOUT_MS);
  const onClientAbort = () => controller.abort();
  request.signal.addEventListener("abort", onClientAbort, { once: true });

  try {
    const upstreamResponse = await fetch(GEMINI_INTERACTIONS_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": serverKey,
        "Api-Revision": "2026-05-20",
      },
      body: JSON.stringify({
        model: modelName,
        store: false,
        input: [
          {
            type: "user_input",
            content: [
              {
                type: "text",
                text,
                annotations: [
                  {
                    type: "speech_metadata",
                    style: CONSULTANT_TTS_STYLE,
                  },
                ],
              },
            ],
          },
        ],
        response_format: {
          type: "audio",
        },
        generation_config: {
          speech_config: [{ voice: voiceName }],
        },
      }),
      signal: controller.signal,
    });

    if (!upstreamResponse.ok) {
      throw new UpstreamHttpError(upstreamResponse.status);
    }

    const payload = (await upstreamResponse.json()) as GeminiInteractionResponse;
    const audioBlock = extractLastAudioBlock(payload);
    if (!audioBlock) {
      throw new Error("Empty Gemini TTS audio output");
    }

    const audioBuffer = Buffer.from(audioBlock.data, "base64");
    if (audioBuffer.length === 0) {
      throw new Error("Decoded Gemini TTS audio buffer is empty");
    }

    logTtsTelemetry({
      status: 200,
      durationMs: Date.now() - startedAt,
      chars: charCount,
      bytes: audioBuffer.length,
      rateLimited: false,
    });

    return new NextResponse(new Uint8Array(audioBuffer), {
      status: 200,
      headers: {
        "Content-Type": audioBlock.mimeType,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    const isAbort = error instanceof Error && error.name === "AbortError";
    const upstreamStatus = error instanceof UpstreamHttpError ? error.status : undefined;
    const isUpstreamQuota = upstreamStatus === 429;
    const status = isAbort ? 504 : isUpstreamQuota ? 429 : 502;
    logTtsTelemetry({
      status,
      durationMs: Date.now() - startedAt,
      chars: charCount,
      bytes: 0,
      rateLimited: isUpstreamQuota,
      ...(upstreamStatus !== undefined ? { upstreamStatus } : {}),
    });
    return NextResponse.json(
      {
        error: isAbort
          ? "Layanan suara AI membutuhkan waktu terlalu lama."
          : isUpstreamQuota
            ? "Kuota layanan suara AI sementara tercapai. Percakapan tetap berjalan dalam mode teks."
            : "Layanan suara AI sedang sibuk atau mengalami gangguan sementara.",
      },
      {
        status,
        ...(isUpstreamQuota ? { headers: { "Retry-After": "60" } } : {}),
      }
    );
  } finally {
    clearTimeout(timer);
    request.signal.removeEventListener("abort", onClientAbort);
  }
}
