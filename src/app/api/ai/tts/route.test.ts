// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { maxDuration, POST, resetTtsRateLimiter } from "./route";

describe("POST /api/ai/tts", () => {
  const originalGeminiKey = process.env.GEMINI_API_KEY;
  const originalTtsModel = process.env.AI_TTS_MODEL_NAME;
  const originalTtsVoice = process.env.AI_TTS_VOICE;

  beforeEach(() => {
    resetTtsRateLimiter();
    delete process.env.GEMINI_API_KEY;
    delete process.env.AI_TTS_MODEL_NAME;
    delete process.env.AI_TTS_VOICE;
  });

  afterEach(() => {
    if (originalGeminiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalGeminiKey;
    }
    if (originalTtsModel === undefined) {
      delete process.env.AI_TTS_MODEL_NAME;
    } else {
      process.env.AI_TTS_MODEL_NAME = originalTtsModel;
    }
    if (originalTtsVoice === undefined) {
      delete process.env.AI_TTS_VOICE;
    } else {
      process.env.AI_TTS_VOICE = originalTtsVoice;
    }
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("returns HTTP 503 when GEMINI_API_KEY is not configured", async () => {
    const request = new Request("http://localhost:3000/api/ai/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-real-ip": "10.2.0.1" },
      body: JSON.stringify({ text: "Halo! Nama lengkap kamu siapa?" }),
    });

    const response = await POST(request);
    expect(response.status).toBe(503);
    const body = (await response.json()) as { error: string };
    expect(body.error).toMatch(/GEMINI_API_KEY/i);
  });

  it("synthesizes WAV audio via gemini-3.8-flash-tts Interactions API with Sulafat voice by default", async () => {
    process.env.GEMINI_API_KEY = "test-server-key";
    const fakeWavBytes = Buffer.from("RIFF\x24\x00\x00\x00WAVEfmt ", "binary");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          steps: [
            {
              type: "model_output",
              content: [
                {
                  type: "audio",
                  mime_type: "audio/wav",
                  data: fakeWavBytes.toString("base64"),
                },
              ],
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const request = new Request("http://localhost:3000/api/ai/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-real-ip": "10.2.0.2" },
      body: JSON.stringify({ text: "Halo! Senang banget bisa bantu kamu hari ini." }),
    });

    const response = await POST(request);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("audio/wav");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const returnedBuf = Buffer.from(await response.arrayBuffer());
    expect(returnedBuf.subarray(0, 4).toString("utf8")).toBe("RIFF");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      "https://generativelanguage.googleapis.com/v1beta/interactions"
    );
    const sentBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body ?? "{}")) as {
      model?: string;
      store?: boolean;
      response_format?: { type?: string };
      generation_config?: { speech_config?: Array<{ voice?: string }> };
      input?: Array<{
        content?: Array<{ text?: string; annotations?: Array<{ type?: string; style?: string }> }>;
      }>;
    };
    expect(sentBody.model).toBe("gemini-3.8-flash-tts");
    expect(sentBody.store).toBe(false);
    expect(sentBody.response_format).toEqual({ type: "audio" });
    expect(sentBody.generation_config?.speech_config).toEqual([{ voice: "Sulafat" }]);
    expect(sentBody.input?.[0]?.content?.[0]?.annotations?.[0]).toEqual({
      type: "speech_metadata",
      style: "warm, friendly",
    });
  });

  it("supports AI_TTS_MODEL_NAME and AI_TTS_VOICE env overrides", async () => {
    process.env.GEMINI_API_KEY = "test-server-key";
    process.env.AI_TTS_MODEL_NAME = "gemini-3.8-flash-lite-tts";
    process.env.AI_TTS_VOICE = "Achird";

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          steps: [
            {
              type: "model_output",
              content: [{ type: "audio", data: Buffer.from("RIFF1234").toString("base64") }],
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(
      new Request("http://localhost:3000/api/ai/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-real-ip": "10.2.0.3" },
        body: JSON.stringify({ text: "Salam kenal ya!" }),
      })
    );
    expect(response.status).toBe(200);
    const sentBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body ?? "{}")) as {
      model?: string;
      generation_config?: { speech_config?: Array<{ voice?: string }> };
    };
    expect(sentBody.model).toBe("gemini-3.8-flash-lite-tts");
    expect(sentBody.generation_config?.speech_config).toEqual([{ voice: "Achird" }]);
  });

  it("rejects empty text (400), oversized bodies (413), upstream errors (502), and rate-limit bursts (429)", async () => {
    process.env.GEMINI_API_KEY = "test-server-key";

    const emptyRes = await POST(
      new Request("http://localhost:3000/api/ai/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-real-ip": "10.2.0.4" },
        body: JSON.stringify({ text: "   " }),
      })
    );
    expect(emptyRes.status).toBe(400);

    const hugeRes = await POST(
      new Request("http://localhost:3000/api/ai/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-real-ip": "10.2.0.4" },
        body: "a".repeat(9_000),
      })
    );
    expect(hugeRes.status).toBe(413);

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("upstream error", { status: 500 }))
    );

    let lastStatus = 0;
    let retryAfter: string | null = null;
    for (let i = 0; i < 241; i += 1) {
      const res = await POST(
        new Request("http://localhost:3000/api/ai/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-real-ip": "10.2.0.5" },
          body: JSON.stringify({ text: "Halo" }),
        })
      );
      if (i === 0) expect(res.status).toBe(502);
      lastStatus = res.status;
      retryAfter = res.headers.get("Retry-After");
    }

    expect(lastStatus).toBe(429);
    expect(Number(retryAfter)).toBeGreaterThanOrEqual(1);
  });

  it("falls back automatically to gemini-3.8-flash-lite-tts when primary returns 429, and propagates 429 when both hit quota", async () => {
    expect(maxDuration).toBe(60);
    process.env.GEMINI_API_KEY = "test-server-key";

    // 1. Primary 429 -> automatic retry on gemini-3.8-flash-lite-tts succeeds with 200 WAV
    const fallbackFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response('{"error":{"code":"too_many_requests"}}', { status: 429 })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            steps: [
              {
                type: "model_output",
                content: [
                  {
                    type: "audio",
                    mime_type: "audio/wav",
                    data: Buffer.from("RIFFlite").toString("base64"),
                  },
                ],
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );
    vi.stubGlobal("fetch", fallbackFetch);

    const okRes = await POST(
      new Request("http://localhost:3000/api/ai/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-real-ip": "10.2.0.8" },
        body: JSON.stringify({
          text: "Halo! Senang banget bisa bantu kamu.\n\nNama lengkap kamu siapa?",
        }),
      })
    );
    expect(okRes.status).toBe(200);
    expect(fallbackFetch).toHaveBeenCalledTimes(2);
    const secondPayload = JSON.parse(String(fallbackFetch.mock.calls[1]?.[1]?.body ?? "{}")) as {
      model?: string;
    };
    expect(secondPayload.model).toBe("gemini-3.8-flash-lite-tts");

    // 2. Both primary and lite fallback return 429 -> propagates honest HTTP 429 + Retry-After: 30
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(new Response('{"error":{"code":"too_many_requests"}}', { status: 429 }))
    );

    const res = await POST(
      new Request("http://localhost:3000/api/ai/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-real-ip": "10.2.0.9" },
        body: JSON.stringify({ text: "Halo, tes kuota suara." }),
      })
    );

    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("30");
    const body = (await res.json()) as { error: string };
    expect(body.error).toMatch(/Kuota layanan suara AI/i);
  });
});
