"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AtsBadge, Button, DossierCard, buttonClassName } from "@/components/ui";
import { SAMPLE_CV_DRAFTS } from "@/lib/cv-fixtures";
import type { CvLocale, TemplateId } from "@/lib/cv-schema";
import { CvPreview } from "./cv-preview";

const TEMPLATE_CARDS: Array<{
  id: TemplateId;
  name: string;
  badge: string;
  summary: string;
  rules: string[];
}> = [
  {
    id: "harvard",
    name: "Harvard ATS",
    badge: "Standar Kampus & Korporasi",
    summary:
      "Tata letak klasik satu kolom terinspirasi Harvard Career Office. Tanpa foto profil, tanpa tabel, dan kontras tinta tinggi untuk akurasi parser ATS maksimal.",
    rules: [
      "Header rata tengah dengan tipografi editorial serif",
      "Tanpa foto profil untuk perusahaan multinasional & BUMN berbasis ATS ketat",
      "Urutan baca linear: Ringkasan → Pengalaman → Pendidikan → Organisasi → Keahlian",
    ],
  },
  {
    id: "modern-ats",
    name: "Modern ATS",
    badge: "Startup & Korporasi Indonesia",
    summary:
      "Hierarki modern rata kiri dengan garis aksen zamrud tipis dan opsi foto profil opsional yang tetap aman dibaca oleh sistem ATS.",
    rules: [
      "Header rata kiri dengan tipografi sans-serif bersih",
      "Mendukung unggah foto profil PNG/JPEG opsional (maks. 400KB)",
      "Ekspor PDF vektor & DOCX satu kolom bebas kotak teks mengambang",
    ],
  },
];

/**
 * Interactive template gallery and live A4 preview switcher for /template-ats.
 */
export function TemplateShowcase() {
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateId>("harvard");
  const [selectedSampleId, setSelectedSampleId] = useState<string>(SAMPLE_CV_DRAFTS[0]!.id);
  const [cvLocale, setCvLocale] = useState<CvLocale>("id");

  const previewDoc = useMemo(() => {
    const base =
      SAMPLE_CV_DRAFTS.find((item) => item.id === selectedSampleId) ?? SAMPLE_CV_DRAFTS[0]!;
    return {
      ...base,
      templateId: selectedTemplate,
      cvLocale,
    };
  }, [selectedTemplate, selectedSampleId, cvLocale]);

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <AtsBadge variant="pass">KOLOM TUNGGAL · BEBAS TABEL · 0PX PRINT EDGE</AtsBadge>
        <h1 className="font-serif text-[36px] leading-[1.15] tracking-[-0.02em] text-primary sm:text-[44px]">
          Galeri Template CV ATS
        </h1>
        <p className="max-w-2xl text-base leading-[1.6] text-secondary">
          Bandingkan pratinjau langsung template Harvard ATS dan Modern ATS sebelum menyunting.
          Semua template gratis diekspor ke PDF dan DOCX tanpa watermark.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {TEMPLATE_CARDS.map((tpl) => {
          const isSelected = selectedTemplate === tpl.id;
          return (
            <DossierCard
              key={tpl.id}
              title={tpl.name}
              description={tpl.summary}
              action={<AtsBadge variant={isSelected ? "pass" : "neutral"}>{tpl.badge}</AtsBadge>}
            >
              <div className="space-y-4">
                <ul className="space-y-2 text-sm text-secondary">
                  {tpl.rules.map((rule) => (
                    <li key={rule}>• {rule}</li>
                  ))}
                </ul>

                <div className="flex flex-wrap gap-3 pt-2">
                  <Button
                    variant={isSelected ? "primary" : "secondary"}
                    aria-pressed={isSelected}
                    onClick={() => setSelectedTemplate(tpl.id)}
                  >
                    Pratinjau {tpl.name}
                  </Button>
                  <Link
                    href={`/buat-cv?template=${tpl.id}&sample=${selectedSampleId}`}
                    className={buttonClassName("secondary")}
                  >
                    Gunakan Template
                  </Link>
                </div>
              </div>
            </DossierCard>
          );
        })}
      </div>

      <DossierCard
        title="Pratinjau Langsung Lembar A4"
        description="Uji tampilan contoh profil Indonesia dengan pilihan bahasa header ID atau EN."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={cvLocale === "id" ? "primary" : "secondary"}
              aria-pressed={cvLocale === "id"}
              onClick={() => setCvLocale("id")}
            >
              Bahasa Indonesia
            </Button>
            <Button
              variant={cvLocale === "en" ? "primary" : "secondary"}
              aria-pressed={cvLocale === "en"}
              onClick={() => setCvLocale("en")}
            >
              Bahasa Inggris
            </Button>
          </div>
        }
      >
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-semibold text-secondary">Contoh Profil:</span>
            {SAMPLE_CV_DRAFTS.map((sample) => (
              <Button
                key={sample.id}
                variant={selectedSampleId === sample.id ? "primary" : "secondary"}
                onClick={() => setSelectedSampleId(sample.id)}
              >
                {sample.draftTitle.replace(/^Contoh —\s*/, "")}
              </Button>
            ))}
          </div>

          <div className="rounded-md border border-outline bg-surface-subtle p-3 sm:p-6">
            <CvPreview doc={previewDoc} />
          </div>
        </div>
      </DossierCard>
    </div>
  );
}
