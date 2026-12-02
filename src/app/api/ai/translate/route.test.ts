// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEmptyCvDraft, SAMPLE_CV_DRAFTS } from "@/lib/cv-fixtures";
import { maxDuration, POST, resetTranslateCvRateLimiter } from "./route";

describe("POST /api/ai/translate", () => {
  const originalGeminiKey = process.env.GEMINI_API_KEY;
  const originalModelName = process.env.AI_MODEL_NAME;

  beforeEach(() => {
    resetTranslateCvRateLimiter();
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

  it("exports maxDuration=60 and returns honest HTTP 503 when GEMINI_API_KEY is not configured", async () => {
    expect(maxDuration).toBe(60);

    const request = new Request("http://localhost:3000/api/ai/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-real-ip": "10.9.0.1" },
      body: JSON.stringify({
        document: SAMPLE_CV_DRAFTS[0]!,
        targetLocale: "en",
      }),
    });

    const response = await POST(request);
    expect(response.status).toBe(503);
    const body = (await response.json()) as { error: string };
    expect(body.error).toMatch(/GEMINI_API_KEY/i);
  });

  it("translates ID -> EN via gemini-4-hydrogen with ATS active verbs while preserving verbatim facts and partial contacts", async () => {
    process.env.GEMINI_API_KEY = "test-server-key";
    const sample = structuredClone(SAMPLE_CV_DRAFTS[0]!);
    // Simulate a mid-edit partial email to prove permissive validation keeps it intact
    sample.contact.email = "raka@";

    const exp0 = sample.experiences[0]!;
    const exp1 = sample.experiences[1]!;
    const proj0 = sample.projects[0]!;
    const edu0 = sample.educations[0]!;

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      headline: "Full-Stack Software Engineer · React, TypeScript & Node.js",
                      contactLocation: "South Jakarta, Indonesia",
                      summary:
                        "Software Engineer with 3+ years of experience building scalable Next.js and TypeScript web applications.",
                      experiences: [
                        {
                          id: exp0.id,
                          role: "Frontend Engineer",
                          location: "Jakarta",
                          period: "Jan 2024 – Present",
                          highlights: [
                            "Reduced checkout load time by 38% through Next.js code-splitting.",
                          ],
                        },
                        {
                          id: exp1.id,
                          role: "Junior Web Developer",
                          location: "Bandung",
                          period: "Jul 2022 – Dec 2023",
                          highlights: [
                            "Built internal analytics dashboard cutting manual reporting time by 40%.",
                          ],
                        },
                      ],
                      projects: [
                        {
                          id: proj0.id,
                          name: proj0.name,
                          role: "Solo Full-Stack Engineer",
                          context: "Personal Project",
                          period: "2024",
                          highlights: [
                            "Architected ATS-compliant Pure Harvard CV editor with direct PDF and DOCX export.",
                          ],
                        },
                      ],
                      educations: [
                        {
                          id: edu0.id,
                          degree: "B.Sc.",
                          fieldOfStudy: "Computer Science",
                          location: "Bandung",
                          period: "2018 – 2022",
                          highlights: ["Graduated Cum Laude."],
                        },
                      ],
                      organizations: [],
                      skills: ["TypeScript", "React", "Next.js", "Node.js", "PostgreSQL"],
                      certifications: sample.certifications,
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

    const request = new Request("http://localhost:3000/api/ai/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-real-ip": "10.9.0.2" },
      body: JSON.stringify({
        document: sample,
        targetLocale: "en",
      }),
    });

    const response = await POST(request);
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      targetLocale: string;
      document: typeof sample;
    };

    expect(body.targetLocale).toBe("en");
    expect(body.document.cvLocale).toBe("en");
    // Verbatim fields untouched
    expect(body.document.fullName).toBe(sample.fullName);
    expect(body.document.contact.email).toBe("raka@");
    expect(body.document.contact.phone).toBe(sample.contact.phone);
    expect(body.document.experiences[0]?.company).toBe(exp0.company);
    expect(body.document.educations[0]?.institution).toBe(edu0.institution);
    expect(body.document.educations[0]?.gpa).toBe(edu0.gpa);
    // Translated fields updated
    expect(body.document.experiences[0]?.period).toBe("Jan 2024 – Present");
    expect(body.document.educations[0]?.degree).toBe("B.Sc.");

    // Verify Gemini 4 model, LOW thinkingConfig, and English ATS active verb injection
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("gemini-4-hydrogen:generateContent");
    const sentPayload = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body ?? "{}")) as {
      contents?: Array<{ parts?: Array<{ text?: string }> }>;
      generationConfig?: { thinkingConfig?: { thinkingLevel?: string } };
    };
    const promptText = sentPayload.contents?.[0]?.parts?.[0]?.text ?? "";
    expect(promptText).toContain("<target_locale>en</target_locale>");
    expect(promptText).toContain("engineered");
    expect(sentPayload.generationConfig?.thinkingConfig).toEqual({ thinkingLevel: "LOW" });
  });

  it("injects Indonesian ATS verbs on EN -> ID translation", async () => {
    process.env.GEMINI_API_KEY = "test-server-key";
    const englishDraft = createEmptyCvDraft({
      fullName: "Bagas Mahendra",
      headline: "Platform Engineer · Go & Kubernetes",
      summary: "Platform Engineer experienced in cloud-native infrastructure.",
      cvLocale: "en",
    });

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      headline: "Platform Engineer · Go & Kubernetes",
                      contactLocation: "",
                      summary:
                        "Platform Engineer berpengalaman mengelola infrastruktur cloud-native.",
                      experiences: [],
                      projects: [],
                      educations: [],
                      organizations: [],
                      skills: [],
                      certifications: [],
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

    const request = new Request("http://localhost:3000/api/ai/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-real-ip": "10.9.0.3" },
      body: JSON.stringify({
        document: englishDraft,
        targetLocale: "id",
        currentPageCount: 1,
      }),
    });

    const response = await POST(request);
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      targetLocale: string;
      document: typeof englishDraft;
    };
    expect(body.document.cvLocale).toBe("id");
    expect(body.document.summary).toContain("berpengalaman");

    const sentPayload = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body ?? "{}")) as {
      contents?: Array<{ parts?: Array<{ text?: string }> }>;
    };
    const promptText = sentPayload.contents?.[0]?.parts?.[0]?.text ?? "";
    expect(promptText).toContain("<target_locale>id</target_locale>");
    expect(promptText).toContain("<source_page_count>1</source_page_count>");
    expect(promptText).toContain("<source_page_fit>fits_1_page_a4</source_page_fit>");
    expect(promptText).toContain("±10%");
    expect(promptText).toContain("mengoptimalkan");
  });

  it("rejects blank CV (400), oversized body (413), propagates upstream 429, handles 502, and enforces per-IP rate limits", async () => {
    process.env.GEMINI_API_KEY = "test-server-key";

    // 1. Blank CV -> 400
    const blankRes = await POST(
      new Request("http://localhost:3000/api/ai/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-real-ip": "10.9.0.4" },
        body: JSON.stringify({
          document: createEmptyCvDraft(),
          targetLocale: "id",
        }),
      })
    );
    expect(blankRes.status).toBe(400);

    // 2. Oversized body (>256 KB) -> 413
    const hugeRes = await POST(
      new Request("http://localhost:3000/api/ai/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-real-ip": "10.9.0.5" },
        body: "x".repeat(260 * 1024),
      })
    );
    expect(hugeRes.status).toBe(413);

    // 3. Upstream Gemini 429 -> propagated as HTTP 429
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: "quota" }), { status: 429 }))
    );
    const quotaRes = await POST(
      new Request("http://localhost:3000/api/ai/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-real-ip": "10.9.0.6" },
        body: JSON.stringify({
          document: SAMPLE_CV_DRAFTS[0]!,
          targetLocale: "en",
        }),
      })
    );
    expect(quotaRes.status).toBe(429);

    // 4. Upstream Gemini 500 -> HTTP 502
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("boom", { status: 500 })));
    const errRes = await POST(
      new Request("http://localhost:3000/api/ai/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-real-ip": "10.9.0.7" },
        body: JSON.stringify({
          document: SAMPLE_CV_DRAFTS[0]!,
          targetLocale: "en",
        }),
      })
    );
    expect(errRes.status).toBe(502);

    // 5. Local per-IP sliding-window rate limit (20 requests allowed, 21st -> 429)
    for (let i = 0; i < 20; i += 1) {
      await POST(
        new Request("http://localhost:3000/api/ai/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-real-ip": "10.9.0.99" },
          body: JSON.stringify({
            document: createEmptyCvDraft({ fullName: "Rate Limit User" }),
            targetLocale: "id",
          }),
        })
      );
    }
    const burstRes = await POST(
      new Request("http://localhost:3000/api/ai/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-real-ip": "10.9.0.99" },
        body: JSON.stringify({
          document: createEmptyCvDraft({ fullName: "Rate Limit User" }),
          targetLocale: "id",
        }),
      })
    );
    expect(burstRes.status).toBe(429);
    expect(burstRes.headers.get("retry-after")).toBeTruthy();
  });
});
