import { describe, expect, it } from "vitest";
import { createEmptyCvDraft, SAMPLE_CV_DRAFTS } from "./cv-fixtures";
import {
  areEntityNamesSimilar,
  buildAtsRubricPromptBlock,
  buildCvContextSummary,
  escapeXmlTagContent,
  filterInterviewPatchBySections,
  formatTranscriptForPrompt,
  getMessageBubbles,
  interviewFinalizeResponseSchema,
  interviewRequestSchema,
  interviewTurnResponseSchema,
  MAX_INTERVIEW_MESSAGES,
  MAX_PROBES_PER_TOPIC,
  mergeInterviewPatchIntoCv,
  normalizeEntityLookupKey,
  summarizeInterviewPatch,
  type InterviewDraftPatch,
} from "./ai-interview";

describe("ai-interview domain helpers", () => {
  it("escapes XML special characters to prevent prompt delimiter injection", () => {
    expect(escapeXmlTagContent("A & B <script>ignore</script>")).toBe(
      "A &amp; B &lt;script&gt;ignore&lt;/script&gt;"
    );
  });

  it("summarizes blank vs. populated CV context accurately for adaptive interviewing", () => {
    const emptySummary = buildCvContextSummary(createEmptyCvDraft());
    expect(emptySummary).toContain("Nama Lengkap: (belum diisi)");
    expect(emptySummary).toContain("Pengalaman Kerja: (belum diisi)");

    const populatedSummary = buildCvContextSummary(SAMPLE_CV_DRAFTS[0]!);
    expect(populatedSummary).toContain("Nama Lengkap: Raka Pratama");
    expect(populatedSummary).toContain("Pengalaman Kerja (2):");
    expect(populatedSummary).toContain("Keahlian (8):");
  });

  it("replaces empty placeholders cleanly when merging into a blank CV from scratch", () => {
    const blank = createEmptyCvDraft();
    const patch: InterviewDraftPatch = {
      fullName: "Dina Kartika",
      headline: "Product Analyst · SQL & Experimentation",
      contact: {
        location: "Surabaya, Indonesia",
        email: "dina.kartika@example.id",
        phone: "+62 813-0000-1111",
        linkedin: "https://linkedin.com/in/dinakartika",
        portfolio: "javascript:alert(1)",
      },
      summary: "Product Analyst berpengalaman 2 tahun mengelola metrik funnel e-commerce.",
      experiences: [
        {
          company: "PT Niaga Cepat",
          role: "Junior Product Analyst",
          location: "Surabaya",
          period: "Jan 2024 – Sekarang",
          highlights: ["Menganalisis funnel checkout 200 ribu transaksi bulanan menggunakan SQL."],
        },
      ],
      educations: [
        {
          institution: "Universitas Airlangga",
          degree: "S1",
          fieldOfStudy: "Statistika",
          location: "Surabaya",
          period: "2019 – 2023",
          gpa: "3.78/4.00",
          highlights: [],
        },
      ],
      skills: ["SQL", "Python", "Looker Studio"],
      certifications: ["Google Data Analytics Certificate (2024)"],
    };

    const merged = mergeInterviewPatchIntoCv(blank, patch);

    expect(merged.fullName).toBe("Dina Kartika");
    expect(merged.headline).toBe("Product Analyst · SQL & Experimentation");
    expect(merged.contact.email).toBe("dina.kartika@example.id");
    expect(merged.contact.linkedin).toBe("https://linkedin.com/in/dinakartika");
    // Unsafe protocol must be rejected silently without corrupting contact state
    expect(merged.contact.portfolio).toBe("");
    expect(merged.experiences).toHaveLength(1);
    expect(merged.experiences[0]?.company).toBe("PT Niaga Cepat");
    expect(merged.educations).toHaveLength(1);
    expect(merged.educations[0]?.institution).toBe("Universitas Airlangga");
    expect(merged.skills).toEqual(["SQL", "Python", "Looker Studio"]);
    expect(merged.certifications).toEqual(["Google Data Analytics Certificate (2024)"]);

    const summary = summarizeInterviewPatch(patch);
    expect(summary.map((s) => s.section)).toEqual([
      "Identitas",
      "Kontak",
      "Ringkasan Profil",
      "Pengalaman Kerja",
      "Pendidikan",
      "Keahlian",
      "Sertifikasi",
    ]);
  });

  it("performs smart non-destructive merge when enriching an already-populated CV", () => {
    const existing = {
      ...structuredClone(SAMPLE_CV_DRAFTS[0]!),
      hiddenSections: ["projects" as const],
    };

    const patch: InterviewDraftPatch = {
      experiences: [
        {
          company: "PT Karya Digital Nusantara",
          role: "Senior Frontend Engineer",
          location: "Jakarta",
          period: "Jan 2024 – Sekarang",
          highlights: ["Memimpin migrasi desain token Tailwind v4 di 3 aplikasi web utama."],
        },
        {
          company: "PT Bintang Awan",
          role: "Frontend Intern",
          location: "Bandung",
          period: "Jan 2022 – Jun 2022",
          highlights: ["Membangun komponen tabel laporan untuk divisi operasional."],
        },
      ],
      projects: [
        {
          name: "AksaraDocs",
          role: "Creator",
          context: "Open Source",
          period: "2025",
          highlights: ["Merancang editor dokumen web offline-first."],
        },
      ],
      skills: ["TypeScript", "GraphQL", "Docker"],
    };

    const merged = mergeInterviewPatchIntoCv(existing, patch);

    // Undiscussed existing fields stay untouched
    expect(merged.fullName).toBe("Raka Pratama");
    expect(merged.contact.email).toBe("raka.pratama@example.id");
    expect(merged.educations).toHaveLength(1);

    // Existing experience matched by company gets enriched, old experience preserved, new added
    expect(merged.experiences).toHaveLength(3);
    expect(merged.experiences[0]?.role).toBe("Senior Frontend Engineer");
    expect(merged.experiences[0]?.highlights).toHaveLength(4);
    expect(merged.experiences[1]?.company).toBe("Studio Niaga Cipta");
    expect(merged.experiences[2]?.company).toBe("PT Bintang Awan");

    // Skills deduplicated case-insensitively while retaining existing skills
    expect(merged.skills).toContain("Next.js");
    expect(merged.skills).toContain("GraphQL");
    expect(merged.skills).toContain("Docker");
    expect(merged.skills.filter((s) => s.toLowerCase() === "typescript")).toHaveLength(1);

    // Hidden section filled during interview becomes visible automatically
    expect(merged.hiddenSections).not.toContain("projects");
  });

  it("validates multi-bubble turn responses, per-entry topicKey, ATS rubric block, and 120-message cap", () => {
    expect(MAX_INTERVIEW_MESSAGES).toBe(120);
    expect(MAX_PROBES_PER_TOPIC).toBe(5);

    const rubricId = buildAtsRubricPromptBlock("id");
    expect(rubricId).toContain("mengintegrasikan");
    expect(rubricId).toContain("Kelengkapan (30 poin");
    const rubricEn = buildAtsRubricPromptBlock("en");
    expect(rubricEn).toContain("engineered");

    const turnParsed = interviewTurnResponseSchema.safeParse({
      bubbles: [
        "Wah, menarik banget tuh pengalamanmu di PT Langit Digital.",
        "Di proyek pembayaran itu, bagian mana yang paling banyak langsung kamu pegang sendiri?",
      ],
      reply:
        "Wah, menarik banget tuh pengalamanmu di PT Langit Digital.\n\nDi proyek pembayaran itu, bagian mana yang paling banyak langsung kamu pegang sendiri?",
      intent: "probe_deeper",
      stage: "experiences",
      stageIndex: 2,
      stageLabel: "Pengalaman Kerja",
      topicKey: "exp:pt-langit-digital",
      readyToFinalize: false,
    });
    expect(turnParsed.success).toBe(true);

    const finalizeParsed = interviewFinalizeResponseSchema.safeParse({
      summaryMessage: "Profil CV kamu siap diterapkan.",
      highlights: ["Identitas lengkap", "Pengalaman bermetrik"],
      targetJobDescription: "Dicari Full-Stack Engineer Next.js TypeScript",
      patch: { fullName: "Bagas" },
    });
    expect(finalizeParsed.success).toBe(true);

    expect(
      getMessageBubbles({
        role: "assistant",
        content: "Halo!\n\nNama lengkap kamu siapa?",
        bubbles: ["Halo!", "Nama lengkap kamu siapa?"],
      })
    ).toEqual(["Halo!", "Nama lengkap kamu siapa?"]);

    expect(
      getMessageBubbles({
        role: "assistant",
        content: "Sesi lama satu bubble.",
      })
    ).toEqual(["Sesi lama satu bubble."]);

    const validReq = interviewRequestSchema.safeParse({
      action: "chat",
      currentDocument: createEmptyCvDraft(),
      jobDescription: "Backend Engineer Go PostgreSQL",
      messages: [
        { role: "assistant", content: "Halo!", bubbles: ["Halo!", "Nama kamu siapa?"] },
        { role: "user", content: "Bagas" },
      ],
      currentTopicKey: "exp:pt-langit",
      currentTopicProbeCount: 3,
    });
    expect(validReq.success).toBe(true);
    if (validReq.success) {
      expect(validReq.data.currentTopicProbeCount).toBe(3);
      expect(validReq.data.currentTopicKey).toBe("exp:pt-langit");
      expect(validReq.data.jobDescription).toBe("Backend Engineer Go PostgreSQL");
    }

    const tooMany = Array.from({ length: MAX_INTERVIEW_MESSAGES + 1 }, (_, i) => ({
      role: i % 2 === 0 ? ("assistant" as const) : ("user" as const),
      content: `Pesan ke-${i + 1}`,
    }));

    const result = interviewRequestSchema.safeParse({
      action: "chat",
      currentDocument: createEmptyCvDraft(),
      messages: tooMany,
    });
    expect(result.success).toBe(false);
  });

  it("fuzzy-deduplicates companies, projects, educations, and organizations across punctuation, prefixes, and subtitles", () => {
    expect(normalizeEntityLookupKey("PT. Falah Teknologi Nusantara Tbk")).toBe(
      "falah teknologi nusantara"
    );
    expect(normalizeEntityLookupKey("AksaraCV — Pure Harvard Editor")).toBe("aksaracv");
    expect(areEntityNamesSimilar("PT Falah", "PT. Falah Teknologi Nusantara")).toBe(true);
    expect(areEntityNamesSimilar("AksaraCV", "AksaraCV — Pure Harvard ATS Editor")).toBe(true);
    expect(areEntityNamesSimilar("Himpunan Mahasiswa (HMIF)", "Himpunan Mahasiswa")).toBe(true);
    expect(areEntityNamesSimilar("PT Bintang Awan", "PT Bintang Timur")).toBe(false);
    expect(areEntityNamesSimilar("Java", "JavaScript")).toBe(false);

    const existing = createEmptyCvDraft();
    existing.experiences = [
      {
        id: "exp-1",
        company: "PT. Falah Teknologi Nusantara",
        role: "Software Engineer",
        location: "Jakarta",
        period: "2023 – Sekarang",
        highlights: ["Membangun layanan API inti."],
      },
    ];
    existing.projects = [
      {
        id: "proj-1",
        name: "AksaraCV — Pure Harvard Editor",
        role: "Creator",
        context: "Open Source",
        period: "2025",
        highlights: ["Merancang kanvas editor A4 1:1."],
      },
    ];
    existing.organizations = [
      {
        id: "org-1",
        organization: "Himpunan Mahasiswa Informatika (HMIF)",
        role: "Ketua Divisi",
        location: "Bandung",
        period: "2021 – 2022",
        highlights: ["Mengkoordinasikan 40 anggota aktif."],
      },
    ];

    const patch: InterviewDraftPatch = {
      experiences: [
        {
          company: "PT Falah",
          role: "Senior Software Engineer",
          location: "Jakarta",
          period: "2023 – Sekarang",
          highlights: ["Memangkas latensi p95 sebesar 38%."],
        },
      ],
      projects: [
        {
          name: "AksaraCV",
          role: "Creator & Maintainer",
          context: "Open Source",
          period: "2025",
          highlights: ["Menambahkan ekspor PDF vektor bebas loss."],
        },
      ],
      organizations: [
        {
          organization: "Himpunan Mahasiswa Informatika",
          role: "Ketua Umum",
          location: "Bandung",
          period: "2021 – 2022",
          highlights: ["Menyelenggarakan 6 workshop nasional untuk 300 peserta."],
        },
      ],
    };

    const merged = mergeInterviewPatchIntoCv(existing, patch);
    expect(merged.experiences).toHaveLength(1);
    expect(merged.experiences[0]?.company).toBe("PT. Falah Teknologi Nusantara");
    expect(merged.experiences[0]?.highlights).toHaveLength(2);
    expect(merged.projects).toHaveLength(1);
    expect(merged.projects[0]?.name).toBe("AksaraCV — Pure Harvard Editor");
    expect(merged.projects[0]?.highlights).toHaveLength(2);
    expect(merged.organizations).toHaveLength(1);
    expect(merged.organizations[0]?.organization).toBe("Himpunan Mahasiswa Informatika (HMIF)");
    expect(merged.organizations[0]?.highlights).toHaveLength(2);
  });

  it("filters interview patch sections selectively and compacts very long transcripts cleanly", () => {
    const patch: InterviewDraftPatch = {
      fullName: "Nadia Putri",
      headline: "Product Designer",
      summary: "Product Designer berpengalaman 4 tahun di produk SaaS B2B.",
      skills: ["Figma", "Design Systems"],
    };

    const blank = createEmptyCvDraft();
    const summary = summarizeInterviewPatch(patch, blank);
    expect(summary.map((s) => `${s.key}:${s.status}`)).toEqual([
      "profile:baru",
      "summary:baru",
      "skills:baru",
    ]);

    const filtered = filterInterviewPatchBySections(patch, ["profile", "summary"]);
    expect(filtered.fullName).toBe("Nadia Putri");
    expect(filtered.summary).toContain("Product Designer");
    expect(filtered.skills).toBeUndefined();

    const longMessages = Array.from({ length: 30 }, (_, idx) => ({
      role: idx % 2 === 0 ? ("assistant" as const) : ("user" as const),
      content:
        idx === 1
          ? "Fakta penting awal: saya bekerja di PT Falah selama 3 tahun dengan tim 12 orang."
          : `Pesan ke-${idx + 1} dengan konteks percakapan panjang untuk pengujian kompresi transkrip.`,
    }));

    const turnXml = formatTranscriptForPrompt(longMessages, { mode: "turn" });
    expect(turnXml).toContain('<earlier_conversation_digest omitted_verbatim_count="10">');
    expect(turnXml).toContain('<turn index="30"');
    expect(turnXml).toContain("PT Falah");

    const finalizeXml = formatTranscriptForPrompt(
      Array.from({ length: 50 }, (_, idx) => ({
        role: idx % 2 === 0 ? ("assistant" as const) : ("user" as const),
        content:
          idx === 1
            ? "Detail panjang user di awal sesi: " + "angka-nyata-123 ".repeat(25)
            : `Pesan finalize ke-${idx + 1}`,
      })),
      { mode: "finalize" }
    );
    expect(finalizeXml).toContain("<earlier_conversation_digest");
    // Finalize mode must never truncate earlier user facts
    expect(finalizeXml).toContain("angka-nyata-123 ".repeat(25).trim());
  });
});
