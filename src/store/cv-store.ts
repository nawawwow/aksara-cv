import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { createEmptyCvDraft, getSampleCvById } from "@/lib/cv-fixtures";
import {
  CV_SECTION_KEYS,
  DEFAULT_CV_LOCALE,
  cvDocumentSchema,
  getOrderedSectionKeys,
  hasMeaningfulCvContent,
  isDefaultSectionOrder,
  normalizeLegacyCvInput,
  type CvDocument,
  type CvSectionKey,
} from "@/lib/cv-schema";
import { aksaraStateStorage, type AksaraStateStorage, type StorageMode } from "./indexeddb-storage";

export const MAX_HISTORY_ENTRIES = 50;
export const TYPING_COALESCE_MS = 600;

export interface DocumentHistoryState {
  past: CvDocument[];
  future: CvDocument[];
  lastRecordedAt: number;
  lastSignature: string | null;
}

export interface UpdateDocumentOptions {
  /** Force a fresh undo snapshot even within the typing coalesce window. */
  immediate?: boolean;
  /** Skip pushing a history entry (reserved for internal synchronization). */
  skipHistory?: boolean;
}

export interface CreateCvStoreOptions {
  /** Injectable clock for deterministic typing-coalesce tests. */
  now?: () => number;
}

export type ParseCvJsonResult = { ok: true; data: CvDocument } | { ok: false; error: string };

export interface CvStoreState {
  document: CvDocument;
  jobDescription: string;
  hasHydrated: boolean;
  storageMode: StorageMode;
  history: DocumentHistoryState;
  updateDocument: (
    updater: Partial<CvDocument> | ((doc: CvDocument) => CvDocument),
    options?: UpdateDocumentOptions
  ) => void;
  loadSample: (sampleId: string, options?: UpdateDocumentOptions) => boolean;
  toggleSectionVisibility: (section: CvSectionKey) => void;
  moveSection: (section: CvSectionKey, direction: "up" | "down") => void;
  resetSectionOrder: () => void;
  resetDocumentToBlank: () => void;
  undo: () => boolean;
  redo: () => boolean;
  canUndo: () => boolean;
  canRedo: () => boolean;
  setJobDescription: (jd: string) => void;
  exportDocumentJson: () => string;
  applyImportedDocument: (imported: CvDocument) => void;
  importDocumentFromJson: (jsonString: string) => { ok: true } | { ok: false; error: string };
  setHasHydrated: (hydrated: boolean) => void;
}

const SINGLE_DOCUMENT_ID = "aksara-cv-document";

const EMPTY_HISTORY: DocumentHistoryState = {
  past: [],
  future: [],
  lastRecordedAt: 0,
  lastSignature: null,
};

/**
 * Validates and normalizes an uploaded AksaraCV JSON backup string before applying it
 * to the active sheet (allowing callers to confirm before overwriting populated content).
 */
export function parseCvJsonBackup(jsonString: string): ParseCvJsonResult {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(jsonString);
  } catch {
    return {
      ok: false,
      error: "File JSON tidak valid atau rusak. Pastikan format JSON benar.",
    };
  }

  const normalized = normalizeLegacyCvInput(parsedJson);
  const validation = cvDocumentSchema.safeParse(normalized);
  if (!validation.success) {
    const firstIssue = validation.error.issues[0]?.message ?? "Struktur CV tidak sesuai.";
    return {
      ok: false,
      error: `Gagal mengimpor file CV: ${firstIssue}`,
    };
  }

  return {
    ok: true,
    data: {
      ...validation.data,
      templateId: "harvard",
    },
  };
}

