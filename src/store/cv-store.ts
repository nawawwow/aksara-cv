import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { createEmptyCvDraft, getSampleCvById } from "@/lib/cv-fixtures";
import {
  cvDocumentSchema,
  normalizeLegacyCvInput,
  type CvDocument,
  type CvSectionKey,
} from "@/lib/cv-schema";
import { aksaraStateStorage, type AksaraStateStorage, type StorageMode } from "./indexeddb-storage";

export interface CvStoreState {
  drafts: CvDocument[];
  activeDraftId: string;
  jobDescription: string;
  hasHydrated: boolean;
  storageMode: StorageMode;
  getActiveDraft: () => CvDocument;
  createDraft: (sampleId?: string) => string;
  selectDraft: (id: string) => void;
  duplicateDraft: (id: string) => string | null;
  deleteDraft: (id: string) => void;
  updateActiveDraft: (updater: Partial<CvDocument> | ((draft: CvDocument) => CvDocument)) => void;
  toggleSectionVisibility: (section: CvSectionKey) => void;
  resetActiveDraftToBlank: () => void;
  setJobDescription: (jd: string) => void;
  exportActiveDraftJson: () => string;
  importDraftFromJson: (
    jsonString: string
  ) => { ok: true; draftId: string } | { ok: false; error: string };
  setHasHydrated: (hydrated: boolean) => void;
}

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

/**
 * Factory for creating an isolated multi-draft Pure Harvard CV Zustand store.
 */
export function createCvStore(storage: AksaraStateStorage = aksaraStateStorage) {
  const initialDraft = createEmptyCvDraft({ id: "draft-initial-harvard" });

  return create<CvStoreState>()(
    persist(
      (set, get) => ({
        drafts: [initialDraft],
        activeDraftId: initialDraft.id,
        jobDescription: "",
        hasHydrated: false,
        storageMode: storage.getStorageMode(),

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
            const remaining = state.drafts.filter((d) => d.id !== id);
            if (remaining.length === 0) {
              const fallback = createEmptyCvDraft({ id: generateDraftId() });
              return {
                drafts: [fallback],
                activeDraftId: fallback.id,
              };
            }
            const nextActive = state.activeDraftId === id ? remaining[0]!.id : state.activeDraftId;
            return {
              drafts: remaining,
              activeDraftId: nextActive,
            };
          });
        },

        updateActiveDraft: (updater) => {
          set((state) => {
            const now = new Date().toISOString();
            const drafts = state.drafts.map((draft) => {
              if (draft.id !== state.activeDraftId) return draft;
              const updated =
                typeof updater === "function" ? updater(draft) : { ...draft, ...updater };
              return {
                ...updated,
                id: draft.id,
                templateId: "harvard" as const,
                updatedAt: now,
              };
            });
            return {
              drafts,
              storageMode: storage.getStorageMode(),
            };
          });
        },

        toggleSectionVisibility: (section) => {
          get().updateActiveDraft((draft) => {
            const current = draft.hiddenSections ?? [];
            const exists = current.includes(section);
            return {
              ...draft,
              hiddenSections: exists
                ? current.filter((item) => item !== section)
                : [...current, section],
            };
          });
        },

        resetActiveDraftToBlank: () => {
          get().updateActiveDraft((draft) =>
            createEmptyCvDraft({
              id: draft.id,
              draftTitle: draft.draftTitle,
              cvLocale: draft.cvLocale,
            })
          );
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
