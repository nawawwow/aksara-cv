"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { ArrowDown, ArrowUp, Plus, Sparkles, Trash2, X } from "lucide-react";
import {
  getOrderedSectionKeys,
  getSectionLabels,
  isSectionVisible,
  type CvDocument,
  type CvEducation,
  type CvExperience,
  type CvLocale,
  type CvOrganization,
  type CvProject,
  type CvSectionKey,
} from "@/lib/cv-schema";
import { InlineAutoWidthInput, InlineTextarea } from "./inline-fields";
import type { AiRewriteTarget } from "./types";
import {
  A4_PAGE_HEIGHT_PX,
  A4_PAGE_MARGIN_Y_PX,
  A4_PAGE_STRIDE_PX,
  useA4Pagination,
  type A4PageBudget,
} from "./use-a4-pagination";

interface HarvardPlaceholders {
  fullName: string;
  headline: string;
  location: string;
  phone: string;
  email: string;
  linkedin: string;
  portfolio: string;
  summary: string;
  company: string;
  role: string;
  period: string;
  expBullet: string;
  projectName: string;
  projectContext: string;
  projectRole: string;
  projectBullet: string;
  institution: string;
  degree: string;
  fieldOfStudy: string;
  gpa: string;
  eduHighlight: string;
  organization: string;
  orgRole: string;
  orgBullet: string;
  skills: string;
  certification: string;
  addEntry: string;
  addBullet: string;
}

const PLACEHOLDERS: Record<CvLocale, HarvardPlaceholders> = {
  id: {
    fullName: "NAMA LENGKAP ANDA",
    headline:
      "Jabatan Target · Keahlian Utama (mis. Software Engineer · React, TypeScript & Node.js)",
    location: "Jakarta, Indonesia",
    phone: "+62 812-3456-7890",
    email: "email@domain.com",
    linkedin: "LinkedIn",
    portfolio: "Portofolio",
    summary:
      "Tulis 2–3 kalimat ringkasan profil Anda: peran inti, pengalaman utama, keahlian kunci, dan dampak nyata yang Anda berikan.",
    company: "Nama Perusahaan / Instansi",
    role: "Posisi / Jabatan",
    period: "Jan 2024 – Sekarang",
    expBullet:
      "Awali kata kerja aktif + hasil terukur (mis. Meningkatkan performa halaman checkout sebesar 35% dengan optimasi React).",
    projectName: "Nama Proyek Unggulan",
    projectContext: "Proyek Pribadi / Capstone",
    projectRole: "Peran (mis. Full-Stack Engineer)",
    projectBullet:
      "Jelaskan masalah yang diselesaikan, hasil/dampak utama, dan teknologi inti yang dipakai.",
    institution: "Nama Universitas / Institusi",
    degree: "S1",
    fieldOfStudy: "Teknik Informatika",
    gpa: "IPK 3.75/4.00",
    eduHighlight: "Prestasi akademik, beasiswa, atau mata kuliah relevan (opsional)",
    organization: "Nama Organisasi / Komunitas",
    orgRole: "Jabatan (mis. Ketua Umum)",
    orgBullet:
      "Ceritakan skala kepemimpinan dan dampak terukur (mis. Memimpin 30 anggota menyelenggarakan 12 program kerja).",
    skills:
      "Ketik daftar keahlian dipisah koma (mis. TypeScript, React, Next.js, Node.js, PostgreSQL, Tailwind CSS, Git)",
    certification: "Nama Sertifikasi — Lembaga Penerbit (Tahun)",
    addEntry: "Tambah",
    addBullet: "Poin",
  },
  en: {
    fullName: "YOUR FULL NAME",
    headline: "Target Role · Core Stack (e.g. Software Engineer · React, TypeScript & Node.js)",
    location: "Jakarta, Indonesia",
    phone: "+62 812-3456-7890",
    email: "you@domain.com",
    linkedin: "LinkedIn",
    portfolio: "Portfolio",
    summary:
      "Write 2–3 concise sentences highlighting your role, years of experience, core technical strengths, and measurable impact.",
    company: "Company Name",
    role: "Job Title",
    period: "Jan 2024 – Present",
    expBullet:
      "Start with a strong action verb + measurable outcome (e.g. Reduced checkout load time by 35% through React code-splitting).",
    projectName: "Flagship Project Name",
    projectContext: "Personal Project / Capstone",
    projectRole: "Role (e.g. Solo Full-Stack Engineer)",
    projectBullet: "Highlight the problem solved, concrete outcome, and core technologies used.",
    institution: "University / Institution Name",
    degree: "B.Sc.",
    fieldOfStudy: "Computer Science",
    gpa: "GPA 3.75/4.00",
    eduHighlight: "Academic honors, scholarships, or relevant coursework (optional)",
    organization: "Organization / Student Body",
    orgRole: "Leadership Role (e.g. President)",
    orgBullet:
      "Describe leadership scope and measurable impact (e.g. Led 30 officers across 6 divisions delivering 12 programs).",
    skills:
      "Type comma-separated skills (e.g. TypeScript, React, Next.js, Node.js, PostgreSQL, Tailwind CSS, Git)",
    certification: "Certification Title — Issuing Organization (Year)",
    addEntry: "Add",
    addBullet: "Bullet",
  },
};

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function moveItem<T>(list: T[], fromIndex: number, toIndex: number): T[] {
  if (toIndex < 0 || toIndex >= list.length) return list;
  const copy = [...list];
  const [moved] = copy.splice(fromIndex, 1);
  if (moved !== undefined) {
    copy.splice(toIndex, 0, moved);
  }
  return copy;
}

