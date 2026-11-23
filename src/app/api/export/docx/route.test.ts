import { beforeEach, describe, expect, it } from "vitest";
import { SAMPLE_CV_DRAFTS } from "@/lib/cv-fixtures";
import { POST, resetDocxRateLimiter } from "./route";

describe("POST /api/export/docx", () => {
  beforeEach(() => {
    resetDocxRateLimiter();
  });

  it("returns HTTP 200 and a binary OOXML .docx attachment for a valid CvDocument", async () => {
    const sample = SAMPLE_CV_DRAFTS[0]!;
    const req = new Request("http://localhost:3000/api/export/docx", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(sample),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    );
    expect(res.headers.get("Content-Disposition")).toContain("Raka-Pratama-Harvard-CV.docx");

    const arrayBuffer = await res.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    expect(String.fromCharCode(bytes[0] ?? 0, bytes[1] ?? 0)).toBe("PK");
  });

  it("returns HTTP 400 with Indonesian message on invalid schema or dangerous URLs", async () => {
    const invalidPayload = {
      ...SAMPLE_CV_DRAFTS[0]!,
      contact: {
        ...SAMPLE_CV_DRAFTS[0]!.contact,
        linkedin: "javascript:alert(1)",
      },
    };

    const req = new Request("http://localhost:3000/api/export/docx", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(invalidPayload),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    const json = (await res.json()) as { error: string };
    expect(json.error).toMatch(/valid|tautan|tidak/i);
  });

  it("returns HTTP 413 when payload exceeds 512KB limit", async () => {
    const oversizedBody = JSON.stringify({
      ...SAMPLE_CV_DRAFTS[0]!,
      summary: "A".repeat(600_000),
    });

    const req = new Request("http://localhost:3000/api/export/docx", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: oversizedBody,
    });

    const res = await POST(req);
    expect(res.status).toBe(413);
  });

  it("returns localized Indonesian error when required fields are missing instead of raw Zod English", async () => {
    const req = new Request("http://localhost:3000/api/export/docx", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName: "A", contact: {} }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    const json = (await res.json()) as { error: string };
    expect(json.error).not.toMatch(/Invalid input|received undefined/i);
    expect(json.error).toMatch(/tidak lengkap|tidak valid|minimal/i);
  });
});
