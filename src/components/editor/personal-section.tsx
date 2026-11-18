"use client";

import { DossierCard, Input, Textarea } from "@/components/ui";
import type { CvContact, CvDocument } from "@/lib/cv-schema";
import { PhotoUploadField } from "./photo-upload-field";

export interface PersonalSectionProps {
  doc: CvDocument;
  onUpdate: (patch: Partial<CvDocument>) => void;
}

/**
 * Form section for candidate identity, contact links, optional photo, and professional summary.
 */
export function PersonalSection({ doc, onUpdate }: PersonalSectionProps) {
  const updateContact = (field: keyof CvContact, value: string) => {
    onUpdate({
      contact: {
        ...doc.contact,
        [field]: value,
      },
    });
  };

  return (
    <DossierCard
      title="Data Diri & Ringkasan"
      description="Informasi kontak wajib lengkap dan mudah dibaca oleh HR maupun sistem ATS."
    >
      <div className="space-y-4">
        <Input
          label="Judul Draf (Internal)"
          value={doc.draftTitle}
          onChange={(e) => onUpdate({ draftTitle: e.target.value })}
          placeholder="Mis. CV Frontend Engineer 2026"
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Nama Lengkap"
            value={doc.fullName}
            onChange={(e) => onUpdate({ fullName: e.target.value })}
            placeholder="Raka Pratama"
          />
          <Input
            label="Headline / Target Posisi"
            value={doc.headline}
            onChange={(e) => onUpdate({ headline: e.target.value })}
            placeholder="Frontend Engineer"
          />
        </div>

        {doc.templateId === "modern-ats" ? (
          <PhotoUploadField
            photoDataUrl={doc.photoDataUrl}
            onChange={(photoDataUrl) => onUpdate({ photoDataUrl })}
          />
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Email"
            type="email"
            value={doc.contact.email}
            onChange={(e) => updateContact("email", e.target.value)}
            placeholder="nama@email.com"
          />
          <Input
            label="Nomor Telepon / WhatsApp"
            value={doc.contact.phone}
            onChange={(e) => updateContact("phone", e.target.value)}
            placeholder="+62 812 3456 7890"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            label="Domisili"
            value={doc.contact.location}
            onChange={(e) => updateContact("location", e.target.value)}
            placeholder="Jakarta Selatan"
          />
          <Input
            label="LinkedIn (Opsional)"
            type="url"
            value={doc.contact.linkedin ?? ""}
            onChange={(e) => updateContact("linkedin", e.target.value)}
            placeholder="https://linkedin.com/in/..."
          />
          <Input
            label="Portofolio / GitHub"
            type="url"
            value={doc.contact.portfolio ?? ""}
            onChange={(e) => updateContact("portfolio", e.target.value)}
            placeholder="https://..."
          />
        </div>

        <Textarea
          label="Ringkasan Profil"
          rows={3}
          value={doc.summary}
          onChange={(e) => onUpdate({ summary: e.target.value })}
          helperText="Tulis 2–3 kalimat merangkum pengalaman inti, keahlian utama, dan dampak terukur Anda."
        />
      </div>
    </DossierCard>
  );
}
