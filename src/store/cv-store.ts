import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { createEmptyCvDraft, getSampleCvById } from "@/lib/cv-fixtures";
import {
  CV_SECTION_KEYS,
  cvDocumentSchema,
  getOrderedSectionKeys,
  isDefaultSectionOrder,
  normalizeLegacyCvInput,
  type CvDocument,
  type CvSectionKey,
} from "@/lib/cv-schema";
import { aksaraStateStorage, type AksaraStateStorage, type StorageMode } from "./indexeddb-storage";

export const MAX_HISTORY_PER_DRAFT = 50;
export const TYPING_COALESCE_MS = 600;

export interface DraftHistoryBucket {
  past: CvDocument[];
  future: CvDocument[];
  lastRecordedAt: number;
  lastSignature: string | null;
}

export interface UpdateDraftOptions {
  /** Force a fresh undo snapshot even within the typing coalesce window. */
  immediate?: boolean;
  /** Skip pushing a history entry (reserved for internal synchronization). */
  skipHistory?: boolean;
}

export interface CreateCvStoreOptions {
  /** Injectable clock for deterministic typing-coalesce tests. */
  now?: () => number;
}

export interface CvStoreState {
  drafts: CvDocument[];
  activeDraftId: string;
  jobDescription: string;
  hasHydrated: boolean;
  storageMode: StorageMode;
  historyByDraftId: Record<string, DraftHistoryBucket>;
  getActiveDraft: () => CvDocument;
  createDraft: (sampleId?: string) => string;
  selectDraft: (id: string) => void;
  duplicateDraft: (id: string) => string | null;
  deleteDraft: (id: string) => void;
  updateActiveDraft: (
    updater: Partial<CvDocument> | ((draft: CvDocument) => CvDocument),
    options?: UpdateDraftOptions
  ) => void;
  toggleSectionVisibility: (section: CvSectionKey) => void;
  moveSection: (section: CvSectionKey, direction: "up" | "down") => void;
  resetSectionOrder: () => void;
  resetActiveDraftToBlank: () => void;
  undo: () => boolean;
  redo: () => boolean;
  canUndo: () => boolean;
  canRedo: () => boolean;
  setJobDescription: (jd: string) => void;
  exportActiveDraftJson: () => string;
  importDraftFromJson: (
    jsonString: string
  ) => { ok: true; draftId: string } | { ok: false; error: string };
  setHasHydrated: (hydrated: boolean) => void;
}

const EMPTY_HISTORY_BUCKET: DraftHistoryBucket = {
  past: [],
  future: [],
  lastRecordedAt: 0,
  lastSignature: null,
};

