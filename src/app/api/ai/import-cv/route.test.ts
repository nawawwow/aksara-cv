// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_IMPORT_CV_BYTES } from "@/lib/ai-import";
import { SAMPLE_CV_DRAFTS } from "@/lib/cv-fixtures";
import { buildCvDocxBuffer } from "@/lib/docx-builder";
import { maxDuration, POST, resetImportCvRateLimiter } from "./route";

function makeMultipartRequest(file: File, ip = "10.3.0.1"): Request {
  const formData = new FormData();
  formData.append("file", file);
  return new Request("http://localhost:3000/api/ai/import-cv", {
    method: "POST",
    headers: { "x-real-ip": ip },
    body: formData,
  });
}

describe("POST /api/ai/import-cv", () => {
  const originalGeminiKey = process.env.GEMINI_API_KEY;
  const originalModelName = process.env.AI_MODEL_NAME;

  beforeEach(() => {
    resetImportCvRateLimiter();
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

  it("returns honest HTTP 503 when GEMINI_API_KEY is not configured (no fake local fallback)", async () => {
    const pdfFile = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31])], "cv.pdf", {
      type: "application/pdf",
    });

    const response = await POST(makeMultipartRequest(pdfFile, "10.3.0.1"));
    expect(response.status).toBe(503);
    const body = (await response.json()) as { error: string };
    expect(body.error).toMatch(/GEMINI_API_KEY/i);
  });

  it("parses an uploaded PDF natively via gemini-4-hydrogen inlineData multimodal request", async () => {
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
                      detectedLocale: "en",
                      warnings: [],
                      patch: {
                        fullName: "Nadia Putri",
                        headline: "Product Designer · Design Systems",
                        contact: {
                          email: "nadia@example.com",
                          phone: "+62 812-1111-2222",
                          location: "Jakarta, Indonesia",
                          linkedin: "https://linkedin.com/in/nadiaputri",
                          portfolio: "javascript:alert(1)",
                        },
                        summary:
                          "Product Designer with 4 years of experience scaling design systems across fintech apps.",
                        experiences: [
                          {
                            company: "PT Ruang Karya",
                            role: "Senior Product Designer",
                            location: "Jakarta",
                            period: "2022 - Present",
                            highlights: [
                              "• Designed a unified Figma token system adopted across 5 web apps.",
                            ],
                          },
                        ],
                        projects: [],
                        educations: [
                          {
                            institution: "Institut Teknologi Bandung",
                            degree: "B.Des.",
                            fieldOfStudy: "Visual Communication Design",
                            location: "Bandung",
                            period: "2017 - 2021",
                            gpa: "3.79/4.00",
                            highlights: [],
                          },
                        ],
                        organizations: [],
                        skills: ["Figma", "Design Systems", "Prototyping"],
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

    const pdfBytes = new TextEncoder().encode("%PDF-1.4\n%fake-pdf-body\n%%EOF");
    const pdfFile = new File([pdfBytes], "Nadia-Putri-Resume.pdf", { type: "application/pdf" });
    const response = await POST(makeMultipartRequest(pdfFile, "10.3.0.2"));

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const body = (await response.json()) as {
      detectedLocale: string;
      fileType: string;
      warnings: string[];
      document: {
        fullName: string;
        cvLocale: string;
        contact: { portfolio: string };
        experiences: Array<{ highlights: string[] }>;
        hiddenSections: string[];
      };
    };

    expect(body.fileType).toBe("pdf");
    expect(body.detectedLocale).toBe("en");
    expect(body.document.cvLocale).toBe("en");
    expect(body.document.fullName).toBe("Nadia Putri");
    expect(body.document.contact.portfolio).toBe("");
    expect(body.document.experiences[0]?.highlights[0]).toBe(
      "Designed a unified Figma token system adopted across 5 web apps."
    );
    expect(body.document.hiddenSections).toEqual(["projects", "organizations", "certifications"]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("gemini-4-hydrogen:generateContent");
    const sentPayload = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body ?? "{}")) as {
      contents?: Array<{
        parts?: Array<{ text?: string; inlineData?: { mimeType?: string; data?: string } }>;
      }>;
      generationConfig?: { thinkingConfig?: { thinkingLevel?: string } };
    };
    expect(sentPayload.contents?.[0]?.parts?.[1]?.inlineData?.mimeType).toBe("application/pdf");
    expect(sentPayload.contents?.[0]?.parts?.[1]?.inlineData?.data).toBe(
      Buffer.from(pdfBytes).toString("base64")
    );
    expect(sentPayload.generationConfig?.thinkingConfig).toEqual({ thinkingLevel: "LOW" });
  });

  it("extracts text from a genuine AksaraCV .docx via mammoth and parses structured JSON", async () => {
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
                      detectedLocale: "id",
                      warnings: [],
                      patch: {
                        fullName: "Raka Pratama",
                        headline: "Full-Stack Software Engineer",
                        contact: {
                          email: "raka.pratama@example.id",
                          phone: "+62 812 8899 1020",
                          location: "Jakarta, Indonesia",
                          linkedin: "",
                          portfolio: "",
                        },
                        summary: "Software Engineer berpengalaman membangun aplikasi Next.js.",
                        experiences: [
                          {
                            company: "PT Karya Digital Nusantara",
                            role: "Frontend Engineer",
                            location: "Jakarta",
                            period: "Jan 2023 - Sekarang",
                            highlights: ["Meningkatkan performa web sebesar 40%."],
                          },
                        ],
                        projects: [],
                        educations: [],
                        organizations: [],
                        skills: ["Next.js", "TypeScript", "React"],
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

    const docxBuffer = await buildCvDocxBuffer(SAMPLE_CV_DRAFTS[0]!);
    const docxFile = new File([new Uint8Array(docxBuffer)], "Raka-Pratama-CV.docx", {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });

    const response = await POST(makeMultipartRequest(docxFile, "10.3.0.3"));
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      fileType: string;
      detectedLocale: string;
      document: { fullName: string };
    };
    expect(body.fileType).toBe("docx");
    expect(body.detectedLocale).toBe("id");
    expect(body.document.fullName).toBe("Raka Pratama");

    const sentPayload = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body ?? "{}")) as {
      contents?: Array<{ parts?: Array<{ text?: string }> }>;
    };
    const promptSent = sentPayload.contents?.[0]?.parts?.[0]?.text ?? "";
    expect(promptSent).toContain("<cv_docx_text>");
    expect(promptSent).toContain("Raka Pratama");
    expect(promptSent).toContain("PT Karya Digital Nusantara");
  });

  it("rejects spoofed magic bytes (400), oversized files (413), empty non-CV output (422), upstream errors (502), and rate-limit bursts (429)", async () => {
    process.env.GEMINI_API_KEY = "test-server-key";

    const spoofedPdf = new File(["<html>not a pdf</html>"], "fake.pdf", {
      type: "application/pdf",
    });
    const spoofedRes = await POST(makeMultipartRequest(spoofedPdf, "10.3.0.4"));
    expect(spoofedRes.status).toBe(400);

    const hugeBytes = new Uint8Array(MAX_IMPORT_CV_BYTES + 16);
    hugeBytes.set([0x25, 0x50, 0x44, 0x46]);
    const hugePdf = new File([hugeBytes], "huge.pdf", { type: "application/pdf" });
    const hugeRes = await POST(makeMultipartRequest(hugePdf, "10.3.0.4"));
    expect(hugeRes.status).toBe(413);

    // Non-CV / unreadable PDF returns honest 422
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
                        detectedLocale: "id",
                        warnings: ["Dokumen tidak berisi informasi CV."],
                        patch: {
                          fullName: "",
                          headline: "",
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
                          skills: [],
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
      )
    );
    const blankPdf = new File(["%PDF-1.4\n%%EOF"], "receipt.pdf", { type: "application/pdf" });
    const emptyCvRes = await POST(makeMultipartRequest(blankPdf, "10.3.0.4"));
    expect(emptyCvRes.status).toBe(422);

    // Upstream failure (502) & per-IP rate limit (20/10m -> 21st is 429)
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("upstream error", { status: 500 }))
    );

    let lastStatus = 0;
    let retryAfter: string | null = null;
    for (let i = 0; i < 21; i += 1) {
      const validPdf = new File(["%PDF-1.4\n%%EOF"], "cv.pdf", { type: "application/pdf" });
      const res = await POST(makeMultipartRequest(validPdf, "10.3.0.9"));
      if (i === 0) expect(res.status).toBe(502);
      lastStatus = res.status;
      retryAfter = res.headers.get("Retry-After");
    }

    expect(lastStatus).toBe(429);
    expect(Number(retryAfter)).toBeGreaterThanOrEqual(1);
  });

  it("propagates upstream Gemini 429 quota limits as HTTP 429 and exports maxDuration=60", async () => {
    expect(maxDuration).toBe(60);
    process.env.GEMINI_API_KEY = "test-server-key";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("quota exceeded", { status: 429 }))
    );

    const validPdf = new File(["%PDF-1.4\n%%EOF"], "cv.pdf", { type: "application/pdf" });
    const res = await POST(makeMultipartRequest(validPdf, "10.3.0.10"));
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("60");
  });
});
