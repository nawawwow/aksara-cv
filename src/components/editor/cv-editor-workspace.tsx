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
import { A4_PAGE_WIDTH_PX, getStackedA4Height } from "./use-a4-pagination";
import { useCanvasZoom } from "./use-canvas-zoom";
import { ZoomControls } from "./zoom-controls";

export interface CvEditorWorkspaceProps {
  initialSampleId?: string;
}

/**
 * Full-focus Google Docs-style Pure Harvard CV studio with a fixed 794px actual-fit multi-page
 * A4 canvas, Canva/Figma-style floating zoom controls, slide-over ATS diagnostics drawer,
 * vector print mirror, and floating bottom-center error-only toast notifications.
 */
export function CvEditorWorkspace({ initialSampleId }: CvEditorWorkspaceProps) {
  const drafts = useCvStore((s) => s.drafts);
  const activeDraftId = useCvStore((s) => s.activeDraftId);
  const historyByDraftId = useCvStore((s) => s.historyByDraftId);
  const jobDescription = useCvStore((s) => s.jobDescription);
  const createDraft = useCvStore((s) => s.createDraft);
  const selectDraft = useCvStore((s) => s.selectDraft);
  const duplicateDraft = useCvStore((s) => s.duplicateDraft);
  const deleteDraft = useCvStore((s) => s.deleteDraft);
  const updateActiveDraft = useCvStore((s) => s.updateActiveDraft);
  const toggleSectionVisibility = useCvStore((s) => s.toggleSectionVisibility);
  const moveSection = useCvStore((s) => s.moveSection);
  const resetSectionOrder = useCvStore((s) => s.resetSectionOrder);
  const undo = useCvStore((s) => s.undo);
  const redo = useCvStore((s) => s.redo);
  const resetActiveDraftToBlank = useCvStore((s) => s.resetActiveDraftToBlank);
  const setJobDescription = useCvStore((s) => s.setJobDescription);
  const exportActiveDraftJson = useCvStore((s) => s.exportActiveDraftJson);
  const importDraftFromJson = useCvStore((s) => s.importDraftFromJson);

  const activeDraft = useMemo(
    () => drafts.find((d) => d.id === activeDraftId) ?? drafts[0]!,
    [drafts, activeDraftId]
  );

  const activeHistory = historyByDraftId[activeDraft.id];
  const canUndo = (activeHistory?.past.length ?? 0) > 0;
  const canRedo = (activeHistory?.future.length ?? 0) > 0;

  const appliedQueryRef = useRef(false);
  const stageRef = useRef<HTMLElement>(null);
  const fullNameInputRef = useRef<HTMLInputElement>(null);
  const toastCounterRef = useRef(0);
  const [pageCount, setPageCount] = useState(1);
  const [previewSampleId, setPreviewSampleId] = useState<string | null>(null);
  const [atsDrawerOpen, setAtsDrawerOpen] = useState(false);
  const [aiTarget, setAiTarget] = useState<AiRewriteTarget | null>(null);
  const [errorToast, setErrorToast] = useState<ErrorToastItem | null>(null);

  const aiEnabled = process.env.NEXT_PUBLIC_ENABLE_AI === "true";

  const hasActiveModal = Boolean(previewSampleId || atsDrawerOpen || aiTarget);

  const zoom = useCanvasZoom(stageRef, {
    paddingPx: 32,
    enableShortcuts: !hasActiveModal,
  });

  const unscaledHeight = getStackedA4Height(pageCount);
  const scaledWidth = Math.round(A4_PAGE_WIDTH_PX * zoom.effectiveZoom);
  const scaledHeight = Math.round(unscaledHeight * zoom.effectiveZoom);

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

  // Global keyboard shortcuts for Undo (Ctrl/Cmd+Z) and Redo (Ctrl/Cmd+Shift+Z or Ctrl/Cmd+Y)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;

      const key = event.key.toLowerCase();
      const isUndo = key === "z" && !event.shiftKey;
      const isRedo = (key === "z" && event.shiftKey) || (key === "y" && !event.shiftKey);
      if (!isUndo && !isRedo) return;

      // Never intercept shortcuts when any modal, drawer, or confirmation dialog is active
      if (hasActiveModal || document.querySelector('[role="dialog"], [role="alertdialog"]')) {
        return;
      }

      // Allow native undo/redo inside non-editor inputs (e.g. unrelated search/dialog fields)
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target) {
        const isEditableField =
          target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable;
        const isCvEditorField = Boolean(
          target.closest("#aksara-a4-editor-sheet") || target.dataset.cvEditorInput === "true"
        );
        if (isEditableField && !isCvEditorField) {
          return;
        }
      }

      event.preventDefault();
      if (isUndo) {
        undo();
      } else {
        redo();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [hasActiveModal, undo, redo]);

  const atsEvaluation = useMemo(
    () => evaluateAtsScore(activeDraft, jobDescription),
    [activeDraft, jobDescription]
  );

  const targetKeywords = useMemo(
    () => extractKeywordsFromJobDescription(jobDescription),
    [jobDescription]
  );

  const handleApplyAiSuggestion = (target: AiRewriteTarget, suggestion: string) => {
    updateActiveDraft(
      (draft) => {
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
      },
      { immediate: true }
    );
    setAiTarget(null);
  };

  return (
    <div className="flex min-h-screen flex-col bg-surface-subtle print:min-h-0 print:bg-white">
      <DocsHeaderBar
        drafts={drafts}
        activeDraft={activeDraft}
        atsScore={atsEvaluation.score}
        pageCount={pageCount}
        canUndo={canUndo}
        canRedo={canRedo}
        onSelectDraft={selectDraft}
        onCreateDraft={() => createDraft()}
        onPreviewSample={setPreviewSampleId}
        onDuplicateDraft={duplicateDraft}
        onDeleteDraft={deleteDraft}
        onResetBlank={resetActiveDraftToBlank}
        onUpdateActive={(patch) => updateActiveDraft(patch)}
        onToggleSection={toggleSectionVisibility}
        onMoveSection={moveSection}
        onResetSectionOrder={resetSectionOrder}
        onUndo={undo}
        onRedo={redo}
        onOpenAtsDrawer={() => setAtsDrawerOpen(true)}
        onExportJson={exportActiveDraftJson}
        onImportJson={importDraftFromJson}
        onError={showErrorToast}
        onFocusFullName={focusFullNameField}
      />

      <main
        ref={stageRef}
        className="w-full flex-1 overflow-x-auto px-4 pt-5 pb-20 sm:px-6 sm:pt-7 sm:pb-24 print:overflow-visible print:p-0"
      >
        {/* Screen: Scaled layout container holding the fixed 794px actual-fit A4 canvas */}
        <div
          data-testid="a4-zoom-viewport"
          data-zoom-percent={zoom.zoomPercent}
          style={{
            width: `${scaledWidth}px`,
            height: `${scaledHeight}px`,
          }}
          className="no-print mx-auto"
        >
          <div
            style={{
              width: `${A4_PAGE_WIDTH_PX}px`,
              transform: zoom.effectiveZoom === 1 ? undefined : `scale(${zoom.effectiveZoom})`,
              transformOrigin: "top left",
            }}
          >
            <HarvardInlineSheet
              doc={activeDraft}
              aiEnabled={aiEnabled}
              effectiveZoom={zoom.effectiveZoom}
              fullNameInputRef={fullNameInputRef}
              onUpdate={(patch) => updateActiveDraft(patch)}
              onRequestAiRewrite={setAiTarget}
              onPageCountChange={setPageCount}
            />
          </div>
        </div>

        {/* Print: Clean Semantic Pure Harvard Vector Mirror (unscaled true A4) */}
        <CvPreview doc={activeDraft} printOnly />
      </main>

      <ZoomControls
        mode={zoom.mode}
        fitZoom={zoom.fitZoom}
        zoomPercent={zoom.zoomPercent}
        canZoomIn={zoom.canZoomIn}
        canZoomOut={zoom.canZoomOut}
        onZoomIn={zoom.zoomIn}
        onZoomOut={zoom.zoomOut}
        onSelectPreset={zoom.setManualZoom}
        onSelectFit={zoom.setFitMode}
      />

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