function generateDraftId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `draft-${crypto.randomUUID()}`;
  }
  return `draft-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function migrateStoredDrafts(rawDrafts: unknown): CvDocument[] {
  if (!Array.isArray(rawDrafts)) return [];
  const valid: CvDocument[] = [];
  for (const raw of rawDrafts) {
    const normalized = normalizeLegacyCvInput(raw);
    const parsed = cvDocumentSchema.safeParse(normalized);
    if (parsed.success) {
      valid.push(parsed.data);
    }
  }
  return valid;
}

function stripTimestamp(doc: CvDocument): Omit<CvDocument, "updatedAt"> {
  const { updatedAt: _ignored, ...rest } = doc;
  void _ignored;
  return rest;
}

function areDraftContentsEqual(a: CvDocument, b: CvDocument): boolean {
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

function isStructuralDraftChange(prev: CvDocument, next: CvDocument): boolean {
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
  if (entries.length <= MAX_HISTORY_PER_DRAFT) return entries;
  return entries.slice(entries.length - MAX_HISTORY_PER_DRAFT);
}

/**
 * Factory for creating an isolated multi-draft Pure Harvard CV Zustand store
 * with per-draft in-memory Undo/Redo history and customizable section ordering.
 */
export function createCvStore(
  storage: AksaraStateStorage = aksaraStateStorage,
  options: CreateCvStoreOptions = {}
) {
  const nowClock = options.now ?? Date.now;
  const initialDraft = createEmptyCvDraft({ id: "draft-initial-harvard" });

  return create<CvStoreState>()(
    persist(
      (set, get) => ({
        drafts: [initialDraft],
        activeDraftId: initialDraft.id,
        jobDescription: "",
        hasHydrated: false,
        storageMode: storage.getStorageMode(),
        historyByDraftId: {},

        getActiveDraft: () => {
          const { drafts, activeDraftId } = get();
          return (
            drafts.find((d) => d.id === activeDraftId) ??
            drafts[0] ??
            createEmptyCvDraft({ id: generateDraftId() })
          );
        },

        createDraft: (sampleId) => {
          const newId = generateDraftId();
          const now = new Date().toISOString();
          const sample = sampleId ? getSampleCvById(sampleId) : undefined;
          const nextDraft: CvDocument = sample
            ? {
                ...structuredClone(sample),
                id: newId,
                templateId: "harvard",
                updatedAt: now,
              }
            : createEmptyCvDraft({
                id: newId,
                updatedAt: now,
              });

          set((state) => ({
            drafts: [nextDraft, ...state.drafts],
            activeDraftId: newId,
            storageMode: storage.getStorageMode(),
          }));

          return newId;
        },

        selectDraft: (id) => {
          set((state) => {
            if (!state.drafts.some((d) => d.id === id)) return state;
            return { activeDraftId: id };
          });
        },

        duplicateDraft: (id) => {
          const source = get().drafts.find((d) => d.id === id);
          if (!source) return null;

          const newId = generateDraftId();
          const copy: CvDocument = {
            ...structuredClone(source),
            id: newId,
            templateId: "harvard",
            draftTitle: `${source.draftTitle} (Salinan)`.slice(0, 100),
            updatedAt: new Date().toISOString(),
          };

          set((state) => ({
            drafts: [copy, ...state.drafts],
            activeDraftId: newId,
          }));

          return newId;
        },

        deleteDraft: (id) => {
          set((state) => {
            const nextHistory = { ...state.historyByDraftId };
            delete nextHistory[id];

            const remaining = state.drafts.filter((d) => d.id !== id);
            if (remaining.length === 0) {
              const fallback = createEmptyCvDraft({ id: generateDraftId() });
              return {
                drafts: [fallback],
                activeDraftId: fallback.id,
                historyByDraftId: nextHistory,
              };
            }
            const nextActive = state.activeDraftId === id ? remaining[0]!.id : state.activeDraftId;
            return {
              drafts: remaining,
              activeDraftId: nextActive,
              historyByDraftId: nextHistory,
            };
          });
        },

        updateActiveDraft: (updater, updateOptions) => {
          set((state) => {
            const activeDraft = state.drafts.find((d) => d.id === state.activeDraftId);
            if (!activeDraft) return state;

            const rawUpdated =
              typeof updater === "function" ? updater(activeDraft) : { ...activeDraft, ...updater };
            const nowIso = new Date().toISOString();
            const nextDraft: CvDocument = {
              ...rawUpdated,
              id: activeDraft.id,
              templateId: "harvard" as const,
              updatedAt: nowIso,
            };

            if (areDraftContentsEqual(activeDraft, nextDraft)) {
              return state;
            }

            const drafts = state.drafts.map((draft) =>
              draft.id === activeDraft.id ? nextDraft : draft
            );

            if (updateOptions?.skipHistory) {
              return {
                drafts,
                storageMode: storage.getStorageMode(),
              };
            }

            const timestampMs = nowClock();
            const bucket = state.historyByDraftId[activeDraft.id] ?? EMPTY_HISTORY_BUCKET;
            const structural =
              Boolean(updateOptions?.immediate) || isStructuralDraftChange(activeDraft, nextDraft);
            const signature = structural
              ? null
              : detectChangedFieldSignature(activeDraft, nextDraft);

            const canCoalesce =
              !structural &&
              bucket.past.length > 0 &&
              signature !== null &&
              bucket.lastSignature === signature &&
              timestampMs - bucket.lastRecordedAt <= TYPING_COALESCE_MS;

            const nextPast = canCoalesce
              ? bucket.past
              : capHistory([...bucket.past, structuredClone(activeDraft)]);

            return {
              drafts,
              storageMode: storage.getStorageMode(),
              historyByDraftId: {
                ...state.historyByDraftId,
                [activeDraft.id]: {
                  past: nextPast,
                  future: [],
                  lastRecordedAt: timestampMs,
                  lastSignature: signature,
                },
              },
            };
          });
        },

        toggleSectionVisibility: (section) => {
          get().updateActiveDraft(
            (draft) => {
              const current = draft.hiddenSections ?? [];
              const exists = current.includes(section);
              return {
                ...draft,
                hiddenSections: exists
                  ? current.filter((item) => item !== section)
                  : [...current, section],
              };
            },
            { immediate: true }
          );
        },

        moveSection: (section, direction) => {
          get().updateActiveDraft(
            (draft) => {
              const ordered = getOrderedSectionKeys(draft);
              const fromIndex = ordered.indexOf(section);
              if (fromIndex === -1) return draft;
              const toIndex = direction === "up" ? fromIndex - 1 : fromIndex + 1;
              if (toIndex < 0 || toIndex >= ordered.length) return draft;

              const nextOrder = [...ordered];
              const [moved] = nextOrder.splice(fromIndex, 1);
              if (moved) {
                nextOrder.splice(toIndex, 0, moved);
              }
              return {
                ...draft,
                sectionOrder: nextOrder,
              };
            },
            { immediate: true }
          );
        },

        resetSectionOrder: () => {
          const active = get().getActiveDraft();
          if (isDefaultSectionOrder(active)) return;
          get().updateActiveDraft(
            (draft) => ({
              ...draft,
              sectionOrder: [...CV_SECTION_KEYS],
            }),
            { immediate: true }
          );
        },

        resetActiveDraftToBlank: () => {
          get().updateActiveDraft(
            (draft) =>
              createEmptyCvDraft({
                id: draft.id,
                draftTitle: draft.draftTitle,
                cvLocale: draft.cvLocale,
              }),
            { immediate: true }
          );
        },

        undo: () => {
          const state = get();
          const activeDraft = state.drafts.find((d) => d.id === state.activeDraftId);
          if (!activeDraft) return false;

          const bucket = state.historyByDraftId[activeDraft.id];
          if (!bucket || bucket.past.length === 0) return false;

          const previous = bucket.past[bucket.past.length - 1]!;
          const nextPast = bucket.past.slice(0, -1);
          const nextFuture = capHistory([...bucket.future, structuredClone(activeDraft)]);
          const restored: CvDocument = {
            ...structuredClone(previous),
            id: activeDraft.id,
            templateId: "harvard",
            updatedAt: new Date().toISOString(),
          };

          set({
            drafts: state.drafts.map((d) => (d.id === activeDraft.id ? restored : d)),
            historyByDraftId: {
              ...state.historyByDraftId,
              [activeDraft.id]: {
                past: nextPast,
                future: nextFuture,
                lastRecordedAt: 0,
                lastSignature: null,
              },
            },
          });

          return true;
        },

        redo: () => {
          const state = get();
          const activeDraft = state.drafts.find((d) => d.id === state.activeDraftId);
          if (!activeDraft) return false;

          const bucket = state.historyByDraftId[activeDraft.id];
          if (!bucket || bucket.future.length === 0) return false;

          const nextSnapshot = bucket.future[bucket.future.length - 1]!;
          const nextFuture = bucket.future.slice(0, -1);
          const nextPast = capHistory([...bucket.past, structuredClone(activeDraft)]);
          const restored: CvDocument = {
            ...structuredClone(nextSnapshot),
            id: activeDraft.id,
            templateId: "harvard",
            updatedAt: new Date().toISOString(),
          };

          set({
            drafts: state.drafts.map((d) => (d.id === activeDraft.id ? restored : d)),
            historyByDraftId: {
              ...state.historyByDraftId,
              [activeDraft.id]: {
                past: nextPast,
                future: nextFuture,
                lastRecordedAt: 0,
                lastSignature: null,
              },
            },
          });

          return true;
        },

        canUndo: () => {
          const state = get();
          const bucket = state.historyByDraftId[state.activeDraftId];
          return Boolean(bucket && bucket.past.length > 0);
        },

        canRedo: () => {
          const state = get();
          const bucket = state.historyByDraftId[state.activeDraftId];
          return Boolean(bucket && bucket.future.length > 0);
        },

        setJobDescription: (jd) => {
          set({ jobDescription: jd });
        },

        exportActiveDraftJson: () => {
          const active = get().getActiveDraft();
          return JSON.stringify(active, null, 2);
        },

        importDraftFromJson: (jsonString) => {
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
              error: `Gagal mengimpor draf CV: ${firstIssue}`,
            };
          }

          const newId = generateDraftId();
          const importedDraft: CvDocument = {
            ...validation.data,
            id: newId,
            templateId: "harvard",
            updatedAt: new Date().toISOString(),
          };

          set((state) => ({
            drafts: [importedDraft, ...state.drafts],
            activeDraftId: newId,
          }));

          return { ok: true, draftId: newId };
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
        version: 2,
        storage: createJSONStorage(() => storage),
        partialize: (state) => ({
          drafts: state.drafts,
          activeDraftId: state.activeDraftId,
          jobDescription: state.jobDescription,
        }),
        migrate: (persistedState) => {
          if (!persistedState || typeof persistedState !== "object") {
            return persistedState as CvStoreState;
          }
          const raw = persistedState as Partial<CvStoreState>;
          const migratedDrafts = migrateStoredDrafts(raw.drafts);
          if (migratedDrafts.length === 0) {
            const starter = createEmptyCvDraft({ id: generateDraftId() });
            return {
              ...raw,
              drafts: [starter],
              activeDraftId: starter.id,
            } as CvStoreState;
          }
          const activeExists = migratedDrafts.some((d) => d.id === raw.activeDraftId);
          return {
            ...raw,
            drafts: migratedDrafts,
            activeDraftId: activeExists ? raw.activeDraftId! : migratedDrafts[0]!.id,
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
