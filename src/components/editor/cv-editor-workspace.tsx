"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CvPreview } from "@/components/preview";
import type { ImportCvFileType } from "@/lib/ai-import";
import {
  evaluateAtsScore,
  extractKeywordsFromJobDescription,
  startsWithActionVerb,
  stripNonMetricNumbers,
} from "@/lib/ats-scorer";
import { getSampleCvById } from "@/lib/cv-fixtures";
import { hasMeaningfulCvContent, type CvDocument, type CvLocale } from "@/lib/cv-schema";
import { parseCvJsonBackup, useCvStore } from "@/store/cv-store";
import { AiRewriteDrawer } from "./ai-rewrite-drawer";
import { AtsDrawer } from "./ats-drawer";
import { ConfirmDialog } from "./confirm-dialog";
import { CvImportModal, type ImportPostApplyAction } from "./cv-import-modal";
import { DocsHeaderBar } from "./docs-header-bar";
import { ErrorToast, type ErrorToastAction, type ErrorToastItem } from "./error-toast";
import { HarvardInlineSheet } from "./harvard-inline-sheet";
import { InterviewFab } from "./interview-fab";
import { SamplePreviewModal } from "./sample-preview-modal";
import { TranslateCvDialog, type TranslateDialogMode } from "./translate-cv-dialog";
import type { AiRewriteTarget } from "./types";
import {
  A4_ESTIMATED_LINE_HEIGHT_PX,
  A4_PAGE_WIDTH_PX,
  A4_USABLE_HEIGHT_PX,
  getStackedA4Height,
  type A4PageBudget,
} from "./use-a4-pagination";
import { useCanvasZoom } from "./use-canvas-zoom";

export interface CvEditorWorkspaceProps {
  initialSampleId?: string;
}

type PendingConfirmation =
  | { type: "reset" }
  | { type: "sample"; sampleId: string; sampleTitle: string }
  | {
      type: "import";
      doc: CvDocument;
      sourceLabel: string;
      postAction?: ImportPostApplyAction;
    }
  | null;

/**
 * Full-focus Google Docs-style Pure Harvard CV studio in single-document mode with a fixed 794px
 * actual-fit multi-page A4 canvas, Canva/Figma-style floating zoom controls, slide-over ATS
 * diagnostics drawer, vector print mirror, and floating bottom-center error-only toast notifications.
 */
