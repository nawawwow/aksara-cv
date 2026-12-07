import { NextResponse } from "next/server";
import { z } from "zod";
import {
  buildRateLimitResponse,
  classifyUpstreamAiError,
  createAiRouteRateLimiter,
  logAiRouteTelemetry,
  parseJsonRequestBody,
} from "@/lib/ai-route-guard";
import { callGeminiInteractionsTts } from "@/lib/gemini-client";
import { recordUsageMetric } from "@/lib/usage-metrics";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_TTS_BODY_BYTES = 8 * 1024;
const GEMINI_TTS_TIMEOUT_MS = 20_000;
const DEFAULT_TTS_MODEL = "gemini-3.8-flash-tts";
const FALLBACK_TTS_MODEL = "gemini-3.8-flash-lite-tts";
const DEFAULT_TTS_VOICE = "Sulafat";
const CONSULTANT_TTS_STYLE = "warm, friendly";

const ttsRateLimiter = createAiRouteRateLimiter({
  ipLimit: 240,
  globalLimit: 1200,
  windowMs: 10 * 60_000,
  keyPrefix: "tts",
});

const ttsRequestSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Teks untuk suara tidak boleh kosong.")
    .max(1500, "Teks suara maksimal 1500 karakter per giliran."),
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
  ttsRateLimiter.reset();
}

function logTtsTelemetry(params: {
  status: number;
  durationMs: number;
  chars: number;
  bytes: number;
  rateLimited: boolean;
  upstreamStatus?: number;
}): void {
  logAiRouteTelemetry("/api/ai/tts", params);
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

  const limitCheck = await ttsRateLimiter.checkAsync(request);
  if (!limitCheck.allowed) {
    logTtsTelemetry({
      status: 429,
      durationMs: Date.now() - startedAt,
      chars: charCount,
      bytes: 0,
      rateLimited: true,
    });
    return buildRateLimitResponse(
      "Batas penggunaan layanan suara AI sementara tercapai. Coba lagi beberapa saat lagi.",
      limitCheck.retryAfterSeconds
    );
  }

  const parsedBody = await parseJsonRequestBody(request, {
    maxBytes: MAX_TTS_BODY_BYTES,
    tooLargeError: "Ukuran teks suara melebihi batas maksimal 8KB.",
    invalidJsonError: "Format JSON permintaan suara tidak valid.",
    readError: "Gagal membaca body permintaan suara.",
  });

  if (!parsedBody.ok) {
    logTtsTelemetry({
      status: parsedBody.status,
      durationMs: Date.now() - startedAt,
      chars: charCount,
      bytes: 0,
      rateLimited: false,
    });
    return NextResponse.json({ error: parsedBody.error }, { status: parsedBody.status });
  }

  const validation = ttsRequestSchema.safeParse(parsedBody.data);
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

  const customModel = process.env.AI_TTS_MODEL_NAME?.trim() || "";
  const primaryModelName = customModel || DEFAULT_TTS_MODEL;
  const voiceName = process.env.AI_TTS_VOICE?.trim() || DEFAULT_TTS_VOICE;

  const synthesizeWithModel = async (targetModel: string): Promise<GeminiInteractionResponse> => {
    return (await callGeminiInteractionsTts({
      apiKey: serverKey,
      modelName: targetModel,
      voiceName,
      style: CONSULTANT_TTS_STYLE,
      text,
      timeoutMs: GEMINI_TTS_TIMEOUT_MS,
      signal: request.signal,
    })) as GeminiInteractionResponse;
  };

  try {
    let payload: GeminiInteractionResponse;
    try {
      payload = await synthesizeWithModel(primaryModelName);
    } catch (primaryError) {
      const primaryClassified = classifyUpstreamAiError(primaryError);
      // When the flagship TTS model hits upstream 429 RPM/quota limits (and the caller did not pin
      // a custom model), transparently retry once on Gemini's high-throughput voice-agent TTS model.
      const canFallbackToLite =
        !customModel &&
        primaryClassified.isUpstreamQuota &&
        primaryModelName !== FALLBACK_TTS_MODEL &&
        !request.signal.aborted;
      if (!canFallbackToLite) {
        throw primaryError;
      }
      payload = await synthesizeWithModel(FALLBACK_TTS_MODEL);
    }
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
    void recordUsageMetric("tts_play");

    return new NextResponse(new Uint8Array(audioBuffer), {
      status: 200,
      headers: {
        "Content-Type": audioBlock.mimeType,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    const classified = classifyUpstreamAiError(error);
    logTtsTelemetry({
      status: classified.status,
      durationMs: Date.now() - startedAt,
      chars: charCount,
      bytes: 0,
      rateLimited: classified.isUpstreamQuota,
      upstreamStatus: classified.upstreamStatus,
    });
    return NextResponse.json(
      {
        error: classified.isAbort
          ? "Layanan suara AI membutuhkan waktu terlalu lama."
          : classified.isUpstreamQuota
            ? "Kuota layanan suara AI sementara tercapai. Percakapan tetap berjalan dalam mode teks."
            : "Layanan suara AI sedang sibuk atau mengalami gangguan sementara.",
      },
      {
        status: classified.status,
        ...(classified.isUpstreamQuota ? { headers: { "Retry-After": "30" } } : {}),
      }
    );
  }
}
