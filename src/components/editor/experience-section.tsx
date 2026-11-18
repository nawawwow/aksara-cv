"use client";

import { Plus, Sparkles, Trash2 } from "lucide-react";
import { Button, DossierCard, Input } from "@/components/ui";
import type { CvExperience } from "@/lib/cv-schema";

const QUICK_ACTION_VERBS = [
  "Memimpin",
  "Mengembangkan",
  "Meningkatkan",
  "Mengelola",
  "Mengoptimalkan",
  "Memangkas",
] as const;

export interface AiRewriteTarget {
  experienceId: string;
  bulletIndex: number;
  role: string;
  rawText: string;
}

export interface ExperienceSectionProps {
  experiences: CvExperience[];
  aiEnabled: boolean;
  onChange: (experiences: CvExperience[]) => void;
  onRequestAiRewrite: (target: AiRewriteTarget) => void;
}

function createEmptyExperience(): CvExperience {
  return {
    id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    role: "",
    company: "",
    location: "",
    period: "",
    highlights: [""],
  };
}

/**
 * Work experience editor with bullet list controls, Indonesian action-verb chips, and AI rewrite hooks.
 */
export function ExperienceSection({
  experiences,
  aiEnabled,
  onChange,
  onRequestAiRewrite,
}: ExperienceSectionProps) {
  const updateExp = (id: string, patch: Partial<CvExperience>) => {
    onChange(experiences.map((exp) => (exp.id === id ? { ...exp, ...patch } : exp)));
  };

  const removeExp = (id: string) => {
    onChange(experiences.filter((exp) => exp.id !== id));
  };

  const updateBullet = (exp: CvExperience, bulletIdx: number, value: string) => {
    const next = exp.highlights.map((item, idx) => (idx === bulletIdx ? value : item));
    updateExp(exp.id, { highlights: next });
  };

  const appendVerbToBullet = (exp: CvExperience, bulletIdx: number, verb: string) => {
    const current = exp.highlights[bulletIdx] ?? "";
    const trimmed = current.trim();
    const nextValue = trimmed
      ? `${verb} ${trimmed.charAt(0).toLowerCase()}${trimmed.slice(1)}`
      : `${verb} `;
    updateBullet(exp, bulletIdx, nextValue);
  };

  return (
    <DossierCard
      title="Pengalaman Kerja"
      description="Awali setiap poin dengan kata kerja aktif dan sertakan angka dampak (%, Rp, waktu)."
      action={
        <Button
          variant="secondary"
          onClick={() => onChange([...experiences, createEmptyExperience()])}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Tambah Pengalaman
        </Button>
      }
    >
      {experiences.length === 0 ? (
        <p className="text-sm text-secondary">
          Belum ada pengalaman kerja. Klik &ldquo;Tambah Pengalaman&rdquo; untuk memulai.
        </p>
      ) : (
        <div className="space-y-6">
          {experiences.map((exp, expIdx) => (
            <div
              key={exp.id}
              className="space-y-4 rounded-sm border border-outline bg-surface-subtle p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-primary">
                  Pengalaman #{expIdx + 1}
                </span>
                <Button variant="ghost" onClick={() => removeExp(exp.id)}>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Hapus
                </Button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="Posisi / Jabatan"
                  value={exp.role}
                  onChange={(e) => updateExp(exp.id, { role: e.target.value })}
                  placeholder="Frontend Engineer"
                />
                <Input
                  label="Perusahaan"
                  value={exp.company}
                  onChange={(e) => updateExp(exp.id, { company: e.target.value })}
                  placeholder="PT Karya Digital Nusantara"
                />
                <Input
                  label="Lokasi (Opsional)"
                  value={exp.location ?? ""}
                  onChange={(e) => updateExp(exp.id, { location: e.target.value })}
                  placeholder="Jakarta"
                />
                <Input
                  label="Periode"
                  value={exp.period}
                  onChange={(e) => updateExp(exp.id, { period: e.target.value })}
                  placeholder="Jan 2024 – Sekarang"
                />
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-primary">Poin Pencapaian</span>
                  <Button
                    variant="secondary"
                    onClick={() => updateExp(exp.id, { highlights: [...exp.highlights, ""] })}
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Tambah Poin
                  </Button>
                </div>

                {exp.highlights.map((bullet, bulletIdx) => (
                  <div
                    key={`${exp.id}-b-${bulletIdx}`}
                    className="space-y-2 rounded-sm border border-outline bg-surface p-3"
                  >
                    <Input
                      label={`Poin #${bulletIdx + 1}`}
                      value={bullet}
                      onChange={(e) => updateBullet(exp, bulletIdx, e.target.value)}
                      placeholder="Mengelola ... yang meningkatkan efisiensi sebesar 25%."
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div
                        className="flex flex-wrap gap-1.5"
                        aria-label="Sisipkan kata kerja aktif"
                      >
                        {QUICK_ACTION_VERBS.map((verb) => (
                          <button
                            key={verb}
                            type="button"
                            onClick={() => appendVerbToBullet(exp, bulletIdx, verb)}
                            className="min-h-[32px] cursor-pointer rounded-sm border border-outline bg-surface-subtle px-2 text-[11px] font-semibold text-secondary transition-colors hover:border-tertiary hover:text-tertiary"
                          >
                            + {verb}
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {aiEnabled ? (
                          <Button
                            variant="secondary"
                            onClick={() =>
                              onRequestAiRewrite({
                                experienceId: exp.id,
                                bulletIndex: bulletIdx,
                                role: exp.role || "Profesional",
                                rawText: bullet,
                              })
                            }
                            disabled={bullet.trim().length < 5}
                          >
                            <Sparkles className="h-4 w-4" aria-hidden="true" />
                            Perbaiki dengan AI
                          </Button>
                        ) : null}
                        {exp.highlights.length > 1 ? (
                          <Button
                            variant="ghost"
                            onClick={() =>
                              updateExp(exp.id, {
                                highlights: exp.highlights.filter((_, idx) => idx !== bulletIdx),
                              })
                            }
                          >
                            Hapus Poin
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </DossierCard>
  );
}