function migrateSingleDocument(rawPersisted: unknown): CvDocument {
  if (rawPersisted && typeof rawPersisted === "object") {
    const record = rawPersisted as {
      document?: unknown;
      drafts?: unknown;
      activeDraftId?: unknown;
    };

    // v3 single-document format
    if (record.document && typeof record.document === "object") {
      const parsed = cvDocumentSchema.safeParse(normalizeLegacyCvInput(record.document));
      if (parsed.success) {
        return {
          ...parsed.data,
          id: SINGLE_DOCUMENT_ID,
          templateId: "harvard",
        };
      }
    }

    // Legacy v1/v2 multi-draft format: preserve the user's active draft seamlessly
    if (Array.isArray(record.drafts)) {
      const validDrafts: CvDocument[] = [];
      for (const raw of record.drafts) {
        const parsed = cvDocumentSchema.safeParse(normalizeLegacyCvInput(raw));
        if (parsed.success) {
          validDrafts.push(parsed.data);
        }
      }
      if (validDrafts.length > 0) {
        const active =
          validDrafts.find((draft) => draft.id === record.activeDraftId) ?? validDrafts[0]!;
        return {
          ...active,
          id: SINGLE_DOCUMENT_ID,
          templateId: "harvard",
        };
      }
    }
  }

  return createEmptyCvDraft({ id: SINGLE_DOCUMENT_ID });
}

function stripTimestamp(doc: CvDocument): Omit<CvDocument, "updatedAt"> {
  const { updatedAt: _ignored, ...rest } = doc;
  void _ignored;
  return rest;
}

function areDocumentContentsEqual(a: CvDocument, b: CvDocument): boolean {
  return JSON.stringify(stripTimestamp(a)) === JSON.stringify(stripTimestamp(b));
}

function hasHighlightLengthChange(
  prevList: Array<{ id: string; highlights?: string[] }>,
  nextList: Array<{ id: string; highlights?: string[] }>
): boolean {
  if (prevList.length !== nextList.length) return true;
  for (let i = 0; i < prevList.length; i += 1) {
    if (prevList[i]?.id !== nextList[i]?.id) return true;
    if ((prevList[i]?.highlights?.length ?? 0) !== (nextList[i]?.highlights?.length ?? 0)) {
      return true;
    }
  }
  return false;
}

function isStructuralDocumentChange(prev: CvDocument, next: CvDocument): boolean {
  if (prev.cvLocale !== next.cvLocale) return true;
  if (JSON.stringify(prev.hiddenSections ?? []) !== JSON.stringify(next.hiddenSections ?? [])) {
    return true;
  }
  if (JSON.stringify(getOrderedSectionKeys(prev)) !== JSON.stringify(getOrderedSectionKeys(next))) {
    return true;
  }
  if (hasHighlightLengthChange(prev.experiences, next.experiences)) return true;
  if (hasHighlightLengthChange(prev.projects ?? [], next.projects ?? [])) return true;
  if (hasHighlightLengthChange(prev.educations, next.educations)) return true;
  if (hasHighlightLengthChange(prev.organizations, next.organizations)) return true;
  if (prev.certifications.length !== next.certifications.length) return true;
  if (Math.abs(prev.skills.length - next.skills.length) > 1) return true;
  return false;
}

function detectChangedFieldSignature(prev: CvDocument, next: CvDocument): string {
  const changed: string[] = [];
  if (prev.draftTitle !== next.draftTitle) changed.push("draftTitle");
  if (prev.fullName !== next.fullName) changed.push("fullName");
  if (prev.headline !== next.headline) changed.push("headline");
  if (prev.summary !== next.summary) changed.push("summary");
  if (prev.contact.email !== next.contact.email) changed.push("contact.email");
  if (prev.contact.phone !== next.contact.phone) changed.push("contact.phone");
  if (prev.contact.location !== next.contact.location) changed.push("contact.location");
  if (prev.contact.linkedin !== next.contact.linkedin) changed.push("contact.linkedin");
  if (prev.contact.portfolio !== next.contact.portfolio) changed.push("contact.portfolio");
  if (JSON.stringify(prev.experiences) !== JSON.stringify(next.experiences)) {
    changed.push("experiences");
  }
  if (JSON.stringify(prev.projects ?? []) !== JSON.stringify(next.projects ?? [])) {
    changed.push("projects");
  }
  if (JSON.stringify(prev.educations) !== JSON.stringify(next.educations)) {
    changed.push("educations");
  }
  if (JSON.stringify(prev.organizations) !== JSON.stringify(next.organizations)) {
    changed.push("organizations");
  }
  if (JSON.stringify(prev.skills) !== JSON.stringify(next.skills)) changed.push("skills");
  if (JSON.stringify(prev.certifications) !== JSON.stringify(next.certifications)) {
    changed.push("certifications");
  }
  return changed.join("|") || "other";
}

