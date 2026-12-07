// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  buildRateLimitResponse,
  classifyUpstreamAiError,
  createAiRouteRateLimiter,
  parseJsonRequestBody,
  UpstreamHttpError,
} from "./ai-route-guard";
import { buildGeminiGenerationConfig } from "./gemini-client";

describe("ai-route-guard & gemini-client shared helpers", () => {
  it("enforces per-IP rate limits and builds consistent 429 Retry-After responses", async () => {
    const limiter = createAiRouteRateLimiter({
      ipLimit: 2,
      globalLimit: 10,
      windowMs: 60_000,
      keyPrefix: "unit-test",
    });

    const req = () =>
      new Request("http://localhost:3000/api/ai/test", {
        method: "POST",
        headers: { "x-real-ip": "10.0.0.7" },
      });

    expect(limiter.check(req()).allowed).toBe(true);
    expect(limiter.check(req()).allowed).toBe(true);
    const blocked = limiter.check(req());
    expect(blocked.allowed).toBe(false);
    if (!blocked.allowed) {
      const res = buildRateLimitResponse("Terlalu banyak permintaan.", blocked.retryAfterSeconds);
      expect(res.status).toBe(429);
      expect(Number(res.headers.get("retry-after"))).toBeGreaterThanOrEqual(1);
    }

    limiter.reset();
    expect(limiter.check(req()).allowed).toBe(true);
    await expect(limiter.checkAsync(req())).resolves.toEqual({ allowed: true });
    await expect(limiter.checkAsync(req())).resolves.toMatchObject({ allowed: false });
  });

  it("enforces Content-Length and UTF-8 body byte caps and rejects malformed JSON", async () => {
    const oversizedHeader = new Request("http://localhost:3000/api/ai/test", {
      method: "POST",
      headers: { "content-length": "999999" },
      body: "{}",
    });
    const res1 = await parseJsonRequestBody(oversizedHeader, {
      maxBytes: 1024,
      tooLargeError: "Terlalu besar.",
    });
    expect(res1).toEqual({ ok: false, status: 413, error: "Terlalu besar." });

    const invalidJson = new Request("http://localhost:3000/api/ai/test", {
      method: "POST",
      body: "{bad",
    });
    const res2 = await parseJsonRequestBody(invalidJson, {
      maxBytes: 1024,
      tooLargeError: "Terlalu besar.",
    });
    expect(res2.ok).toBe(false);
    if (!res2.ok) expect(res2.status).toBe(400);
  });

  it("classifies AbortError (504), UpstreamHttpError 429 (429), and generic upstream failures (502)", () => {
    const abortErr = new Error("Aborted");
    abortErr.name = "AbortError";
    expect(classifyUpstreamAiError(abortErr)).toMatchObject({ status: 504, isAbort: true });
    expect(classifyUpstreamAiError(new UpstreamHttpError(429))).toMatchObject({
      status: 429,
      isUpstreamQuota: true,
      upstreamStatus: 429,
    });
    expect(classifyUpstreamAiError(new UpstreamHttpError(500))).toMatchObject({
      status: 502,
      upstreamStatus: 500,
    });
  });

  it("builds generation-aware Gemini thinkingConfig across Gemini 4, 3, and 2.5 models", () => {
    const schema = { type: "OBJECT" };
    expect(
      buildGeminiGenerationConfig({ modelName: "gemini-4-hydrogen", responseSchema: schema })
        .thinkingConfig
    ).toEqual({ thinkingLevel: "LOW" });
    expect(
      buildGeminiGenerationConfig({
        modelName: "gemini-4-hydrogen",
        responseSchema: schema,
        thinkingMode: "medium",
      }).thinkingConfig
    ).toEqual({ thinkingLevel: "MEDIUM" });
    expect(
      buildGeminiGenerationConfig({ modelName: "gemini-3.5-flash-lite", responseSchema: schema })
        .thinkingConfig
    ).toEqual({ thinkingLevel: "MINIMAL" });
    expect(
      buildGeminiGenerationConfig({
        modelName: "gemini-2.5-flash",
        responseSchema: schema,
        legacyTemperature: 0.3,
      })
    ).toMatchObject({
      temperature: 0.3,
      thinkingConfig: { thinkingBudget: 0 },
    });
  });
});
