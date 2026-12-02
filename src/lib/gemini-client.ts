import { createTimedAbortController, UpstreamHttpError } from "./ai-route-guard";

export const DEFAULT_GEMINI_MODEL = "gemini-4-hydrogen";
export const GEMINI_INTERACTIONS_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/interactions";

export type GeminiThinkingMode = "low" | "medium";

export interface BuildGeminiGenerationConfigParams {
  modelName: string;
  responseSchema: Record<string, unknown>;
  thinkingMode?: GeminiThinkingMode;
  legacyTemperature?: number;
}

/**
 * Builds generation-aware Gemini structured JSON configuration across Gemini 4,
 * Gemini 3, and legacy Gemini 2.5 models.
 */
export function buildGeminiGenerationConfig(
  params: BuildGeminiGenerationConfigParams
): Record<string, unknown> {
  const { modelName, responseSchema, thinkingMode = "low", legacyTemperature = 0.2 } = params;
  const isMedium = thinkingMode === "medium";

  const generationConfig: Record<string, unknown> = {
    responseMimeType: "application/json",
    responseSchema,
  };

  if (/^gemini-4/i.test(modelName)) {
    generationConfig.thinkingConfig = { thinkingLevel: isMedium ? "MEDIUM" : "LOW" };
  } else if (/^gemini-3/i.test(modelName)) {
    const isPro = /pro/i.test(modelName);
    generationConfig.thinkingConfig = {
      thinkingLevel: isPro || isMedium ? "LOW" : "MINIMAL",
    };
  } else if (/^gemini-2\.5/i.test(modelName)) {
    generationConfig.temperature = legacyTemperature;
    generationConfig.thinkingConfig = { thinkingBudget: 0 };
  } else {
    generationConfig.temperature = legacyTemperature;
  }

  return generationConfig;
}

export interface CallGeminiStructuredJsonParams {
  apiKey: string;
  modelName: string;
  parts: Array<Record<string, unknown>>;
  responseSchema: Record<string, unknown>;
  systemInstruction?: string;
  thinkingMode?: GeminiThinkingMode;
  legacyTemperature?: number;
  timeoutMs: number;
  signal?: AbortSignal;
}

/**
 * Invokes Gemini `generateContent` with structured JSON output, optional system instruction,
 * combined timeout/request abort propagation, and fenced-JSON cleanup.
 */
export async function callGeminiStructuredJson(
  params: CallGeminiStructuredJsonParams
): Promise<unknown> {
  const {
    apiKey,
    modelName,
    parts,
    responseSchema,
    systemInstruction,
    thinkingMode = "low",
    legacyTemperature = 0.2,
    timeoutMs,
    signal,
  } = params;

  const abortHandle = createTimedAbortController(timeoutMs, signal);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      modelName
    )}:generateContent`;

    const generationConfig = buildGeminiGenerationConfig({
      modelName,
      responseSchema,
      thinkingMode,
      legacyTemperature,
    });

    const requestBody: Record<string, unknown> = {
      contents: [{ role: "user", parts }],
      generationConfig,
    };

    if (systemInstruction?.trim()) {
      requestBody.systemInstruction = {
        parts: [{ text: systemInstruction.trim() }],
      };
    }

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify(requestBody),
      signal: abortHandle.signal,
    });

    if (!response.ok) {
      throw new UpstreamHttpError(response.status);
    }

    const payload = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new Error("Empty Gemini response");
    }

    const cleaned = rawText
      .trim()
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/, "")
      .trim();

    return JSON.parse(cleaned) as unknown;
  } finally {
    abortHandle.cleanup();
  }
}

export interface CallGeminiInteractionsTtsParams {
  apiKey: string;
  modelName: string;
  voiceName: string;
  style: string;
  text: string;
  timeoutMs: number;
  signal?: AbortSignal;
}

/**
 * Invokes the Gemini Interactions API for zero-storage (`store: false`) TTS audio synthesis.
 */
export async function callGeminiInteractionsTts(
  params: CallGeminiInteractionsTtsParams
): Promise<unknown> {
  const { apiKey, modelName, voiceName, style, text, timeoutMs, signal } = params;
  const abortHandle = createTimedAbortController(timeoutMs, signal);

  try {
    const response = await fetch(GEMINI_INTERACTIONS_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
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
                    style,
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
      signal: abortHandle.signal,
    });

    if (!response.ok) {
      throw new UpstreamHttpError(response.status, "Gemini TTS HTTP");
    }

    return (await response.json()) as unknown;
  } finally {
    abortHandle.cleanup();
  }
}