function capHistory(entries: CvDocument[]): CvDocument[] {
  if (entries.length <= MAX_HISTORY_ENTRIES) return entries;
  return entries.slice(entries.length - MAX_HISTORY_ENTRIES);
}

/**
 * Factory for creating an isolated single-document Pure Harvard CV Zustand store
 * with in-memory Undo/Redo history, customizable section ordering, and safe v2->v3 migration.
 */
export function createCvStore(
  storage: AksaraStateStorage = aksaraStateStorage,
  options: CreateCvStoreOptions = {}
) {
  const nowClock = options.now ?? Date.now;
  const initialDocument = createEmptyCvDraft({ id: SINGLE_DOCUMENT_ID });

  return create<CvStoreState>()(
    persist(
      (set, get) => ({
        document: initialDocument,
        jobDescription: "",
        hasHydrated: false,
        storageMode: storage.getStorageMode(),
        history: EMPTY_HISTORY,

        updateDocument: (updater, updateOptions) => {
          set((state) => {
            const currentDoc = state.document;
            const rawUpdated =
              typeof updater === "function" ? updater(currentDoc) : { ...currentDoc, ...updater };
            const nextDoc: CvDocument = {
              ...rawUpdated,
              id: SINGLE_DOCUMENT_ID,
              templateId: "harvard",
              updatedAt: new Date().toISOString(),
            };

            if (areDocumentContentsEqual(currentDoc, nextDoc)) {
              return state;
            }

            if (updateOptions?.skipHistory) {
              return {
                document: nextDoc,
                storageMode: storage.getStorageMode(),
              };
            }

            const timestampMs = nowClock();
            const bucket = state.history;
            const structural =
              Boolean(updateOptions?.immediate) || isStructuralDocumentChange(currentDoc, nextDoc);
            const signature = structural ? null : detectChangedFieldSignature(currentDoc, nextDoc);

            const canCoalesce =
              !structural &&
              bucket.past.length > 0 &&
              signature !== null &&
              bucket.lastSignature === signature &&
              timestampMs - bucket.lastRecordedAt <= TYPING_COALESCE_MS;

            const nextPast = canCoalesce
              ? bucket.past
              : capHistory([...bucket.past, structuredClone(currentDoc)]);

            return {
              document: nextDoc,
              storageMode: storage.getStorageMode(),
              history: {
                past: nextPast,
                future: [],
                lastRecordedAt: timestampMs,
                lastSignature: signature,
              },
            };
          });
        },

        loadSample: (sampleId, loadOptions) => {
          const sample = getSampleCvById(sampleId);
          if (!sample) return false;

          get().updateDocument(
            () => ({
              ...structuredClone(sample),
              id: SINGLE_DOCUMENT_ID,
              templateId: "harvard",
              updatedAt: new Date().toISOString(),
            }),
            {
              immediate: true,
              skipHistory: loadOptions?.skipHistory,
            }
          );
          return true;
        },

        toggleSectionVisibility: (section) => {
          get().updateDocument(
            (doc) => {
              const current = doc.hiddenSections ?? [];
              const exists = current.includes(section);
              return {
                ...doc,
                hiddenSections: exists
                  ? current.filter((item) => item !== section)
                  : [...current, section],
              };
            },
            { immediate: true }
          );
        },

        moveSection: (section, direction) => {
          get().updateDocument(
            (doc) => {
              const ordered = getOrderedSectionKeys(doc);
              const fromIndex = ordered.indexOf(section);
              if (fromIndex === -1) return doc;
              const toIndex = direction === "up" ? fromIndex - 1 : fromIndex + 1;
              if (toIndex < 0 || toIndex >= ordered.length) return doc;

              const nextOrder = [...ordered];
              const [moved] = nextOrder.splice(fromIndex, 1);
              if (moved) {
                nextOrder.splice(toIndex, 0, moved);
              }
              return {
                ...doc,
                sectionOrder: nextOrder,
              };
            },
            { immediate: true }
          );
        },

        resetSectionOrder: () => {
          if (isDefaultSectionOrder(get().document)) return;
          get().updateDocument(
            (doc) => ({
              ...doc,
              sectionOrder: [...CV_SECTION_KEYS],
            }),
            { immediate: true }
          );
        },

        resetDocumentToBlank: () => {
          get().updateDocument(
            (doc) =>
              createEmptyCvDraft({
                id: SINGLE_DOCUMENT_ID,
                cvLocale: doc.cvLocale,
              }),
            { immediate: true }
          );
        },

        undo: () => {
          const state = get();
          if (state.history.past.length === 0) return false;

          const previous = state.history.past[state.history.past.length - 1]!;
          const nextPast = state.history.past.slice(0, -1);
          const nextFuture = capHistory([...state.history.future, structuredClone(state.document)]);
          const restored: CvDocument = {
            ...structuredClone(previous),
            id: SINGLE_DOCUMENT_ID,
            templateId: "harvard",
            updatedAt: new Date().toISOString(),
          };

          set({
            document: restored,
            history: {
              past: nextPast,
              future: nextFuture,
              lastRecordedAt: 0,
              lastSignature: null,
            },
          });

          return true;
        },

        redo: () => {
          const state = get();
          if (state.history.future.length === 0) return false;

          const nextSnapshot = state.history.future[state.history.future.length - 1]!;
          const nextFuture = state.history.future.slice(0, -1);
          const nextPast = capHistory([...state.history.past, structuredClone(state.document)]);
          const restored: CvDocument = {
            ...structuredClone(nextSnapshot),
            id: SINGLE_DOCUMENT_ID,
            templateId: "harvard",
            updatedAt: new Date().toISOString(),
          };

          set({
            document: restored,
            history: {
              past: nextPast,
              future: nextFuture,
              lastRecordedAt: 0,
              lastSignature: null,
            },
          });

          return true;
        },

        canUndo: () => get().history.past.length > 0,

        canRedo: () => get().history.future.length > 0,

        setJobDescription: (jd) => {
          set({ jobDescription: jd });
        },

        exportDocumentJson: () => JSON.stringify(get().document, null, 2),

        applyImportedDocument: (imported) => {
          get().updateDocument(
            () => ({
              ...structuredClone(imported),
              id: SINGLE_DOCUMENT_ID,
              templateId: "harvard",
              updatedAt: new Date().toISOString(),
            }),
            { immediate: true }
          );
        },

        importDocumentFromJson: (jsonString) => {
          const parsed = parseCvJsonBackup(jsonString);
          if (!parsed.ok) return parsed;
          get().applyImportedDocument(parsed.data);
          return { ok: true };
        },

        setHasHydrated: (hydrated) => {
          set({
            hasHydrated: hydrated,
            storageMode: storage.getStorageMode(),
          });
        },
      }),
      {
        name: "aksara-cv-store-v1",
        version: 4,
        storage: createJSONStorage(() => storage),
        partialize: (state) => ({
          document: state.document,
          jobDescription: state.jobDescription,
        }),
        migrate: (persistedState, persistedVersion) => {
          const raw =
            persistedState && typeof persistedState === "object"
              ? (persistedState as { jobDescription?: unknown })
              : {};
          const migratedDoc = migrateSingleDocument(persistedState);
          // Upgrade untouched blank sheets saved under v1–v3 to the English CV default
          // without altering cvLocale on any document that already has user-entered content.
          const document =
            persistedVersion < 4 && !hasMeaningfulCvContent(migratedDoc)
              ? { ...migratedDoc, cvLocale: DEFAULT_CV_LOCALE }
              : migratedDoc;
          return {
            document,
            jobDescription: typeof raw.jobDescription === "string" ? raw.jobDescription : "",
          } as CvStoreState;
        },
        onRehydrateStorage: () => (state) => {
          state?.setHasHydrated(true);
        },
      }
    )
  );
}

export const useCvStore = createCvStore(aksaraStateStorage);
