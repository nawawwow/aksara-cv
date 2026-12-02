// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEmptyCvDraft, SAMPLE_CV_DRAFTS } from "@/lib/cv-fixtures";
import { maxDuration, POST, resetInterviewRateLimiter } from "./route";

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

  it("returns structured multi-bubble consultant reply on start/chat using gemini-4-hydrogen by default", async () => {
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
                      bubbles: [
                        "Halo! Aku konsultan karier AksaraCV yang siap bantu nyusun CV-mu pelan-pelan.",
                        "Biar lebih akrab, nama lengkap kamu siapa?",
                        " ",
                        "Extra keempat yang harus terpotong oleh cap maksimal 3 bubble.",
                        "Extra kelima.",
                      ],
                      intent: "rapport",
                      stage: "profile",
                      topicKey: "profile:intro",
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
        jobDescription: "Dicari Full-Stack Engineer menguasai Next.js dan Docker",
        messages: [],
        currentTopicKey: "profile:intro",
        currentTopicProbeCount: 1,
      }),
    });

    const response = await POST(request);
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      bubbles: string[];
      reply: string;
      intent: string;
      stage: string;
      stageIndex: number;
      stageLabel: string;
      topicKey?: string;
      readyToFinalize: boolean;
    };

    expect(body.stage).toBe("profile");
    expect(body.stageIndex).toBe(1);
    expect(body.stageLabel).toBe("Profil & Target Peran");
    expect(body.topicKey).toBe("profile:intro");
    expect(body.intent).toBe("rapport");
    expect(body.readyToFinalize).toBe(false);
    expect(body.bubbles).toHaveLength(3);
    expect(body.bubbles[1]).toContain("nama lengkap");
    expect(body.reply).toContain("nama lengkap");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("gemini-4-hydrogen:generateContent");
    const sentPayload = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body ?? "{}")) as {
      systemInstruction?: { parts?: Array<{ text?: string }> };
      contents?: Array<{ parts?: Array<{ text?: string }> }>;
      generationConfig?: {
        temperature?: number;
        thinkingConfig?: { thinkingLevel?: string; thinkingBudget?: number };
        responseSchema?: { required?: string[] };
      };
    };
    const systemText = sentPayload.systemInstruction?.parts?.[0]?.text ?? "";
    const promptText = sentPayload.contents?.[0]?.parts?.[0]?.text ?? "";
    expect(systemText).toContain("RUBRIK PENILAIAN SKOR ATS AKURAT AKSARACV");
    expect(systemText).toContain("engineered");
    expect(promptText).not.toContain("RUBRIK PENILAIAN SKOR ATS AKURAT AKSARACV");
    expect(promptText).toContain("<current_topic_key>profile:intro</current_topic_key>");
    expect(promptText).toContain("<current_topic_probe_count>1</current_topic_probe_count>");
    expect(promptText).toContain("<target_page_length>1_page_concise</target_page_length>");
    expect(promptText).toContain("Dicari Full-Stack Engineer menguasai Next.js dan Docker");
    expect(promptText).toContain("Bahasa CV: English");
    expect(sentPayload.generationConfig?.thinkingConfig).toEqual({ thinkingLevel: "LOW" });
    expect(sentPayload.generationConfig?.temperature).toBeUndefined();
    expect(sentPayload.generationConfig?.responseSchema?.required).toEqual([
      "bubbles",
      "intent",
      "stage",
      "topicKey",
      "readyToFinalize",
    ]);
  });

  it("adapts thinkingConfig for Gemini 3.5 Flash-Lite and legacy Gemini 2.5 Flash overrides", async () => {
    process.env.GEMINI_API_KEY = "test-server-key";

    const makeOkFetch = () =>
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        bubbles: ["Halo! Nama lengkap kamu siapa?"],
                        intent: "collect_fact",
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

    // Gemini 3.5 Flash-Lite -> thinkingLevel: MINIMAL, no temperature
    process.env.AI_MODEL_NAME = "gemini-3.5-flash-lite";
    const fetch35 = makeOkFetch();
    vi.stubGlobal("fetch", fetch35);
    const res35 = await POST(
      new Request("http://localhost:3000/api/ai/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-real-ip": "10.1.0.21" },
        body: JSON.stringify({
          action: "start",
          currentDocument: createEmptyCvDraft(),
          messages: [],
        }),
      })
    );
    expect(res35.status).toBe(200);
    const payload35 = JSON.parse(String(fetch35.mock.calls[0]?.[1]?.body ?? "{}")) as {
      generationConfig?: { temperature?: number; thinkingConfig?: Record<string, unknown> };
    };
    expect(payload35.generationConfig?.thinkingConfig).toEqual({ thinkingLevel: "MINIMAL" });
    expect(payload35.generationConfig?.temperature).toBeUndefined();

    // Legacy Gemini 2.5 Flash -> thinkingBudget: 0 + temperature
    process.env.AI_MODEL_NAME = "gemini-2.5-flash";
    const fetch25 = makeOkFetch();
    vi.stubGlobal("fetch", fetch25);
    const res25 = await POST(
      new Request("http://localhost:3000/api/ai/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-real-ip": "10.1.0.22" },
        body: JSON.stringify({
          action: "start",
          currentDocument: createEmptyCvDraft(),
          messages: [],
        }),
      })
    );
    expect(res25.status).toBe(200);
    const payload25 = JSON.parse(String(fetch25.mock.calls[0]?.[1]?.body ?? "{}")) as {
      generationConfig?: { temperature?: number; thinkingConfig?: Record<string, unknown> };
    };
    expect(payload25.generationConfig?.thinkingConfig).toEqual({ thinkingBudget: 0 });
    expect(payload25.generationConfig?.temperature).toBe(0.4);
  });

  it("synthesizes a structured non-destructive CvDocument patch on finalize and cleans blank array artifacts", async () => {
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
                      summaryMessage:
                        "Profil Anda sudah tersusun rapi dan siap diterapkan ke lembar CV Harvard.",
                      highlights: [
                        "Identitas: Nadia Putri — Product Designer",
                        "   ",
                        "Pengalaman: 1 posisi di PT Ruang Karya",
                      ],
                      targetJobDescription:
                        "Dicari Product Designer menguasai Figma dan Design Systems",
                      patch: {
                        fullName: "Nadia Putri",
                        headline: "Product Designer · Design Systems",
                        contact: {
                          email: "nadia@example.com",
                          phone: "",
                          location: "Jakarta",
                          linkedin: "",
                          portfolio: "",
                        },
                        summary: "",
                        experiences: [
                          {
                            company: "PT Ruang Karya",
                            role: "UI/UX Designer",
                            location: "Jakarta",
                            period: "2023 – Sekarang",
                            highlights: [
                              "Merancang sistem komponen Figma untuk 3 aplikasi web.",
                              "",
                            ],
                          },
                          {
                            company: "",
                            role: "",
                            location: "",
                            period: "",
                            highlights: [""],
                          },
                        ],
                        projects: [],
                        educations: [],
                        organizations: [],
                        skills: ["Figma", "", "Design Systems", "Usability Testing"],
                        certifications: ["   "],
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
    );
    vi.stubGlobal("fetch", fetchMock);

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
      targetJobDescription?: string;
      patch: {
        fullName?: string;
        experiences?: Array<{ company: string; highlights: string[] }>;
        skills?: string[];
        certifications?: string[];
      };
    };
    expect(body.patch.fullName).toBe("Nadia Putri");
    expect(body.targetJobDescription).toBe(
      "Dicari Product Designer menguasai Figma dan Design Systems"
    );
    expect(body.patch.experiences).toHaveLength(1);
    expect(body.patch.experiences?.[0]?.highlights).toEqual([
      "Merancang sistem komponen Figma untuk 3 aplikasi web.",
    ]);
    expect(body.patch.skills).toEqual(["Figma", "Design Systems", "Usability Testing"]);
    expect(body.patch.certifications).toEqual([]);
    expect(body.highlights).toHaveLength(2);

    const sentPayload = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body ?? "{}")) as {
      systemInstruction?: { parts?: Array<{ text?: string }> };
      contents?: Array<{ parts?: Array<{ text?: string }> }>;
      generationConfig?: {
        thinkingConfig?: { thinkingLevel?: string };
        responseSchema?: {
          properties?: {
            patch?: { required?: string[] };
          };
        };
      };
    };
    expect(sentPayload.systemInstruction?.parts?.[0]?.text).toContain(
      "RUBRIK PENILAIAN SKOR ATS AKURAT AKSARACV"
    );
    expect(sentPayload.systemInstruction?.parts?.[0]?.text).toContain(
      "TARGET PANJANG CV: 1 Halaman A4"
    );
    expect(sentPayload.contents?.[0]?.parts?.[0]?.text).toContain(
      "<target_page_length>1_page_concise</target_page_length>"
    );
    expect(sentPayload.generationConfig?.thinkingConfig).toEqual({ thinkingLevel: "MEDIUM" });
    expect(sentPayload.generationConfig?.responseSchema?.properties?.patch?.required).toEqual([
      "fullName",
      "headline",
      "contact",
      "summary",
      "experiences",
      "projects",
      "educations",
      "organizations",
      "skills",
      "certifications",
    ]);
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
      body: "a".repeat(270_000),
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

    // Exhaust remaining 119 requests on the same IP, then verify 121st is HTTP 429
    let lastStatus = 0;
    let retryAfter: string | null = null;
    for (let i = 0; i < 120; i += 1) {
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

  it("permissively sanitizes partial draft contact fields in currentDocument, propagates upstream 429, and exports maxDuration=60", async () => {
    expect(maxDuration).toBe(60);
    process.env.GEMINI_API_KEY = "test-server-key";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("quota reached", { status: 429 }))
    );

    const draftWithPartialContact = {
      ...createEmptyCvDraft(),
      contact: {
        email: "ahmad@",
        phone: "+62 812",
        location: "Jakarta",
        linkedin: "not-a-url",
        portfolio: "javascript:alert(1)",
      },
    };

    const res = await POST(
      new Request("http://localhost:3000/api/ai/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-real-ip": "10.1.0.9" },
        body: JSON.stringify({
          action: "start",
          currentDocument: draftWithPartialContact,
          messages: [],
        }),
      })
    );

    // Must NOT fail with 400 validation error on partial contact fields; propagates upstream 429 cleanly
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("60");
  });

  it("injects 2-page target guidance on finalize and compacts older turns when transcript exceeds threshold", async () => {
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
                      summaryMessage: "Draf 2 halaman siap.",
                      highlights: ["Pengalaman mendalam"],
                      targetJobDescription: "",
                      patch: {
                        fullName: "Arif Budiman",
                        headline: "Staff Backend Engineer",
                        contact: {
                          email: "",
                          phone: "",
                          location: "",
                          linkedin: "",
                          portfolio: "",
                        },
                        summary: "",
                        experiences: [],
                        projects: [],
                        educations: [],
                        organizations: [],
                        skills: ["Go"],
                        certifications: [],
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
    );
    vi.stubGlobal("fetch", fetchMock);

    const longMessages = Array.from({ length: 48 }, (_, i) => ({
      role: i % 2 === 0 ? ("assistant" as const) : ("user" as const),
      content: `Giliran percakapan ke-${i + 1}`,
    }));

    const res = await POST(
      new Request("http://localhost:3000/api/ai/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-real-ip": "10.1.0.15" },
        body: JSON.stringify({
          action: "finalize",
          targetPageLength: 2,
          currentDocument: createEmptyCvDraft(),
          messages: longMessages,
        }),
      })
    );

    expect(res.status).toBe(200);
    const sentPayload = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body ?? "{}")) as {
      systemInstruction?: { parts?: Array<{ text?: string }> };
      contents?: Array<{ parts?: Array<{ text?: string }> }>;
    };
    expect(sentPayload.systemInstruction?.parts?.[0]?.text).toContain(
      "TARGET PANJANG CV: 2 Halaman A4"
    );
    expect(sentPayload.contents?.[0]?.parts?.[0]?.text).toContain(
      "<target_page_length>2_pages_detailed</target_page_length>"
    );
    expect(sentPayload.contents?.[0]?.parts?.[0]?.text).toContain("<earlier_conversation_digest");
  });
});
