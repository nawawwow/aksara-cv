"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AtsTelemetryPanel } from "@/components/ats";
import { CvPreview } from "@/components/preview";
import { Button } from "@/components/ui";
import { extractKeywordsFromJobDescription } from "@/lib/ats-scorer";
import { getSampleCvById } from "@/lib/cv-fixtures";
import type { TemplateId } from "@/lib/cv-schema";
import { useCvStore } from "@/store/cv-store";
import { AiRewriteDrawer } from "./ai-rewrite-drawer";
import { DraftToolbar } from "./draft-toolbar";
import { EducationSkillsSection } from "./education-skills-section";
import { ExperienceSection, type AiRewriteTarget } from "./experience-section";
import { PersonalSection } from "./personal-section";

export interface CvEditorWorkspaceProps {
  initialTemplate?: TemplateId;
  initialSampleId?: string;
}

/**
 * Split-pane CV builder (>=1024px) with mobile Edit/Preview PDF switcher (<1024px).
 */
export function CvEditorWorkspace({ initialTemplate, initialSampleId }: CvEditorWorkspaceProps) {
  const drafts = useCvStore((s) => s.drafts);
  const activeDraftId = useCvStore((s) => s.activeDraftId);
  const jobDescription = useCvStore((s) => s.jobDescription);
  const storageMode = useCvStore((s) => s.storageMode);
  const createDraft = useCvStore((s) => s.createDraft);
  const selectDraft = useCvStore((s) => s.selectDraft);
  const duplicateDraft = useCvStore((s) => s.duplicateDraft);
  const deleteDraft = useCvStore((s) => s.deleteDraft);
  const updateActiveDraft = useCvStore((s) => s.updateActiveDraft);
  const setJobDescription = useCvStore((s) => s.setJobDescription);
  const exportActiveDraftJson = useCvStore((s) => s.exportActiveDraftJson);
  const importDraftFromJson = useCvStore((s) => s.importDraftFromJson);

  const activeDraft = useMemo(
    () => drafts.find((d) => d.id === activeDraftId) ?? drafts[0]!,
    [drafts, activeDraftId]
  );

  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit");
  const [aiTarget, setAiTarget] = useState<AiRewriteTarget | null>(null);
  const appliedQueryRef = useRef(false);

  const aiEnabled = process.env.NEXT_PUBLIC_ENABLE_AI !== "false";

  useEffect(() => {
    if (appliedQueryRef.current) return;
    if (!initialTemplate && !initialSampleId) return;
    appliedQueryRef.current = true;

    if (initialSampleId && getSampleCvById(initialSampleId)) {
      createDraft(initialTemplate ?? "harvard", initialSampleId);
      return;
    }
    if (initialTemplate) {
      updateActiveDraft({ templateId: initialTemplate });
    }
  }, [initialTemplate, initialSampleId, createDraft, updateActiveDraft]);

  const targetKeywords = useMemo(
    () => extractKeywordsFromJobDescription(jobDescription),
    [jobDescription]
  );

  const handleApplyAiSuggestion = (target: AiRewriteTarget, suggestion: string) => {
    updateActiveDraft((draft) => ({
      ...draft,
      experiences: draft.experiences.map((exp) => {
        if (exp.id !== target.experienceId) return exp;
        return {
          ...exp,
          highlights: exp.highlights.map((item, idx) =>
            idx === target.bulletIndex ? suggestion : item
          ),
        };
      }),
    }));
    setAiTarget(null);
  };

  return (
    <div className="space-y-6 pb-24 lg:pb-10">
      <DraftToolbar
        drafts={drafts}
        activeDraft={activeDraft}
        storageMode={storageMode}
        onSelectDraft={selectDraft}
        onCreateDraft={createDraft}
        onDuplicateDraft={duplicateDraft}
        onDeleteDraft={deleteDraft}
        onUpdateActive={(patch) => updateActiveDraft(patch)}
        onExportJson={exportActiveDraftJson}
        onImportJson={importDraftFromJson}
      />

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div
          className={`no-print space-y-6 lg:col-span-5 ${
            mobileView === "edit" ? "block" : "hidden lg:block"
          }`}
        >
          <AtsTelemetryPanel
            cvInput={activeDraft}
            jobDescription={jobDescription}
            onJobDescriptionChange={setJobDescription}
          />
          <PersonalSection doc={activeDraft} onUpdate={(patch) => updateActiveDraft(patch)} />
          <ExperienceSection
            experiences={activeDraft.experiences}
            aiEnabled={aiEnabled}
            onChange={(experiences) => updateActiveDraft({ experiences })}
            onRequestAiRewrite={setAiTarget}
          />
          <EducationSkillsSection
            doc={activeDraft}
            onUpdate={(patch) => updateActiveDraft(patch)}
          />
        </div>

        <div
          className={`rounded-md border border-outline bg-surface-subtle p-3 sm:p-6 lg:sticky lg:top-6 lg:col-span-7 print:border-none print:bg-surface print:p-0 ${
            mobileView === "preview" ? "block" : "hidden lg:block"
          }`}
        >
          <CvPreview doc={activeDraft} />
        </div>
      </div>

      {/* Persistent Mobile Edit / Preview PDF Switcher (<1024px) */}
      <div
        className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-outline bg-surface p-3 lg:hidden"
        role="region"
        aria-label="Pengalih tampilan mobile"
      >
        <div className="mx-auto grid max-w-md grid-cols-2 gap-3">
          <Button
            variant={mobileView === "edit" ? "primary" : "secondary"}
            aria-pressed={mobileView === "edit"}
            onClick={() => setMobileView("edit")}
          >
            Edit
          </Button>
          <Button
            variant={mobileView === "preview" ? "primary" : "secondary"}
            aria-pressed={mobileView === "preview"}
            onClick={() => setMobileView("preview")}
          >
            Preview PDF
          </Button>
        </div>
      </div>

      <AiRewriteDrawer
        target={aiTarget}
        targetKeywords={targetKeywords}
        onApplySuggestion={handleApplyAiSuggestion}
        onClose={() => setAiTarget(null)}
      />
    </div>
  );
}