export function CvEditorWorkspace({ initialSampleId }: CvEditorWorkspaceProps) {
  const router = useRouter();
  const cvDoc = useCvStore((s) => s.document);
  const history = useCvStore((s) => s.history);
  const jobDescription = useCvStore((s) => s.jobDescription);
  const updateDocument = useCvStore((s) => s.updateDocument);
  const loadSample = useCvStore((s) => s.loadSample);
  const toggleSectionVisibility = useCvStore((s) => s.toggleSectionVisibility);
  const moveSection = useCvStore((s) => s.moveSection);
  const resetSectionOrder = useCvStore((s) => s.resetSectionOrder);
  const undo = useCvStore((s) => s.undo);
  const redo = useCvStore((s) => s.redo);
  const resetDocumentToBlank = useCvStore((s) => s.resetDocumentToBlank);
  const setJobDescription = useCvStore((s) => s.setJobDescription);
  const exportDocumentJson = useCvStore((s) => s.exportDocumentJson);
  const applyImportedDocument = useCvStore((s) => s.applyImportedDocument);

  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;

  const appliedQueryRef = useRef(false);
  const stageRef = useRef<HTMLElement>(null);
  const fullNameInputRef = useRef<HTMLTextAreaElement>(null);
  const toastCounterRef = useRef(0);
  const [pageCount, setPageCount] = useState(1);
  const [pageBudget, setPageBudget] = useState<A4PageBudget>({
    pageCount: 1,
    remainingHeightPx: A4_USABLE_HEIGHT_PX,
    approxLinesRemaining: Math.floor(A4_USABLE_HEIGHT_PX / A4_ESTIMATED_LINE_HEIGHT_PX),
    fillPercent: 0,
  });
  const [previewSampleId, setPreviewSampleId] = useState<string | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [translateDialog, setTranslateDialog] = useState<{
    mode: TranslateDialogMode;
    targetLocale: CvLocale;
  } | null>(null);
  const [atsDrawerOpen, setAtsDrawerOpen] = useState(false);
  const [aiTarget, setAiTarget] = useState<AiRewriteTarget | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmation>(null);
  const [errorToast, setErrorToast] = useState<ErrorToastItem | null>(null);

  const aiEnabled = process.env.NEXT_PUBLIC_ENABLE_AI === "true";

  const hasActiveModal = Boolean(
    previewSampleId ||
    importModalOpen ||
    translateDialog ||
    atsDrawerOpen ||
    aiTarget ||
    pendingConfirm
  );

  const zoom = useCanvasZoom(stageRef, {
    paddingPx: 32,
    enableShortcuts: !hasActiveModal,
    ignoreWhenDialogOpen: true,
  });

  const unscaledHeight = getStackedA4Height(pageCount);
  const scaledWidth = Math.round(A4_PAGE_WIDTH_PX * zoom.effectiveZoom);
  const scaledHeight = Math.round(unscaledHeight * zoom.effectiveZoom);

  const showErrorToast = useCallback((message: string) => {
    toastCounterRef.current += 1;
    setErrorToast({ id: toastCounterRef.current, message, tone: "error" });
  }, []);

  const showSuccessToast = useCallback((message: string, action?: ErrorToastAction) => {
    toastCounterRef.current += 1;
    setErrorToast({ id: toastCounterRef.current, message, tone: "success", action });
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
      loadSample(initialSampleId, { skipHistory: true });
    }
  }, [initialSampleId, loadSample]);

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

      // Allow native undo/redo inside non-editor inputs (e.g. unrelated dialog fields)
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target) {
        const isEditableField =
          target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable;
        const isCvEditorField = Boolean(target.closest("#aksara-a4-editor-sheet"));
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
    () => evaluateAtsScore(cvDoc, jobDescription),
    [cvDoc, jobDescription]
  );

  const targetKeywords = useMemo(
    () => extractKeywordsFromJobDescription(jobDescription),
    [jobDescription]
  );

  const firstWeakBulletTarget = useMemo<AiRewriteTarget | null>(() => {
    const candidates: Array<{ target: AiRewriteTarget; priority: number }> = [];
    const checkList = (
      section: AiRewriteTarget["section"],
      items: Array<{ id: string; role: string; highlights: string[] }>
    ) => {
      for (const item of items) {
        item.highlights.forEach((raw, bulletIndex) => {
          const text = raw.trim();
          if (text.length < 5) return;
          const hasVerb = startsWithActionVerb(text);
          const hasMetric = /\d/.test(stripNonMetricNumbers(text));
          const priority = (!hasVerb ? 2 : 0) + (!hasMetric ? 1 : 0);
          candidates.push({
            priority,
            target: {
              section,
              itemId: item.id,
              bulletIndex,
              role: item.role || cvDoc.headline || "Profesional",
              rawText: text,
              initialMode:
                atsEvaluation.missingKeywords.length > 0
                  ? "keyword_align"
                  : !hasMetric
                    ? "star_impact"
                    : "balanced",
            },
          });
        });
      }
    };

    checkList("experiences", cvDoc.experiences);
    checkList("projects", cvDoc.projects ?? []);
    checkList("organizations", cvDoc.organizations);

    if (candidates.length === 0) return null;
    candidates.sort((a, b) => b.priority - a.priority);
    return candidates[0]!.target;
  }, [cvDoc, atsEvaluation.missingKeywords.length]);

  const handleOptimizeWeakBulletFromAts = useCallback(() => {
    if (!firstWeakBulletTarget) return;
    setAtsDrawerOpen(false);
    setAiTarget(firstWeakBulletTarget);
  }, [firstWeakBulletTarget]);

  const handleRequestApplySample = useCallback(
    (sampleId: string) => {
      const sample = getSampleCvById(sampleId);
      setPreviewSampleId(null);
      if (!sample) return;

      if (hasMeaningfulCvContent(cvDoc)) {
        setPendingConfirm({
          type: "sample",
          sampleId,
          sampleTitle: sample.draftTitle.replace(/^Contoh —\s*/, ""),
        });
        return;
      }

      loadSample(sampleId);
    },
    [cvDoc, loadSample]
  );

  const handleImportJsonContent = useCallback(
    (jsonString: string) => {
      const parsed = parseCvJsonBackup(jsonString);
      if (!parsed.ok) {
        showErrorToast(parsed.error);
        return;
      }

      if (hasMeaningfulCvContent(cvDoc)) {
        setPendingConfirm({
          type: "import",
          doc: parsed.data,
          sourceLabel: "file cadangan JSON",
        });
        return;
      }

      applyImportedDocument(parsed.data);
    },
    [cvDoc, applyImportedDocument, showErrorToast]
  );

  const runImportPostAction = useCallback(
    (postAction: ImportPostApplyAction | undefined) => {
      if (postAction === "ats") {
        setAtsDrawerOpen(true);
      } else if (postAction === "interview") {
        router.push("/wawancara");
      }
    },
    [router]
  );

  const handleRequestApplyImportedCv = useCallback(
    (doc: CvDocument, fileType: ImportCvFileType, postAction: ImportPostApplyAction = "none") => {
      setImportModalOpen(false);
      if (hasMeaningfulCvContent(cvDoc)) {
        setPendingConfirm({
          type: "import",
          doc,
          sourceLabel: fileType === "pdf" ? "file CV PDF" : "file CV DOCX",
          postAction,
        });
        return;
      }
      applyImportedDocument(doc);
      runImportPostAction(postAction);
    },
    [cvDoc, applyImportedDocument, runImportPostAction]
  );

  const handleRequestLocaleSwitch = useCallback(
    (targetLocale: CvLocale) => {
      if (targetLocale === cvDoc.cvLocale) return;
      if (!hasMeaningfulCvContent(cvDoc)) {
        updateDocument({ cvLocale: targetLocale });
        return;
      }
      setTranslateDialog({ mode: "locale-switch", targetLocale });
    },
    [cvDoc, updateDocument]
  );

  const handleOpenTranslateModal = useCallback(() => {
    if (!hasMeaningfulCvContent(cvDoc)) {
      showErrorToast("Tulis atau impor isi CV terlebih dahulu sebelum menerjemahkan.");
      return;
    }
    setTranslateDialog({
      mode: "explicit",
      targetLocale: cvDoc.cvLocale === "en" ? "id" : "en",
    });
  }, [cvDoc, showErrorToast]);

  const handleApplyHeaderOnlyLocale = useCallback(
    (targetLocale: CvLocale) => {
      setTranslateDialog(null);
      updateDocument({ cvLocale: targetLocale }, { immediate: true });
    },
    [updateDocument]
  );

  const handleApplyTranslatedDocument = useCallback(
    (translatedDoc: CvDocument, targetLocale: CvLocale) => {
      setTranslateDialog(null);
      updateDocument(() => translatedDoc, { immediate: true });
      const targetName = targetLocale === "en" ? "English" : "Bahasa Indonesia";
      showSuccessToast(`CV berhasil diterjemahkan ke ${targetName}.`, {
        label: "Urungkan",
        onClick: () => {
          undo();
        },
      });
    },
    [updateDocument, showSuccessToast, undo]
  );

  const handleConfirmPendingAction = useCallback(() => {
    const action = pendingConfirm;
    setPendingConfirm(null);
    if (!action) return;

    if (action.type === "reset") {
      resetDocumentToBlank();
    } else if (action.type === "sample") {
      loadSample(action.sampleId);
    } else if (action.type === "import") {
      applyImportedDocument(action.doc);
      runImportPostAction(action.postAction);
    }
  }, [
    pendingConfirm,
    resetDocumentToBlank,
    loadSample,
    applyImportedDocument,
    runImportPostAction,
  ]);

  const handleApplyAiSuggestion = (target: AiRewriteTarget, suggestion: string) => {
    updateDocument(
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

  const confirmDialogConfig = (() => {
    if (!pendingConfirm) {
      return {
        title: "",
        description: "",
        confirmLabel: "",
        variant: "danger" as const,
      };
    }
    if (pendingConfirm.type === "reset") {
      return {
        title: "Kosongkan seluruh isi lembar?",
        description:
          "Seluruh isian pada lembar CV ini akan direset menjadi lembar kosong baru. Anda tetap dapat membatalkannya lewat Urungkan (Ctrl+Z).",
        confirmLabel: "Ya, Kosongkan",
        variant: "danger" as const,
      };
    }
    if (pendingConfirm.type === "sample") {
      return {
        title: `Gunakan contoh "${pendingConfirm.sampleTitle}"?`,
        description:
          "Isi lembar CV saat ini akan diganti dengan contoh terpilih. Anda tetap dapat mengembalikan isi sebelumnya lewat Urungkan (Ctrl+Z).",
        confirmLabel: "Ya, Gunakan Contoh",
        variant: "primary" as const,
      };
    }
    return {
      title: "Timpa lembar CV dengan file impor?",
      description: `Isi lembar CV saat ini akan diganti dengan data dari ${pendingConfirm.sourceLabel}. Anda tetap dapat mengembalikan isi sebelumnya lewat Urungkan (Ctrl+Z).`,
      confirmLabel: "Ya, Impor CV",
      variant: "primary" as const,
    };
  })();

  return (
    <div className="flex min-h-screen flex-col bg-surface-subtle print:min-h-0 print:bg-white">
      <DocsHeaderBar
        document={cvDoc}
        atsScore={atsEvaluation.score}
        pageCount={pageCount}
        pageBudget={pageBudget}
        canUndo={canUndo}
        canRedo={canRedo}
        zoom={{
          mode: zoom.mode,
          fitZoom: zoom.fitZoom,
          zoomPercent: zoom.zoomPercent,
          canZoomIn: zoom.canZoomIn,
          canZoomOut: zoom.canZoomOut,
          onZoomIn: zoom.zoomIn,
          onZoomOut: zoom.zoomOut,
          onSelectPreset: zoom.setManualZoom,
          onSelectFit: zoom.setFitMode,
        }}
        onPreviewSample={setPreviewSampleId}
        onRequestResetBlank={() => setPendingConfirm({ type: "reset" })}
        onRequestLocaleSwitch={handleRequestLocaleSwitch}
        onToggleSection={toggleSectionVisibility}
        onMoveSection={moveSection}
        onResetSectionOrder={resetSectionOrder}
        onUndo={undo}
        onRedo={redo}
        onOpenAtsDrawer={() => setAtsDrawerOpen(true)}
        onExportJson={exportDocumentJson}
        onImportJsonContent={handleImportJsonContent}
        onOpenImportCvModal={() => setImportModalOpen(true)}
        onOpenTranslateModal={handleOpenTranslateModal}
        onError={showErrorToast}
        onFocusFullName={focusFullNameField}
      />

      <main
        ref={stageRef}
        className="w-full flex-1 overflow-x-auto px-4 pt-5 pb-20 sm:px-6 sm:pt-7 sm:pb-24 print:overflow-visible print:p-0"
      >
        <h1 className="sr-only">AksaraCV — Editor CV Harvard ATS</h1>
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
              doc={cvDoc}
              aiEnabled={aiEnabled}
              effectiveZoom={zoom.effectiveZoom}
              fullNameFieldRef={(el) => {
                fullNameInputRef.current = el;
              }}
              onUpdate={(patch) => updateDocument(patch)}
              onRequestAiRewrite={setAiTarget}
              onPageCountChange={setPageCount}
              onPageBudgetChange={setPageBudget}
            />
          </div>
        </div>

        {/* Print: Clean Semantic Pure Harvard Vector Mirror (unscaled true A4) */}
        <CvPreview doc={cvDoc} printOnly />
      </main>

      <InterviewFab />

      <SamplePreviewModal
        sampleId={previewSampleId}
        onSelectSample={setPreviewSampleId}
        onApplySample={handleRequestApplySample}
        onClose={() => setPreviewSampleId(null)}
      />

      <CvImportModal
        open={importModalOpen}
        hasExistingContent={hasMeaningfulCvContent(cvDoc)}
        jobDescription={jobDescription}
        onApplyDocument={handleRequestApplyImportedCv}
        onClose={() => setImportModalOpen(false)}
      />

      <TranslateCvDialog
        open={translateDialog !== null}
        mode={translateDialog?.mode ?? "locale-switch"}
        document={cvDoc}
        initialTargetLocale={
          translateDialog?.targetLocale ?? (cvDoc.cvLocale === "en" ? "id" : "en")
        }
        currentPageCount={pageCount}
        onApplyHeaderOnly={handleApplyHeaderOnlyLocale}
        onApplyTranslatedDocument={handleApplyTranslatedDocument}
        onClose={() => setTranslateDialog(null)}
      />

      <AtsDrawer
        open={atsDrawerOpen}
        doc={cvDoc}
        jobDescription={jobDescription}
        onJobDescriptionChange={setJobDescription}
        onOptimizeWeakBullet={
          aiEnabled && firstWeakBulletTarget ? handleOptimizeWeakBulletFromAts : undefined
        }
        onClose={() => setAtsDrawerOpen(false)}
      />

      <AiRewriteDrawer
        target={aiTarget}
        cvLocale={cvDoc.cvLocale}
        targetKeywords={targetKeywords}
        onApplySuggestion={handleApplyAiSuggestion}
        onClose={() => setAiTarget(null)}
      />

      <ConfirmDialog
        open={pendingConfirm !== null}
        title={confirmDialogConfig.title}
        description={confirmDialogConfig.description}
        confirmLabel={confirmDialogConfig.confirmLabel}
        variant={confirmDialogConfig.variant}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={handleConfirmPendingAction}
      />

      <ErrorToast toast={errorToast} onDismiss={dismissErrorToast} />
    </div>
  );
}
