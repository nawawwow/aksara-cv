"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CvPreview } from "@/components/preview";
import { evaluateAtsScore, extractKeywordsFromJobDescription } from "@/lib/ats-scorer";
import { getSampleCvById } from "@/lib/cv-fixtures";
import { useCvStore } from "@/store/cv-store";
import { AiRewriteDrawer } from "./ai-rewrite-drawer";
import { AtsDrawer } from "./ats-drawer";
import { DocsHeaderBar } from "./docs-header-bar";
import { ErrorToast, type ErrorToastItem } from "./error-toast";
import { HarvardInlineSheet } from "./harvard-inline-sheet";
import { SamplePreviewModal } from "./sample-preview-modal";
import type { AiRewriteTarget } from "./types";

export interface CvEditorWorkspaceProps {
  initialSampleId?: string;
}

/**
 * Full-focus Google Docs-style Pure Harvard CV studio with direct inline multi-page A4 editing,
 * sticky 2-tier toolbar, slide-over ATS diagnostics drawer, vector print mirror,
 * and floating bottom-center error-only toast notifications.
 */
export function CvEditorWorkspace({ initialSampleId }: CvEditorWorkspaceProps) {
  const drafts = useCvStore((s) => s.drafts);
  const activeDraftId = useCvStore((s) => s.activeDraftId);
  const jobDescription = useCvStore((s) => s.jobDescription);
  const createDraft = useCvStore((s) => s.createDraft);
  const selectDraft = useCvStore((s) => s.selectDraft);
  const duplicateDraft = useCvStore((s) => s.duplicateDraft);
  const deleteDraft = useCvStore((s) => s.deleteDraft);
  const updateActiveDraft = useCvStore((s) => s.updateActiveDraft);
  const toggleSectionVisibility = useCvStore((s) => s.toggleSectionVisibility);
  const resetActiveDraftToBlank = useCvStore((s) => s.resetActiveDraftToBlank);
  const setJobDescription = useCvStore((s) => s.setJobDescription);
  const exportActiveDraftJson = useCvStore((s) => s.exportActiveDraftJson);
  const importDraftFromJson = useCvStore((s) => s.importDraftFromJson);

  const activeDraft = useMemo(
    () => drafts.find((d) => d.id === activeDraftId) ?? drafts[0]!,
    [drafts, activeDraftId]
  );

  const appliedQueryRef = useRef(false);
  const fullNameInputRef = useRef<HTMLInputElement>(null);
  const toastCounterRef = useRef(0);
  const [pageCount, setPageCount] = useState(1);
  const [previewSampleId, setPreviewSampleId] = useState<string | null>(null);
  const [atsDrawerOpen, setAtsDrawerOpen] = useState(false);
  const [aiTarget, setAiTarget] = useState<AiRewriteTarget | null>(null);
  const [errorToast, setErrorToast] = useState<ErrorToastItem | null>(null);

  const aiEnabled = process.env.NEXT_PUBLIC_ENABLE_AI !== "false";

  const showErrorToast = useCallback((message: string) => {
    toastCounterRef.current += 1;
    setErrorToast({ id: toastCounterRef.current, message });
  }, []);

  const dismissErrorToast = useCallback(() => {
    setErrorToast(null);
  }, []);

  const focusFullNameField = useCallback(() => {
    const input = fullNameInputRef.current;
    if (!input) return;
    input.scrollIntoView?.({ behavior: "smooth", block: "center" });
    input.focus();
  }, []);

  useEffect(() => {
    if (appliedQueryRef.current || !initialSampleId) return;
    appliedQueryRef.current = true;
    if (getSampleCvById(initialSampleId)) {
      createDraft(initialSampleId);
    }
  }, [initialSampleId, createDraft]);

  const atsEvaluation = useMemo(
    () => evaluateAtsScore(activeDraft, jobDescription),
    [activeDraft, jobDescription]
  );

  const targetKeywords = useMemo(
    () => extractKeywordsFromJobDescription(jobDescription),
    [jobDescription]
  );

  const handleApplyAiSuggestion = (target: AiRewriteTarget, suggestion: string) => {
    updateActiveDraft((draft) => {
      if (target.section === "experiences") {
        return {
          ...draft,
          experiences: draft.experiences.map((exp) =>
            exp.id !== target.itemId
              ? exp
              : {
                  ...exp,
                  highlights: exp.highlights.map((item, idx) =>
                    idx === target.bulletIndex ? suggestion : item
                  ),
                }
          ),
        };
      }
      if (target.section === "projects") {
        return {
          ...draft,
          projects: (draft.projects ?? []).map((proj) =>
            proj.id !== target.itemId
              ? proj
              : {
                  ...proj,
                  highlights: proj.highlights.map((item, idx) =>
                    idx === target.bulletIndex ? suggestion : item
                  ),
                }
          ),
        };
      }
      return {
        ...draft,
        organizations: draft.organizations.map((org) =>
          org.id !== target.itemId
            ? org
            : {
                ...org,
                highlights: org.highlights.map((item, idx) =>
                  idx === target.bulletIndex ? suggestion : item
                ),
              }
        ),
      };
    });
    setAiTarget(null);
  };

  return (
    <div className="flex min-h-screen flex-col bg-surface-subtle print:min-h-0 print:bg-white">
      <DocsHeaderBar
        drafts={drafts}
        activeDraft={activeDraft}
        atsScore={atsEvaluation.score}
        pageCount={pageCount}
        onSelectDraft={selectDraft}
        onCreateDraft={() => createDraft()}
        onPreviewSample={setPreviewSampleId}
        onDuplicateDraft={duplicateDraft}
        onDeleteDraft={deleteDraft}
        onResetBlank={resetActiveDraftToBlank}
        onUpdateActive={(patch) => updateActiveDraft(patch)}
        onToggleSection={toggleSectionVisibility}
        onOpenAtsDrawer={() => setAtsDrawerOpen(true)}
        onExportJson={exportActiveDraftJson}
        onImportJson={importDraftFromJson}
        onError={showErrorToast}
        onFocusFullName={focusFullNameField}
      />

      <main className="flex-1 px-3 py-6 sm:px-6 sm:py-8 print:p-0">
        {/* Screen: Interactive Multi-Page Direct Inline Harvard A4 Editor */}
        <HarvardInlineSheet
          doc={activeDraft}
          aiEnabled={aiEnabled}
          fullNameInputRef={fullNameInputRef}
          onUpdate={(patch) => updateActiveDraft(patch)}
          onRequestAiRewrite={setAiTarget}
          onPageCountChange={setPageCount}
        />

        {/* Print: Clean Semantic Pure Harvard Vector Mirror */}
        <CvPreview doc={activeDraft} printOnly />
      </main>

      <SamplePreviewModal
        sampleId={previewSampleId}
        onSelectSample={setPreviewSampleId}
        onUseAsNewDraft={(sampleId) => {
          createDraft(sampleId);
          setPreviewSampleId(null);
        }}
        onClose={() => setPreviewSampleId(null)}
      />

      <AtsDrawer
        open={atsDrawerOpen}
        doc={activeDraft}
        jobDescription={jobDescription}
        onJobDescriptionChange={setJobDescription}
        onClose={() => setAtsDrawerOpen(false)}
      />

      <AiRewriteDrawer
        target={aiTarget}
        targetKeywords={targetKeywords}
        onApplySuggestion={handleApplyAiSuggestion}
        onClose={() => setAiTarget(null)}
      />

      <ErrorToast toast={errorToast} onDismiss={dismissErrorToast} />
    </div>
  );
}