function getControlInverseScale(effectiveZoom: number): number {
  if (!Number.isFinite(effectiveZoom) || effectiveZoom >= 0.75 || effectiveZoom <= 0) {
    return 1;
  }
  return Math.min(2.6, Math.ceil((1 / effectiveZoom) * 100) / 100);
}

function HarvardSectionHeader({
  title,
  onAdd,
  addLabel,
}: {
  title: string;
  onAdd?: () => void;
  addLabel?: string;
}) {
  return (
    <div
      data-cv-block="true"
      data-keep-with-next="true"
      className="group/sec relative mb-1.5 border-b border-black pb-0.5"
    >
      <h2 className="text-[12px] leading-[1.35] font-bold tracking-[0.09em] text-black uppercase">
        {title}
      </h2>
      {onAdd ? (
        <button
          type="button"
          onClick={onAdd}
          className="no-print absolute right-0 bottom-0.5 inline-flex h-6 items-center gap-1 rounded-sm bg-surface/95 px-2 font-sans text-[11px] font-semibold text-tertiary opacity-80 transition-opacity hover:bg-tertiary/10 hover:opacity-100 focus-visible:opacity-100"
        >
          <Plus className="h-3 w-3" aria-hidden="true" />
          <span>{addLabel ?? "Tambah"}</span>
        </button>
      ) : null}
    </div>
  );
}

/**
 * Zero-height floating entry action bar anchored above the top-right edge of each list entry.
 * Consumes 0px in normal document flow so the live A4 layout matches the exported PDF 1:1.
 * Applies inverse-scale compensation when the canvas is zoomed out (< 75%) so touch targets
 * remain >= 24px visually on mobile viewports.
 */
function EntryControls({
  index,
  total,
  label,
  addBulletLabel,
  controlScale = 1,
  onAddBullet,
  onMoveUp,
  onMoveDown,
  onDelete,
}: {
  index: number;
  total: number;
  label: string;
  addBulletLabel: string;
  controlScale?: number;
  onAddBullet: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDelete: () => void;
}) {
  return (
    <div
      style={
        controlScale > 1
          ? { transform: `scale(${controlScale})`, transformOrigin: "bottom right" }
          : undefined
      }
      className="no-print pointer-events-none absolute -top-7 right-0 z-20 flex items-center gap-0.5 pb-1 font-sans opacity-0 transition-opacity group-focus-within/entry:pointer-events-auto group-focus-within/entry:opacity-100 group-hover/entry:pointer-events-auto group-hover/entry:opacity-100"
    >
      <div className="flex items-center gap-0.5 rounded-sm border border-outline bg-surface p-0.5 shadow-sm">
        <button
          type="button"
          onClick={onAddBullet}
          aria-label={`Tambah poin pada ${label}`}
          className="inline-flex h-6 items-center gap-0.5 rounded-sm px-2 text-[11px] font-semibold text-tertiary hover:bg-tertiary/10"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{addBulletLabel}</span>
        </button>
        <span className="h-4 w-px bg-outline" aria-hidden="true" />
        <button
          type="button"
          disabled={index === 0}
          onClick={onMoveUp}
          aria-label={`Naikkan ${label}`}
          className="inline-flex h-6 w-6 items-center justify-center rounded-sm text-secondary hover:bg-neutral hover:text-primary disabled:opacity-35"
        >
          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          disabled={index === total - 1}
          onClick={onMoveDown}
          aria-label={`Turunkan ${label}`}
          className="inline-flex h-6 w-6 items-center justify-center rounded-sm text-secondary hover:bg-neutral hover:text-primary disabled:opacity-35"
        >
          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onDelete}
          aria-label={`Hapus ${label}`}
          className="inline-flex h-6 items-center gap-0.5 rounded-sm px-2 text-[11px] font-medium text-error hover:bg-error/10"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Hapus</span>
        </button>
      </div>
    </div>
  );
}

/**
 * Print-parity bullet editor: zero in-flow buttons below the list.
 * Supports Enter to add a new bullet, Backspace on empty bullet to delete,
 * and floating overlay AI / delete buttons (>= 24px) on hover or focus.
 */
