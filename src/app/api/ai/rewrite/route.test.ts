import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST, resetRewriteRateLimiter } from "./route";

describe("POST /api/ai/rewrite", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    process.env.NEXT_PUBLIC_ENABLE_AI = "true";
    delete process.env.GEMINI_API_KEY;
    delete process.env.AI_MODEL_NAME;
    resetRewriteRateLimiter();
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("returns HTTP 403 by default when NEXT_PUBLIC_ENABLE_AI is not opted-in to true", async () => {
    delete process.env.NEXT_PUBLIC_ENABLE_AI;
    const req = new Request("http://localhost:3000/api/ai/rewrite", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        role: "Engineer",
        rawText: "Membangun layanan API pembayaran internal",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(403);
  });

  it("returns HTTP 200 with deterministic fallback suggestions when no API key is configured", async () => {
    const req = new Request("http://localhost:3000/api/ai/rewrite", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "198.51.100.1",
      },
      body: JSON.stringify({
        role: "Admin Operasional",
        rawText: "Mengurus data gudang harian dan rekap invoice pakai excel",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const json = (await res.json()) as { suggestions: string[]; source: string };
    expect(json.source).toBe("fallback");
    expect(json.suggestions.length).toBeGreaterThanOrEqual(2);
  });

  it("calls Gemini API using gemini-4-hydrogen by default, injects ATS rubric/locale/mode, and prefers BYOK header", async () => {
    process.env.GEMINI_API_KEY = "server-dummy-key";

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      suggestions: [
                        "Engineered checkout code-splitting reducing load time by 38% across 4 web apps.",
                        "Optimized Next.js rendering pipeline achieving 99.9% uptime and sub-50ms TTFB.",
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const req = new Request("http://localhost:3000/api/ai/rewrite", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "198.51.100.2",
        "x-gemini-api-key": "byok-user-key",
      },
      body: JSON.stringify({
        role: "Frontend Engineer",
        rawText: "Responsible for checkout speed using Next.js",
        cvLocale: "en",
        section: "projects",
        mode: "concise_one_line",
        targetKeywords: ["Next.js", "TypeScript"],
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const json = (await res.json()) as { suggestions: string[]; source: string };
    expect(json.source).toBe("gemini");
    expect(json.suggestions).toHaveLength(2);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(calledUrl).toContain("gemini-4-hydrogen:generateContent");
    const headers = init.headers as Record<string, string>;
    expect(headers["x-goog-api-key"]).toBe("byok-user-key");
    const body = JSON.parse(String(init.body)) as {
      contents?: Array<{ parts?: Array<{ text?: string }> }>;
      generationConfig?: { thinkingConfig?: { thinkingLevel?: string } };
    };
    const prompt = body.contents?.[0]?.parts?.[0]?.text ?? "";
    expect(prompt).toContain("<cv_locale>en</cv_locale>");
    expect(prompt).toContain("<cv_section>projects</cv_section>");
    expect(prompt).toContain("<rewrite_mode>concise_one_line</rewrite_mode>");
    expect(prompt).toContain("RUBRIK PENILAIAN SKOR ATS AKURAT AKSARACV");
    expect(prompt).toContain("<= 115 characters");
    expect(body.generationConfig?.thinkingConfig).toEqual({ thinkingLevel: "LOW" });
  });

  it("returns HTTP 400 on invalid or too-short input", async () => {
    const req = new Request("http://localhost:3000/api/ai/rewrite", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: "", rawText: "abc" }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("enforces per-IP sliding-window rate limiting with HTTP 429 and Retry-After", async () => {
    for (let i = 0; i < 10; i++) {
      const okRes = await POST(
        new Request("http://localhost:3000/api/ai/rewrite", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-forwarded-for": "198.51.100.99",
          },
          body: JSON.stringify({
            role: "Engineer",
            rawText: "Membangun fitur dashboard analitik internal",
          }),
        })
      );
      expect(okRes.status).toBe(200);
    }

    const blockedRes = await POST(
      new Request("http://localhost:3000/api/ai/rewrite", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "198.51.100.99",
        },
        body: JSON.stringify({
          role: "Engineer",
          rawText: "Membangun fitur dashboard analitik internal",
        }),
      })
    );
    expect(blockedRes.status).toBe(429);
    expect(Number(blockedRes.headers.get("Retry-After"))).toBeGreaterThan(0);
  });

  it("gracefully falls back to local suggestions when server Gemini key fails, and returns 502 when BYOK key fails", async () => {
    process.env.GEMINI_API_KEY = "server-dummy-key";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("upstream error", { status: 500 }))
    );

    const serverReq = new Request("http://localhost:3000/api/ai/rewrite", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "198.51.100.5",
      },
      body: JSON.stringify({
        role: "Engineer",
        rawText: "Membangun layanan API pembayaran internal",
      }),
    });

    const serverRes = await POST(serverReq);
    expect(serverRes.status).toBe(200);
    const serverJson = (await serverRes.json()) as {
      source: string;
      suggestions: string[];
      fallbackReason?: string;
    };
    expect(serverJson.source).toBe("fallback");
    expect(serverJson.fallbackReason).toBe("upstream_unavailable");
    expect(serverJson.suggestions.length).toBeGreaterThanOrEqual(2);

    const byokReq = new Request("http://localhost:3000/api/ai/rewrite", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "198.51.100.6",
        "x-gemini-api-key": "invalid-user-byok-key",
      },
      body: JSON.stringify({
        role: "Engineer",
        rawText: "Membangun layanan API pembayaran internal",
      }),
    });

    const byokRes = await POST(byokReq);
    expect(byokRes.status).toBe(502);
    const byokJson = (await byokRes.json()) as { error: string };
    expect(byokJson.error).not.toContain("invalid-user-byok-key");
    expect(byokJson.error).toMatch(/BYOK|kunci API/i);

    // Propagates upstream Gemini 429 cleanly on BYOK key
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("quota", { status: 429 })));
    const quotaByokRes = await POST(
      new Request("http://localhost:3000/api/ai/rewrite", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "198.51.100.7",
          "x-gemini-api-key": "quota-user-byok-key",
        },
        body: JSON.stringify({
          role: "Engineer",
          rawText: "Built internal payment API services",
          cvLocale: "en",
        }),
      })
    );
    expect(quotaByokRes.status).toBe(429);
    expect(quotaByokRes.headers.get("retry-after")).toBe("60");
  });
});
