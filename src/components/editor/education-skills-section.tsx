"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button, DossierCard, Input, Textarea } from "@/components/ui";
import type { CvDocument, CvEducation, CvOrganization } from "@/lib/cv-schema";

export interface EducationSkillsSectionProps {
  doc: CvDocument;
  onUpdate: (patch: Partial<CvDocument>) => void;
}

function createEmptyEducation(): CvEducation {
  return {
    id: `edu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    institution: "",
    degree: "S1",
    fieldOfStudy: "",
    period: "",
    gpa: "",
    highlights: [],
  };
}

function createEmptyOrganization(): CvOrganization {
  return {
    id: `org-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    role: "",
    organization: "",
    period: "",
    highlights: [],
  };
}

function parseCommaOrLineList(raw: string): string[] {
  return raw
    .split(/[,\n]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * Form section covering Education, Organizations, Skills, and Certifications.
 */
export function EducationSkillsSection({ doc, onUpdate }: EducationSkillsSectionProps) {
  const updateEducation = (id: string, patch: Partial<CvEducation>) => {
    onUpdate({
      educations: doc.educations.map((edu) => (edu.id === id ? { ...edu, ...patch } : edu)),
    });
  };

  const updateOrganization = (id: string, patch: Partial<CvOrganization>) => {
    onUpdate({
      organizations: doc.organizations.map((org) => (org.id === id ? { ...org, ...patch } : org)),
    });
  };

  return (
    <div className="space-y-6">
      <DossierCard
        title="Pendidikan"
        action={
          <Button
            variant="secondary"
            onClick={() => onUpdate({ educations: [...doc.educations, createEmptyEducation()] })}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tambah Pendidikan
          </Button>
        }
      >
        {doc.educations.length === 0 ? (
          <p className="text-sm text-secondary">Belum ada riwayat pendidikan.</p>
        ) : (
          <div className="space-y-4">
            {doc.educations.map((edu, idx) => (
              <div
                key={edu.id}
                className="space-y-3 rounded-sm border border-outline bg-surface-subtle p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold text-primary">
                    Pendidikan #{idx + 1}
                  </span>
                  <Button
                    variant="ghost"
                    onClick={() =>
                      onUpdate({ educations: doc.educations.filter((item) => item.id !== edu.id) })
                    }
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    Hapus
                  </Button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label="Institusi / Universitas"
                    value={edu.institution}
                    onChange={(e) => updateEducation(edu.id, { institution: e.target.value })}
                    placeholder="Institut Teknologi Bandung"
                  />
                  <Input
                    label="Jenjang / Gelar"
                    value={edu.degree}
                    onChange={(e) => updateEducation(edu.id, { degree: e.target.value })}
                    placeholder="S1"
                  />
                  <Input
                    label="Jurusan"
                    value={edu.fieldOfStudy ?? ""}
                    onChange={(e) => updateEducation(edu.id, { fieldOfStudy: e.target.value })}
                    placeholder="Teknik Informatika"
                  />
                  <Input
                    label="Periode"
                    value={edu.period}
                    onChange={(e) => updateEducation(edu.id, { period: e.target.value })}
                    placeholder="2019 – 2023"
                  />
                  <Input
                    label="IPK (Opsional)"
                    value={edu.gpa ?? ""}
                    onChange={(e) => updateEducation(edu.id, { gpa: e.target.value })}
                    placeholder="3.78/4.00"
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </DossierCard>

      <DossierCard
        title="Organisasi & Kepemimpinan"
        description="Sangat membantu untuk fresh graduate atau menunjukkan inisiatif kepemimpinan."
        action={
          <Button
            variant="secondary"
            onClick={() =>
              onUpdate({ organizations: [...doc.organizations, createEmptyOrganization()] })
            }
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tambah Organisasi
          </Button>
        }
      >
        {doc.organizations.length === 0 ? (
          <p className="text-sm text-secondary">Belum ada pengalaman organisasi.</p>
        ) : (
          <div className="space-y-4">
            {doc.organizations.map((org, idx) => (
              <div
                key={org.id}
                className="space-y-3 rounded-sm border border-outline bg-surface-subtle p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold text-primary">
                    Organisasi #{idx + 1}
                  </span>
                  <Button
                    variant="ghost"
                    onClick={() =>
                      onUpdate({
                        organizations: doc.organizations.filter((item) => item.id !== org.id),
                      })
                    }
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    Hapus
                  </Button>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <Input
                    label="Peran"
                    value={org.role}
                    onChange={(e) => updateOrganization(org.id, { role: e.target.value })}
                    placeholder="Ketua Divisi"
                  />
                  <Input
                    label="Nama Organisasi"
                    value={org.organization}
                    onChange={(e) => updateOrganization(org.id, { organization: e.target.value })}
                    placeholder="BEM Fakultas"
                  />
                  <Input
                    label="Periode"
                    value={org.period}
                    onChange={(e) => updateOrganization(org.id, { period: e.target.value })}
                    placeholder="2022 – 2023"
                  />
                </div>

                <Textarea
                  label="Poin Kontribusi (pisahkan per baris)"
                  rows={2}
                  value={org.highlights.join("\n")}
                  onChange={(e) =>
                    updateOrganization(org.id, {
                      highlights: e.target.value
                        .split(/\r?\n/)
                        .map((line) => line.trim())
                        .filter(Boolean),
                    })
                  }
                />
              </div>
            ))}
          </div>
        )}
      </DossierCard>

      <DossierCard title="Keahlian & Sertifikasi">
        <div className="space-y-4">
          <Textarea
            label="Daftar Keahlian (pisahkan dengan koma)"
            rows={2}
            value={doc.skills.join(", ")}
            onChange={(e) => onUpdate({ skills: parseCommaOrLineList(e.target.value) })}
            placeholder="TypeScript, Next.js, Tailwind CSS, SQL, Microsoft Excel"
          />
          <Textarea
            label="Sertifikasi & Lisensi (pisahkan per baris, opsional)"
            rows={2}
            value={doc.certifications.join("\n")}
            onChange={(e) =>
              onUpdate({
                certifications: e.target.value
                  .split(/\r?\n/)
                  .map((line) => line.trim())
                  .filter(Boolean),
              })
            }
            placeholder="AWS Certified Cloud Practitioner"
          />
        </div>
      </DossierCard>
    </div>
  );
}