function BulletListEditor({
  bullets,
  placeholder,
  ariaPrefix,
  aiEnabled,
  allowEmpty = false,
  controlScale = 1,
  onChange,
  onRequestAi,
}: {
  bullets: string[];
  placeholder: string;
  ariaPrefix: string;
  aiEnabled?: boolean;
  allowEmpty?: boolean;
  controlScale?: number;
  onChange: (next: string[]) => void;
  onRequestAi?: (bulletIndex: number, rawText: string) => void;
}) {
  const inputRefs = useRef<Array<HTMLTextAreaElement | null>>([]);
  const canDeleteBullet = allowEmpty ? bullets.length > 0 : bullets.length > 1;

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>, bIdx: number) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      const next = [...bullets];
      next.splice(bIdx + 1, 0, "");
      onChange(next);
      window.requestAnimationFrame(() => {
        inputRefs.current[bIdx + 1]?.focus();
      });
      return;
    }

    if (event.key === "Backspace" && bullets[bIdx] === "" && canDeleteBullet) {
      event.preventDefault();
      const next = bullets.filter((_, idx) => idx !== bIdx);
      onChange(next);
      if (next.length > 0) {
        const focusIdx = Math.max(0, bIdx - 1);
        window.requestAnimationFrame(() => {
          inputRefs.current[focusIdx]?.focus();
        });
      }
    }
  };

  return (
    <ul className="mt-1 ml-4 list-disc space-y-0.5 text-[11.5px] leading-[1.45] text-black">
      {bullets.map((bullet, bIdx) => (
        <li key={`bullet-${bIdx}`} data-cv-block="true" className="group/bullet">
          <div className="relative">
            <InlineTextarea
              textareaRef={(el) => {
                inputRefs.current[bIdx] = el;
              }}
              label={`${ariaPrefix} poin ${bIdx + 1}`}
              value={bullet}
              placeholder={placeholder}
              onKeyDown={(e) => handleKeyDown(e, bIdx)}
              onChange={(val) => onChange(bullets.map((item, idx) => (idx === bIdx ? val : item)))}
              className="text-[11.5px] leading-[1.45] text-black"
            />
            <div
              style={
                controlScale > 1
                  ? { transform: `scale(${controlScale})`, transformOrigin: "top right" }
                  : undefined
              }
              className="no-print pointer-events-none absolute top-0 right-0 z-20 flex items-center gap-0.5 rounded-sm bg-surface/95 pl-1 font-sans opacity-0 shadow-xs transition-opacity group-focus-within/bullet:pointer-events-auto group-focus-within/bullet:opacity-100 group-hover/bullet:pointer-events-auto group-hover/bullet:opacity-100"
            >
              {aiEnabled && onRequestAi && bullet.trim().length >= 6 ? (
                <button
                  type="button"
                  onClick={() => onRequestAi(bIdx, bullet)}
                  aria-label={`Bantu AI perbaiki ${ariaPrefix} poin ${bIdx + 1}`}
                  title="Sempurnakan kalimat dengan AI"
                  className="inline-flex h-6 items-center gap-1 rounded-sm border border-tertiary/40 bg-tertiary/10 px-2 text-[10.5px] font-semibold text-tertiary hover:bg-tertiary/20"
                >
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  <span>AI</span>
                </button>
              ) : null}
              {canDeleteBullet ? (
                <button
                  type="button"
                  onClick={() => onChange(bullets.filter((_, idx) => idx !== bIdx))}
                  aria-label={`Hapus ${ariaPrefix} poin ${bIdx + 1}`}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-sm text-secondary hover:bg-error/10 hover:text-error"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

function ContactInlineInput({
  value,
  onChange,
  placeholder,
  label,
  stripProtocol = false,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  label: string;
  stripProtocol?: boolean;
}) {
  const displayValue = stripProtocol
    ? value.trim().replace(/^https?:\/\/(www\.)?/i, "")
    : undefined;

  return (
    <InlineAutoWidthInput
      label={label}
      value={value}
      displayValue={displayValue}
      onChange={onChange}
      placeholder={placeholder}
      inputClassName="text-center text-[11px] leading-snug text-black"
    />
  );
}

export interface HarvardInlineSheetProps {
  doc: CvDocument;
  aiEnabled: boolean;
  effectiveZoom?: number;
  fullNameFieldRef?: (el: HTMLTextAreaElement | null) => void;
  onUpdate: (patch: Partial<CvDocument>) => void;
  onRequestAiRewrite: (target: AiRewriteTarget) => void;
  onPageCountChange?: (pageCount: number) => void;
  onPageBudgetChange?: (budget: A4PageBudget) => void;
}

/**
 * Direct Google Docs-style inline WYSIWYG multi-page A4 Pure Harvard CV canvas.
 * Floating controls consume 0px in normal flow so live pages match the exported PDF 1:1.
 */
export function HarvardInlineSheet({
  doc,
  aiEnabled,
  effectiveZoom = 1,
  fullNameFieldRef,
  onUpdate,
  onRequestAiRewrite,
  onPageCountChange,
  onPageBudgetChange,
}: HarvardInlineSheetProps) {
  const labels = getSectionLabels(doc.cvLocale);
  const ph = PLACEHOLDERS[doc.cvLocale];
  const controlScale = getControlInverseScale(effectiveZoom);
  const flowRef = useRef<HTMLDivElement>(null);
  const certRefs = useRef<Array<HTMLTextAreaElement | null>>([]);

  // Controlled comma-separated skills text so trailing commas/spaces remain natural while typing
  const serializedSkills = doc.skills.join(", ");
  const currentSourceKey = `${doc.id}::${serializedSkills}`;
  const [skillsDraft, setSkillsDraft] = useState<{
    sourceKey: string;
    text: string;
  }>(() => ({
    sourceKey: currentSourceKey,
    text: serializedSkills,
  }));

  const normalizedDraft = skillsDraft.text
    .split(/[,•\n]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .join(", ");
  const skillsText =
    skillsDraft.sourceKey === currentSourceKey ||
    (skillsDraft.sourceKey.startsWith(`${doc.id}::`) && normalizedDraft === serializedSkills)
      ? skillsDraft.text
      : serializedSkills;

  const handleSkillsChange = (raw: string) => {
    const parsed = raw
      .split(/[,•\n]+/)
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 40);
    setSkillsDraft({
      sourceKey: `${doc.id}::${parsed.join(", ")}`,
      text: raw,
    });
    onUpdate({ skills: parsed });
  };

  const orderedSections = getOrderedSectionKeys(doc);

  const paginationDepsKey = [
    doc.id,
    doc.updatedAt,
    doc.cvLocale,
    (doc.hiddenSections ?? []).join(","),
    orderedSections.join(","),
    skillsText.length,
  ].join("|");

  const { pageCount, containerMinHeight } = useA4Pagination(
    flowRef,
    paginationDepsKey,
    onPageCountChange,
    onPageBudgetChange
  );

  const updateContact = (patch: Partial<CvDocument["contact"]>) => {
    onUpdate({ contact: { ...doc.contact, ...patch } });
  };

  const updateExperiences = (experiences: CvExperience[]) => onUpdate({ experiences });
  const updateProjects = (projects: CvProject[]) => onUpdate({ projects });
  const updateEducations = (educations: CvEducation[]) => onUpdate({ educations });
  const updateOrganizations = (organizations: CvOrganization[]) => onUpdate({ organizations });

  const certificationsList = doc.certifications.length > 0 ? doc.certifications : [""];

  const handleCertKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>, idx: number) => {
    if (event.key === "Enter") {
      event.preventDefault();
      const next = [...certificationsList];
      next.splice(idx + 1, 0, "");
      onUpdate({ certifications: next });
      window.requestAnimationFrame(() => {
        certRefs.current[idx + 1]?.focus();
      });
    } else if (
      event.key === "Backspace" &&
      certificationsList[idx] === "" &&
      certificationsList.length > 1
    ) {
      event.preventDefault();
      const next = certificationsList.filter((_, i) => i !== idx);
      onUpdate({ certifications: next });
      window.requestAnimationFrame(() => {
        certRefs.current[Math.max(0, idx - 1)]?.focus();
      });
    }
  };

  return (
    <div
      id="aksara-a4-editor-sheet"
      data-page-count={pageCount}
      aria-label="Lembaran Editor CV Harvard A4"
      style={{ minHeight: `${containerMinHeight}px` }}
      className="no-print relative w-[794px] rounded-none font-harvard text-black"
    >
      {/* Google Docs-style Stacked Physical A4 Paper Sheets Backdrop */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
        {Array.from({ length: pageCount }).map((_, pageIdx) => (
          <div
            key={`a4-page-${pageIdx}`}
            data-a4-page={pageIdx + 1}
            style={{
              top: `${pageIdx * A4_PAGE_STRIDE_PX}px`,
              height: `${A4_PAGE_HEIGHT_PX}px`,
            }}
            className="absolute right-0 left-0 rounded-none border border-outline bg-surface shadow-[var(--shadow-a4)]"
          >
            {pageCount > 1 ? (
              <span className="absolute right-3 bottom-2 font-sans text-[10px] font-medium text-secondary/70 select-none">
                Halaman {pageIdx + 1} / {pageCount}
              </span>
            ) : null}
          </div>
        ))}
      </div>

      {/* Live Inline Document Flow Overlaid on the Physical A4 Sheets */}
      <div
        ref={flowRef}
        style={{
          paddingTop: `${A4_PAGE_MARGIN_Y_PX}px`,
          paddingBottom: `${A4_PAGE_MARGIN_Y_PX}px`,
        }}
        className="relative z-10 flex flex-col px-[57px]"
      >
        {/* Classic Centered Pure Harvard Header */}
        <header data-cv-block="true" className="mb-4 border-b border-black pb-2.5 text-center">
          <InlineTextarea
            textareaRef={fullNameFieldRef}
            singleLineWrap
            label="Nama Lengkap"
            value={doc.fullName}
            onChange={(fullName) => onUpdate({ fullName })}
            placeholder={ph.fullName}
            className="w-full text-center text-[25px] leading-[1.2] font-bold tracking-[0.06em] text-black uppercase"
          />

          <InlineTextarea
            singleLineWrap
            label="Headline atau Jabatan Target"
            value={doc.headline}
            onChange={(headline) => onUpdate({ headline })}
            placeholder={ph.headline}
            className="mt-0.5 w-full text-center text-[12.5px] leading-snug text-black italic"
          />

          <div className="mt-1 flex flex-wrap items-baseline justify-center gap-x-1.5 gap-y-0.5 text-[11px] leading-snug text-black">
            <ContactInlineInput
              label="Lokasi"
              value={doc.contact.location}
              onChange={(location) => updateContact({ location })}
              placeholder={ph.location}
            />
            <span aria-hidden="true">·</span>
            <ContactInlineInput
              label="Nomor Telepon"
              value={doc.contact.phone}
              onChange={(phone) => updateContact({ phone })}
              placeholder={ph.phone}
            />
            <span aria-hidden="true">·</span>
            <ContactInlineInput
              label="Email"
              value={doc.contact.email}
              onChange={(email) => updateContact({ email })}
              placeholder={ph.email}
            />
            <span aria-hidden="true">·</span>
            <ContactInlineInput
              label="Tautan LinkedIn"
              value={doc.contact.linkedin ?? ""}
              onChange={(linkedin) => updateContact({ linkedin })}
              placeholder={ph.linkedin}
              stripProtocol
            />
            <span aria-hidden="true">·</span>
            <ContactInlineInput
              label="Tautan Portofolio"
              value={doc.contact.portfolio ?? ""}
              onChange={(portfolio) => updateContact({ portfolio })}
              placeholder={ph.portfolio}
              stripProtocol
            />
          </div>
        </header>

        <div className="flex flex-col gap-3.5 text-[11.5px] leading-[1.45] text-black">
          {orderedSections.map((sectionKey: CvSectionKey) => {
            if (!isSectionVisible(doc, sectionKey)) return null;

            switch (sectionKey) {
              case "summary":
                return (
                  <section
                    key="summary"
                    data-section-key="summary"
                    aria-label={labels.summary}
                    className="flex flex-col"
                  >
                    <HarvardSectionHeader title={labels.summary} />
                    <div data-cv-block="true">
                      <InlineTextarea
                        label={labels.summary}
                        value={doc.summary}
                        onChange={(summary) => onUpdate({ summary })}
                        placeholder={ph.summary}
                        rows={1}
                        className="text-[11.5px] leading-[1.45] text-black"
                      />
                    </div>
                  </section>
                );

              case "experiences":
                return (
                  <section
                    key="experiences"
                    data-section-key="experiences"
                    aria-label={labels.experiences}
                    className="flex flex-col"
                  >
                    <HarvardSectionHeader
                      title={labels.experiences}
                      addLabel={ph.addEntry}
                      onAdd={() =>
                        updateExperiences([
                          ...doc.experiences,
                          {
                            id: makeId("exp"),
                            company: "",
                            location: "",
                            role: "",
                            period: "",
                            highlights: [""],
                          },
                        ])
                      }
                    />

                    <div className="flex flex-col gap-3">
                      {doc.experiences.map((exp, idx) => (
                        <article
                          key={exp.id}
                          className="group/entry relative flex flex-col rounded-sm transition-shadow hover:ring-1 hover:ring-outline/80 hover:ring-offset-2"
                        >
                          <div data-cv-block="true" data-keep-with-next="true" className="relative">
                            <EntryControls
                              index={idx}
                              total={doc.experiences.length}
                              label={`pengalaman ${idx + 1}`}
                              addBulletLabel={ph.addBullet}
                              controlScale={controlScale}
                              onAddBullet={() =>
                                updateExperiences(
                                  doc.experiences.map((item) =>
                                    item.id === exp.id
                                      ? { ...item, highlights: [...item.highlights, ""] }
                                      : item
                                  )
                                )
                              }
                              onMoveUp={() =>
                                updateExperiences(moveItem(doc.experiences, idx, idx - 1))
                              }
                              onMoveDown={() =>
                                updateExperiences(moveItem(doc.experiences, idx, idx + 1))
                              }
                              onDelete={() =>
                                updateExperiences(
                                  doc.experiences.filter((item) => item.id !== exp.id)
                                )
                              }
                            />

                            <div className="grid grid-cols-[1fr_auto] items-baseline gap-x-2">
                              <InlineTextarea
                                singleLineWrap
                                label={`Perusahaan pengalaman ${idx + 1}`}
                                value={exp.company}
                                placeholder={ph.company}
                                onChange={(company) =>
                                  updateExperiences(
                                    doc.experiences.map((item) =>
                                      item.id === exp.id ? { ...item, company } : item
                                    )
                                  )
                                }
                                className="w-full text-[12px] leading-snug font-bold text-black"
                              />
                              <InlineAutoWidthInput
                                label={`Lokasi pengalaman ${idx + 1}`}
                                value={exp.location ?? ""}
                                placeholder={ph.location}
                                onChange={(location) =>
                                  updateExperiences(
                                    doc.experiences.map((item) =>
                                      item.id === exp.id ? { ...item, location } : item
                                    )
                                  )
                                }
                                containerClassName="shrink-0"
                                inputClassName="text-right text-[11px] leading-snug text-black"
                              />
                            </div>

                            <div className="grid grid-cols-[1fr_auto] items-baseline gap-x-2">
                              <InlineTextarea
                                singleLineWrap
                                label={`Posisi pengalaman ${idx + 1}`}
                                value={exp.role}
                                placeholder={ph.role}
                                onChange={(role) =>
                                  updateExperiences(
                                    doc.experiences.map((item) =>
                                      item.id === exp.id ? { ...item, role } : item
                                    )
                                  )
                                }
                                className="w-full text-[11.5px] leading-snug font-semibold text-black italic"
                              />
                              <InlineAutoWidthInput
                                label={`Periode pengalaman ${idx + 1}`}
                                value={exp.period}
                                placeholder={ph.period}
                                onChange={(period) =>
                                  updateExperiences(
                                    doc.experiences.map((item) =>
                                      item.id === exp.id ? { ...item, period } : item
                                    )
                                  )
                                }
                                containerClassName="shrink-0"
                                inputClassName="text-right text-[11px] leading-snug text-black italic"
                              />
                            </div>
                          </div>

                          <BulletListEditor
                            bullets={exp.highlights}
                            placeholder={ph.expBullet}
                            ariaPrefix={`Pengalaman ${idx + 1}`}
                            aiEnabled={aiEnabled}
                            controlScale={controlScale}
                            onChange={(highlights) =>
                              updateExperiences(
                                doc.experiences.map((item) =>
                                  item.id === exp.id ? { ...item, highlights } : item
                                )
                              )
                            }
                            onRequestAi={(bulletIndex, rawText) =>
                              onRequestAiRewrite({
                                section: "experiences",
                                itemId: exp.id,
                                bulletIndex,
                                role: exp.role || doc.headline || "Kandidat",
                                rawText,
                              })
                            }
                          />
                        </article>
                      ))}
                    </div>
                  </section>
                );

              case "projects":
                return (
                  <section
                    key="projects"
                    data-section-key="projects"
                    aria-label={labels.projects}
                    className="flex flex-col"
                  >
                    <HarvardSectionHeader
                      title={labels.projects}
                      addLabel={ph.addEntry}
                      onAdd={() =>
                        updateProjects([
                          ...(doc.projects ?? []),
                          {
                            id: makeId("proj"),
                            name: "",
                            role: "",
                            context: "",
                            period: "",
                            highlights: [""],
                          },
                        ])
                      }
                    />

                    <div className="flex flex-col gap-3">
                      {(doc.projects ?? []).map((proj, idx) => (
                        <article
                          key={proj.id}
                          className="group/entry relative flex flex-col rounded-sm transition-shadow hover:ring-1 hover:ring-outline/80 hover:ring-offset-2"
                        >
                          <div data-cv-block="true" data-keep-with-next="true" className="relative">
                            <EntryControls
                              index={idx}
                              total={(doc.projects ?? []).length}
                              label={`proyek ${idx + 1}`}
                              addBulletLabel={ph.addBullet}
                              controlScale={controlScale}
                              onAddBullet={() =>
                                updateProjects(
                                  (doc.projects ?? []).map((item) =>
                                    item.id === proj.id
                                      ? { ...item, highlights: [...item.highlights, ""] }
                                      : item
                                  )
                                )
                              }
                              onMoveUp={() =>
                                updateProjects(moveItem(doc.projects ?? [], idx, idx - 1))
                              }
                              onMoveDown={() =>
                                updateProjects(moveItem(doc.projects ?? [], idx, idx + 1))
                              }
                              onDelete={() =>
                                updateProjects(
                                  (doc.projects ?? []).filter((item) => item.id !== proj.id)
                                )
                              }
                            />

                            <div className="grid grid-cols-[1fr_auto] items-baseline gap-x-2">
                              <InlineTextarea
                                singleLineWrap
                                label={`Nama proyek ${idx + 1}`}
                                value={proj.name}
                                placeholder={ph.projectName}
                                onChange={(name) =>
                                  updateProjects(
                                    (doc.projects ?? []).map((item) =>
                                      item.id === proj.id ? { ...item, name } : item
                                    )
                                  )
                                }
                                className="w-full text-[12px] leading-snug font-bold text-black"
                              />
                              <InlineAutoWidthInput
                                label={`Konteks proyek ${idx + 1}`}
                                value={proj.context ?? ""}
                                placeholder={ph.projectContext}
                                onChange={(context) =>
                                  updateProjects(
                                    (doc.projects ?? []).map((item) =>
                                      item.id === proj.id ? { ...item, context } : item
                                    )
                                  )
                                }
                                containerClassName="shrink-0"
                                inputClassName="text-right text-[11px] leading-snug text-black"
                              />
                            </div>

                            <div className="grid grid-cols-[1fr_auto] items-baseline gap-x-2">
                              <InlineTextarea
                                singleLineWrap
                                label={`Peran proyek ${idx + 1}`}
                                value={proj.role}
                                placeholder={ph.projectRole}
                                onChange={(role) =>
                                  updateProjects(
                                    (doc.projects ?? []).map((item) =>
                                      item.id === proj.id ? { ...item, role } : item
                                    )
                                  )
                                }
                                className="w-full text-[11.5px] leading-snug font-semibold text-black italic"
                              />
                              <InlineAutoWidthInput
                                label={`Periode proyek ${idx + 1}`}
                                value={proj.period}
                                placeholder={ph.period}
                                onChange={(period) =>
                                  updateProjects(
                                    (doc.projects ?? []).map((item) =>
                                      item.id === proj.id ? { ...item, period } : item
                                    )
                                  )
                                }
                                containerClassName="shrink-0"
                                inputClassName="text-right text-[11px] leading-snug text-black italic"
                              />
                            </div>
                          </div>

                          <BulletListEditor
                            bullets={proj.highlights}
                            placeholder={ph.projectBullet}
                            ariaPrefix={`Proyek ${idx + 1}`}
                            aiEnabled={aiEnabled}
                            controlScale={controlScale}
                            onChange={(highlights) =>
                              updateProjects(
                                (doc.projects ?? []).map((item) =>
                                  item.id === proj.id ? { ...item, highlights } : item
                                )
                              )
                            }
                            onRequestAi={(bulletIndex, rawText) =>
                              onRequestAiRewrite({
                                section: "projects",
                                itemId: proj.id,
                                bulletIndex,
                                role: proj.role || proj.name || "Project Engineer",
                                rawText,
                              })
                            }
                          />
                        </article>
                      ))}
                    </div>
                  </section>
                );

              case "educations":
                return (
                  <section
                    key="educations"
                    data-section-key="educations"
                    aria-label={labels.educations}
                    className="flex flex-col"
                  >
                    <HarvardSectionHeader
                      title={labels.educations}
                      addLabel={ph.addEntry}
                      onAdd={() =>
                        updateEducations([
                          ...doc.educations,
                          {
                            id: makeId("edu"),
                            institution: "",
                            degree: "",
                            fieldOfStudy: "",
                            location: "",
                            period: "",
                            gpa: "",
                            highlights: [""],
                          },
                        ])
                      }
                    />

                    <div className="flex flex-col gap-2.5">
                      {doc.educations.map((edu, idx) => {
                        const rawGpa = (edu.gpa ?? "").trim();
                        const cleanedGpaDisplay = rawGpa.replace(/^(IPK|GPA)[:\s]*/i, "").trim();
                        const hasEduBullets = Boolean(edu.highlights && edu.highlights.length > 0);

                        return (
                          <article
                            key={edu.id}
                            className="group/entry relative flex flex-col rounded-sm transition-shadow hover:ring-1 hover:ring-outline/80 hover:ring-offset-2"
                          >
                            <div
                              data-cv-block="true"
                              data-keep-with-next={hasEduBullets ? "true" : undefined}
                              className="relative"
                            >
                              <EntryControls
                                index={idx}
                                total={doc.educations.length}
                                label={`pendidikan ${idx + 1}`}
                                addBulletLabel={ph.addBullet}
                                controlScale={controlScale}
                                onAddBullet={() =>
                                  updateEducations(
                                    doc.educations.map((item) =>
                                      item.id === edu.id
                                        ? {
                                            ...item,
                                            highlights: [...(item.highlights ?? []), ""],
                                          }
                                        : item
                                    )
                                  )
                                }
                                onMoveUp={() =>
                                  updateEducations(moveItem(doc.educations, idx, idx - 1))
                                }
                                onMoveDown={() =>
                                  updateEducations(moveItem(doc.educations, idx, idx + 1))
                                }
                                onDelete={() =>
                                  updateEducations(
                                    doc.educations.filter((item) => item.id !== edu.id)
                                  )
                                }
                              />

                              <div className="grid grid-cols-[1fr_auto] items-baseline gap-x-2">
                                <InlineTextarea
                                  singleLineWrap
                                  label={`Institusi pendidikan ${idx + 1}`}
                                  value={edu.institution}
                                  placeholder={ph.institution}
                                  onChange={(institution) =>
                                    updateEducations(
                                      doc.educations.map((item) =>
                                        item.id === edu.id ? { ...item, institution } : item
                                      )
                                    )
                                  }
                                  className="w-full text-[12px] leading-snug font-bold text-black"
                                />
                                <InlineAutoWidthInput
                                  label={`Lokasi pendidikan ${idx + 1}`}
                                  value={edu.location ?? ""}
                                  placeholder={ph.location}
                                  onChange={(location) =>
                                    updateEducations(
                                      doc.educations.map((item) =>
                                        item.id === edu.id ? { ...item, location } : item
                                      )
                                    )
                                  }
                                  containerClassName="shrink-0"
                                  inputClassName="text-right text-[11px] leading-snug text-black"
                                />
                              </div>

                              <div className="grid grid-cols-[1fr_auto] items-baseline gap-x-2">
                                <div className="flex flex-wrap items-baseline gap-1">
                                  <InlineAutoWidthInput
                                    label={`Jenjang pendidikan ${idx + 1}`}
                                    value={edu.degree}
                                    placeholder={ph.degree}
                                    onChange={(degree) =>
                                      updateEducations(
                                        doc.educations.map((item) =>
                                          item.id === edu.id ? { ...item, degree } : item
                                        )
                                      )
                                    }
                                    containerClassName="shrink-0"
                                    inputClassName="text-[11.5px] leading-snug font-semibold text-black italic"
                                  />
                                  <InlineTextarea
                                    singleLineWrap
                                    label={`Jurusan pendidikan ${idx + 1}`}
                                    value={edu.fieldOfStudy ?? ""}
                                    placeholder={ph.fieldOfStudy}
                                    onChange={(fieldOfStudy) =>
                                      updateEducations(
                                        doc.educations.map((item) =>
                                          item.id === edu.id ? { ...item, fieldOfStudy } : item
                                        )
                                      )
                                    }
                                    className="min-w-[120px] flex-1 text-[11.5px] leading-snug font-semibold text-black italic"
                                  />
                                </div>

                                <div className="flex shrink-0 items-baseline justify-end gap-1 text-[11px] leading-snug text-black italic">
                                  {rawGpa ? (
                                    <span aria-hidden="true" className="select-none">
                                      {labels.gpaLabel}:
                                    </span>
                                  ) : null}
                                  <InlineAutoWidthInput
                                    label={`IPK pendidikan ${idx + 1}`}
                                    value={edu.gpa ?? ""}
                                    displayValue={cleanedGpaDisplay}
                                    placeholder={ph.gpa}
                                    onChange={(gpa) =>
                                      updateEducations(
                                        doc.educations.map((item) =>
                                          item.id === edu.id ? { ...item, gpa } : item
                                        )
                                      )
                                    }
                                    containerClassName="shrink-0"
                                    inputClassName="text-right text-[11px] leading-snug text-black italic"
                                  />
                                  {rawGpa || !edu.period.trim() ? (
                                    <span
                                      aria-hidden="true"
                                      className={
                                        rawGpa && edu.period.trim()
                                          ? "text-black"
                                          : "text-secondary/50"
                                      }
                                    >
                                      ·
                                    </span>
                                  ) : null}
                                  <InlineAutoWidthInput
                                    label={`Periode pendidikan ${idx + 1}`}
                                    value={edu.period}
                                    placeholder={ph.period}
                                    onChange={(period) =>
                                      updateEducations(
                                        doc.educations.map((item) =>
                                          item.id === edu.id ? { ...item, period } : item
                                        )
                                      )
                                    }
                                    containerClassName="shrink-0"
                                    inputClassName="text-right text-[11px] leading-snug text-black italic"
                                  />
                                </div>
                              </div>
                            </div>

                            {hasEduBullets ? (
                              <BulletListEditor
                                bullets={edu.highlights ?? []}
                                placeholder={ph.eduHighlight}
                                ariaPrefix={`Pendidikan ${idx + 1}`}
                                allowEmpty
                                controlScale={controlScale}
                                onChange={(highlights) =>
                                  updateEducations(
                                    doc.educations.map((item) =>
                                      item.id === edu.id ? { ...item, highlights } : item
                                    )
                                  )
                                }
                              />
                            ) : null}
                          </article>
                        );
                      })}
                    </div>
                  </section>
                );

              case "organizations":
                return (
                  <section
                    key="organizations"
                    data-section-key="organizations"
                    aria-label={labels.organizations}
                    className="flex flex-col"
                  >
                    <HarvardSectionHeader
                      title={labels.organizations}
                      addLabel={ph.addEntry}
                      onAdd={() =>
                        updateOrganizations([
                          ...doc.organizations,
                          {
                            id: makeId("org"),
                            organization: "",
                            location: "",
                            role: "",
                            period: "",
                            highlights: [""],
                          },
                        ])
                      }
                    />

                    <div className="flex flex-col gap-2.5">
                      {doc.organizations.map((org, idx) => (
                        <article
                          key={org.id}
                          className="group/entry relative flex flex-col rounded-sm transition-shadow hover:ring-1 hover:ring-outline/80 hover:ring-offset-2"
                        >
                          <div data-cv-block="true" data-keep-with-next="true" className="relative">
                            <EntryControls
                              index={idx}
                              total={doc.organizations.length}
                              label={`organisasi ${idx + 1}`}
                              addBulletLabel={ph.addBullet}
                              controlScale={controlScale}
                              onAddBullet={() =>
                                updateOrganizations(
                                  doc.organizations.map((item) =>
                                    item.id === org.id
                                      ? { ...item, highlights: [...item.highlights, ""] }
                                      : item
                                  )
                                )
                              }
                              onMoveUp={() =>
                                updateOrganizations(moveItem(doc.organizations, idx, idx - 1))
                              }
                              onMoveDown={() =>
                                updateOrganizations(moveItem(doc.organizations, idx, idx + 1))
                              }
                              onDelete={() =>
                                updateOrganizations(
                                  doc.organizations.filter((item) => item.id !== org.id)
                                )
                              }
                            />

                            <div className="grid grid-cols-[1fr_auto] items-baseline gap-x-2">
                              <InlineTextarea
                                singleLineWrap
                                label={`Nama organisasi ${idx + 1}`}
                                value={org.organization}
                                placeholder={ph.organization}
                                onChange={(organization) =>
                                  updateOrganizations(
                                    doc.organizations.map((item) =>
                                      item.id === org.id ? { ...item, organization } : item
                                    )
                                  )
                                }
                                className="w-full text-[12px] leading-snug font-bold text-black"
                              />
                              <InlineAutoWidthInput
                                label={`Lokasi organisasi ${idx + 1}`}
                                value={org.location ?? ""}
                                placeholder={ph.location}
                                onChange={(location) =>
                                  updateOrganizations(
                                    doc.organizations.map((item) =>
                                      item.id === org.id ? { ...item, location } : item
                                    )
                                  )
                                }
                                containerClassName="shrink-0"
                                inputClassName="text-right text-[11px] leading-snug text-black"
                              />
                            </div>

                            <div className="grid grid-cols-[1fr_auto] items-baseline gap-x-2">
                              <InlineTextarea
                                singleLineWrap
                                label={`Peran organisasi ${idx + 1}`}
                                value={org.role}
                                placeholder={ph.orgRole}
                                onChange={(role) =>
                                  updateOrganizations(
                                    doc.organizations.map((item) =>
                                      item.id === org.id ? { ...item, role } : item
                                    )
                                  )
                                }
                                className="w-full text-[11.5px] leading-snug font-semibold text-black italic"
                              />
                              <InlineAutoWidthInput
                                label={`Periode organisasi ${idx + 1}`}
                                value={org.period}
                                placeholder={ph.period}
                                onChange={(period) =>
                                  updateOrganizations(
                                    doc.organizations.map((item) =>
                                      item.id === org.id ? { ...item, period } : item
                                    )
                                  )
                                }
                                containerClassName="shrink-0"
                                inputClassName="text-right text-[11px] leading-snug text-black italic"
                              />
                            </div>
                          </div>

                          <BulletListEditor
                            bullets={org.highlights}
                            placeholder={ph.orgBullet}
                            ariaPrefix={`Organisasi ${idx + 1}`}
                            aiEnabled={aiEnabled}
                            controlScale={controlScale}
                            onChange={(highlights) =>
                              updateOrganizations(
                                doc.organizations.map((item) =>
                                  item.id === org.id ? { ...item, highlights } : item
                                )
                              )
                            }
                            onRequestAi={(bulletIndex, rawText) =>
                              onRequestAiRewrite({
                                section: "organizations",
                                itemId: org.id,
                                bulletIndex,
                                role: org.role || org.organization || "Pengurus Organisasi",
                                rawText,
                              })
                            }
                          />
                        </article>
                      ))}
                    </div>
                  </section>
                );

              case "skills":
                return (
                  <section
                    key="skills"
                    data-section-key="skills"
                    aria-label={labels.skills}
                    className="flex flex-col"
                  >
                    <HarvardSectionHeader title={labels.skills} />
                    <div data-cv-block="true">
                      <InlineTextarea
                        label={labels.skills}
                        value={skillsText}
                        onChange={handleSkillsChange}
                        placeholder={ph.skills}
                        rows={1}
                        className="text-[11.5px] leading-[1.45] text-black"
                      />
                    </div>
                  </section>
                );

              case "certifications":
                return (
                  <section
                    key="certifications"
                    data-section-key="certifications"
                    aria-label={labels.certifications}
                    className="flex flex-col"
                  >
                    <HarvardSectionHeader
                      title={labels.certifications}
                      addLabel={ph.addEntry}
                      onAdd={() => onUpdate({ certifications: [...certificationsList, ""] })}
                    />
                    <ul className="ml-4 list-disc space-y-0.5 text-[11.5px] leading-[1.45] text-black">
                      {certificationsList.map((cert, idx) => (
                        <li key={`cert-${idx}`} data-cv-block="true" className="group/cert">
                          <div className="relative">
                            <InlineTextarea
                              textareaRef={(el) => {
                                certRefs.current[idx] = el;
                              }}
                              singleLineWrap
                              label={`Sertifikasi ${idx + 1}`}
                              value={cert}
                              placeholder={ph.certification}
                              onKeyDown={(e) => handleCertKeyDown(e, idx)}
                              onChange={(val) => {
                                onUpdate({
                                  certifications: certificationsList.map((item, i) =>
                                    i === idx ? val : item
                                  ),
                                });
                              }}
                              className="w-full text-[11.5px] leading-[1.45] text-black"
                            />
                            {certificationsList.length > 1 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdate({
                                    certifications: certificationsList.filter((_, i) => i !== idx),
                                  })
                                }
                                style={
                                  controlScale > 1
                                    ? {
                                        transform: `scale(${controlScale})`,
                                        transformOrigin: "top right",
                                      }
                                    : undefined
                                }
                                aria-label={`Hapus sertifikasi ${idx + 1}`}
                                className="no-print pointer-events-none absolute top-0 right-0 z-20 inline-flex h-6 w-6 items-center justify-center rounded-sm bg-surface/95 text-secondary opacity-0 shadow-xs transition-opacity group-focus-within/cert:pointer-events-auto group-focus-within/cert:opacity-100 group-hover/cert:pointer-events-auto group-hover/cert:opacity-100 hover:bg-error/10 hover:text-error"
                              >
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            ) : null}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
            }
          })}
        </div>
      </div>
    </div>
  );
}
