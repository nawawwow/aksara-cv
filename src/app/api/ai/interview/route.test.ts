// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEmptyCvDraft, SAMPLE_CV_DRAFTS } from "@/lib/cv-fixtures";
import { POST, resetInterviewRateLimiter } from "./route";

describe("POST /api/ai/interview", () => {
  const originalGeminiKey = process.env.GEMINI_API_KEY;
  const originalModelName = process.env.AI_MODEL_NAME;

  beforeEach(() => {
    resetInterviewRateLimiter();
    delete process.env.GEMINI_API_KEY;
    delete process.env.AI_MODEL_NAME;
  });

  afterEach(() => {
    if (originalGeminiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalGeminiKey;
    }
    if (originalModelName === undefined) {
      delete process.env.AI_MODEL_NAME;
    } else {
      process.env.AI_MODEL_NAME = originalModelName;
    }
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("returns HTTP 503 with honest Indonesian message when GEMINI_API_KEY is not configured (no fake local fallback)", async () => {
    const request = new Request("http://localhost:3000/api/ai/interview", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-real-ip": "10.1.0.1" },
      body: JSON.stringify({
        action: "start",
        currentDocument: createEmptyCvDraft(),
        messages: [],
      }),
    });

    const response = await POST(request);
    expect(response.status).toBe(503);
    const body = (await response.json()) as { error: string };
    expect(body.error).toMatch(/GEMINI_API_KEY/i);
  });

  it("returns a single structured interview question on start/chat using gemini-2.5-flash", async () => {
    process.env.GEMINI_API_KEY = "test-server-key";

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      reply:
                        "Halo! Boleh sebutkan nama lengkap Anda dan posisi pekerjaan yang sedang Anda incar?",
                      stage: "profile",
                      readyToFinalize: false,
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

    const request = new Request("http://localhost:3000/api/ai/interview", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-real-ip": "10.1.0.2" },
      body: JSON.stringify({
        action: "start",
        currentDocument: createEmptyCvDraft(),
        messages: [],
      }),
    });

    const response = await POST(request);
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      reply: string;
      stage: string;
      stageIndex: number;
      stageLabel: string;
      readyToFinalize: boolean;
    };

    expect(body.stage).toBe("profile");
    expect(body.stageIndex).toBe(1);
    expect(body.stageLabel).toBe("Profil & Target Peran");
    expect(body.readyToFinalize).toBe(false);
    expect(body.reply).toContain("nama lengkap");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("gemini-2.5-flash:generateContent");
  });

  it("synthesizes a structured non-destructive CvDocument patch on finalize", async () => {
    process.env.GEMINI_API_KEY = "test-server-key";

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        summaryMessage:
                          "Profil Anda sudah tersusun rapi dan siap diterapkan ke lembar CV Harvard.",
                        highlights: [
                          "Identitas: Nadia Putri — Product Designer",
                          "Pengalaman: 1 posisi di PT Ruang Karya",
                        ],
                        patch: {
                          fullName: "Nadia Putri",
                          headline: "Product Designer · Design Systems",
                          experiences: [
                            {
                              company: "PT Ruang Karya",
                              role: "UI/UX Designer",
                              location: "Jakarta",
                              period: "2023 – Sekarang",
                              highlights: ["Merancang sistem komponen Figma untuk 3 aplikasi web."],
                            },
                          ],
                          skills: ["Figma", "Design Systems", "Usability Testing"],
                        },
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
    );

    const request = new Request("http://localhost:3000/api/ai/interview", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-real-ip": "10.1.0.3" },
      body: JSON.stringify({
        action: "finalize",
        currentDocument: createEmptyCvDraft(),
        messages: [
          { role: "assistant", content: "Siapa nama lengkap Anda?" },
          {
            role: "user",
            content: "Saya Nadia Putri, UI/UX Designer di PT Ruang Karya sejak 2023 di Jakarta.",
          },
        ],
      }),
    });

    const response = await POST(request);
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      summaryMessage: string;
      highlights: string[];
      patch: { fullName?: string; skills?: string[] };
    };
    expect(body.patch.fullName).toBe("Nadia Putri");
    expect(body.patch.skills).toEqual(["Figma", "Design Systems", "Usability Testing"]);
    expect(body.highlights).toHaveLength(2);
  });

  it("rejects finalize without any user messages (400) and oversized payloads (413)", async () => {
    process.env.GEMINI_API_KEY = "test-server-key";

    const emptyFinalizeReq = new Request("http://localhost:3000/api/ai/interview", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-real-ip": "10.1.0.4" },
      body: JSON.stringify({
        action: "finalize",
        currentDocument: SAMPLE_CV_DRAFTS[0]!,
        messages: [{ role: "assistant", content: "Halo!" }],
      }),
    });
    const emptyFinalizeRes = await POST(emptyFinalizeReq);
    expect(emptyFinalizeRes.status).toBe(400);

    const hugeReq = new Request("http://localhost:3000/api/ai/interview", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-real-ip": "10.1.0.4" },
      body: "a".repeat(70_000),
    });
    const hugeRes = await POST(hugeReq);
    expect(hugeRes.status).toBe(413);
  });

  it("returns HTTP 502 when Gemini upstream fails and enforces HTTP 429 per-IP rate limiting", async () => {
    process.env.GEMINI_API_KEY = "test-server-key";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("upstream error", { status: 500 }))
    );

    const failReq = new Request("http://localhost:3000/api/ai/interview", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-real-ip": "10.1.0.5" },
      body: JSON.stringify({
        action: "start",
        currentDocument: createEmptyCvDraft(),
        messages: [],
      }),
    });
    const failRes = await POST(failReq);
    expect(failRes.status).toBe(502);

    // Exhaust remaining 29 requests on the same IP, then verify 31st is HTTP 429
    let lastStatus = 0;
    let retryAfter: string | null = null;
    for (let i = 0; i < 30; i += 1) {
      const req = new Request("http://localhost:3000/api/ai/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-real-ip": "10.1.0.5" },
        body: JSON.stringify({
          action: "start",
          currentDocument: createEmptyCvDraft(),
          messages: [],
        }),
      });
      const res = await POST(req);
      lastStatus = res.status;
      retryAfter = res.headers.get("Retry-After");
    }

    expect(lastStatus).toBe(429);
    expect(Number(retryAfter)).toBeGreaterThanOrEqual(1);
  });
});
