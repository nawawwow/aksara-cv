import { beforeEach, describe, expect, it } from "vitest";
import { SAMPLE_CV_DRAFTS } from "@/lib/cv-fixtures";
import { CV_SECTION_KEYS, getOrderedSectionKeys } from "@/lib/cv-schema";
import {
  MAX_HISTORY_ENTRIES,
  TYPING_COALESCE_MS,
  createCvStore,
  parseCvJsonBackup,
} from "./cv-store";
import { createAksaraStorage } from "./indexeddb-storage";

describe("indexeddb-storage fallback", () => {
  it("falls back cleanly to localStorage or memory when indexedDB is unavailable", async () => {
    const storage = createAksaraStorage({
      indexedDbFactory: undefined,
      localStorageRef: window.localStorage,
    });

    expect(storage.getStorageMode()).toBe("localstorage");
    await storage.setItem("test-key", JSON.stringify({ ok: true }));
    expect(await storage.getItem("test-key")).toBe(JSON.stringify({ ok: true }));
    await storage.removeItem("test-key");
    expect(await storage.getItem("test-key")).toBeNull();
  });

  it("falls back to in-memory storage when both indexedDB and localStorage throw", async () => {
    const brokenLocalStorage: Storage = {
      length: 0,
      clear: () => {},
      key: () => null,
      getItem: () => {
        throw new Error("Blocked");
      },
      setItem: () => {
        throw new Error("Blocked");
      },
      removeItem: () => {
        throw new Error("Blocked");
      },
    };

    const storage = createAksaraStorage({
      indexedDbFactory: undefined,
      localStorageRef: brokenLocalStorage,
    });

    expect(storage.getStorageMode()).toBe("memory");
    await storage.setItem("mem-key", "hello");
    expect(await storage.getItem("mem-key")).toBe("hello");
  });
});

describe("useCvStore Pure Harvard single-document management", () => {
  let store: ReturnType<typeof createCvStore>;

  beforeEach(() => {
    window.localStorage.clear();
    store = createCvStore(
      createAksaraStorage({
        indexedDbFactory: undefined,
        localStorageRef: window.localStorage,
      })
    );
  });

  it("starts with one ready-to-fill guided Pure Harvard CV document defaulting to English locale", () => {
    const doc = store.getState().document;
    expect(doc.templateId).toBe("harvard");
    expect(doc.cvLocale).toBe("en");
    expect(doc.fullName).toBe("");
    expect(doc.experiences.length).toBe(1);
    expect(doc.projects.length).toBe(1);
  });

  it("loads a sample into the single active document cleanly and allows undoing back", () => {
    store.getState().updateDocument({ fullName: "Ahmad Nawawi" });
    expect(store.getState().loadSample(SAMPLE_CV_DRAFTS[1]!.id)).toBe(true);
    expect(store.getState().document.fullName).toBe(SAMPLE_CV_DRAFTS[1]!.fullName);

    // Undo restores user's previous CV content
    expect(store.getState().undo()).toBe(true);
    expect(store.getState().document.fullName).toBe("Ahmad Nawawi");

    expect(store.getState().loadSample("non-existent-sample")).toBe(false);
  });

  it("toggles section visibility, switches cvLocale, and refreshes updatedAt on updates", () => {
    const before = store.getState().document.updatedAt;
    store.getState().updateDocument({ fullName: "Siti Rahmawati", cvLocale: "id" });

    const after = store.getState().document;
    expect(after.fullName).toBe("Siti Rahmawati");
    expect(after.cvLocale).toBe("id");
    expect(after.updatedAt).not.toBe("");
    expect(typeof before).toBe("string");

    store.getState().toggleSectionVisibility("projects");
    expect(store.getState().document.hiddenSections).toContain("projects");
    store.getState().toggleSectionVisibility("projects");
    expect(store.getState().document.hiddenSections).not.toContain("projects");
  });

  it("exports document to JSON and imports legacy modern-ats JSON cleanly with undo support", () => {
    store.getState().updateDocument({ fullName: "Nama Sebelum Impor" });
    const raw = JSON.parse(store.getState().exportDocumentJson()) as Record<string, unknown>;
    raw.fullName = "Dewi Lestari";
    raw.templateId = "modern-ats";
    raw.photoDataUrl = "data:image/png;base64,iVBORw0KGgo=";

    const parsed = parseCvJsonBackup(JSON.stringify(raw));
    expect(parsed.ok).toBe(true);

    const imported = store.getState().importDocumentFromJson(JSON.stringify(raw));
    expect(imported.ok).toBe(true);
    expect(store.getState().document.fullName).toBe("Dewi Lestari");
    expect(store.getState().document.templateId).toBe("harvard");

    // Undo reverts imported backup back to previous CV
    expect(store.getState().undo()).toBe(true);
    expect(store.getState().document.fullName).toBe("Nama Sebelum Impor");
  });

  it("rejects malformed JSON or dangerous URL payloads during import", () => {
    const badJson = store.getState().importDocumentFromJson("{not valid json");
    expect(badJson.ok).toBe(false);

    const validJson = JSON.parse(store.getState().exportDocumentJson()) as Record<string, unknown>;
    const tampered = {
      ...validJson,
      contact: {
        email: "dewi@example.com",
        phone: "08123456789",
        location: "Jakarta",
        linkedin: "javascript:alert(1)",
      },
    };
    const rejected = store.getState().importDocumentFromJson(JSON.stringify(tampered));
    expect(rejected.ok).toBe(false);
    if (!rejected.ok) {
      expect(rejected.error.length).toBeGreaterThan(5);
    }
  });

  it("migrates legacy v2 multi-draft persisted state seamlessly into the single active document", async () => {
    const legacyDraftA = { ...SAMPLE_CV_DRAFTS[0]!, id: "legacy-a", fullName: "Draft Lama A" };
    const legacyDraftB = { ...SAMPLE_CV_DRAFTS[1]!, id: "legacy-b", fullName: "Draft Aktif B" };
    const storage = createAksaraStorage({
      indexedDbFactory: undefined,
      localStorageRef: window.localStorage,
    });
    await storage.setItem(
      "aksara-cv-store-v1",
      JSON.stringify({
        state: {
          drafts: [legacyDraftA, legacyDraftB],
          activeDraftId: "legacy-b",
          jobDescription: "Backend Engineer",
        },
        version: 2,
      })
    );

    const migratedStore = createCvStore(storage);

    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(migratedStore.getState().document.fullName).toBe("Draft Aktif B");
    expect(migratedStore.getState().jobDescription).toBe("Backend Engineer");
  });

  it("migrates untouched v3 blank sheets to English locale while preserving populated v3 Indonesian CVs", async () => {
    // 1. Untouched blank v3 sheet with legacy "id" default -> upgraded to "en"
    const blankStorage = createAksaraStorage({
      indexedDbFactory: undefined,
      localStorageRef: window.localStorage,
    });
    const blankV3Doc = {
      ...SAMPLE_CV_DRAFTS[0]!,
      id: "aksara-cv-document",
      cvLocale: "id" as const,
      fullName: "",
      headline: "",
      summary: "",
      contact: { email: "", phone: "", location: "", linkedin: "", portfolio: "" },
      experiences: [],
      projects: [],
      educations: [],
      organizations: [],
      skills: [],
      certifications: [],
    };
    await blankStorage.setItem(
      "aksara-cv-store-v1",
      JSON.stringify({ state: { document: blankV3Doc, jobDescription: "" }, version: 3 })
    );
    const blankMigrated = createCvStore(blankStorage);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(blankMigrated.getState().document.cvLocale).toBe("en");

    // 2. Populated v3 Indonesian CV -> strictly preserves "id"
    window.localStorage.clear();
    const populatedStorage = createAksaraStorage({
      indexedDbFactory: undefined,
      localStorageRef: window.localStorage,
    });
    const populatedV3Doc = {
      ...structuredClone(SAMPLE_CV_DRAFTS[0]!),
      id: "aksara-cv-document",
      cvLocale: "id" as const,
    };
    await populatedStorage.setItem(
      "aksara-cv-store-v1",
      JSON.stringify({ state: { document: populatedV3Doc, jobDescription: "" }, version: 3 })
    );
    const populatedMigrated = createCvStore(populatedStorage);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(populatedMigrated.getState().document.cvLocale).toBe("id");
    expect(populatedMigrated.getState().document.fullName).toBe(SAMPLE_CV_DRAFTS[0]!.fullName);
  });

  it("coalesces rapid typing within 600ms, separates field/structural changes, and recovers blank reset via undo", () => {
    let clock = 10_000;
    const timedStore = createCvStore(
      createAksaraStorage({
        indexedDbFactory: undefined,
        localStorageRef: window.localStorage,
      }),
      { now: () => clock }
    );

    expect(timedStore.getState().canUndo()).toBe(false);
    expect(timedStore.getState().canRedo()).toBe(false);

    // Rapid typing in the same field coalesces into a single undo snapshot
    timedStore.getState().updateDocument({ fullName: "A" });
    clock += 120;
    timedStore.getState().updateDocument({ fullName: "Ah" });
    clock += 150;
    timedStore.getState().updateDocument({ fullName: "Ahmad" });

    expect(timedStore.getState().canUndo()).toBe(true);
    expect(timedStore.getState().undo()).toBe(true);
    expect(timedStore.getState().document.fullName).toBe("");
    expect(timedStore.getState().canRedo()).toBe(true);

    // Redo restores "Ahmad"
    expect(timedStore.getState().redo()).toBe(true);
    expect(timedStore.getState().document.fullName).toBe("Ahmad");

    // Typing after >600ms pause starts a fresh undo snapshot
    clock += TYPING_COALESCE_MS + 100;
    timedStore.getState().updateDocument({ fullName: "Ahmad Nawawi" });
    expect(timedStore.getState().undo()).toBe(true);
    expect(timedStore.getState().document.fullName).toBe("Ahmad");

    // New edit clears redo stack
    timedStore.getState().updateDocument({ headline: "Backend Engineer" });
    expect(timedStore.getState().canRedo()).toBe(false);

    // Resetting active document can be recovered via Undo
    timedStore.getState().resetDocumentToBlank();
    expect(timedStore.getState().document.fullName).toBe("");
    expect(timedStore.getState().undo()).toBe(true);
    expect(timedStore.getState().document.fullName).toBe("Ahmad");
    expect(timedStore.getState().document.headline).toBe("Backend Engineer");
  });

  it("caps undo history at MAX_HISTORY_ENTRIES entries", () => {
    let clock = 1_000;
    const cappedStore = createCvStore(
      createAksaraStorage({
        indexedDbFactory: undefined,
        localStorageRef: window.localStorage,
      }),
      { now: () => clock }
    );

    for (let i = 1; i <= MAX_HISTORY_ENTRIES + 15; i += 1) {
      clock += TYPING_COALESCE_MS + 50;
      cappedStore.getState().updateDocument({ fullName: `User ${i}` });
    }

    let undoCount = 0;
    while (cappedStore.getState().undo()) {
      undoCount += 1;
    }
    expect(undoCount).toBe(MAX_HISTORY_ENTRIES);
  });

  it("reorders CV sections with moveSection, resets with resetSectionOrder, and supports undo/redo", () => {
    expect(getOrderedSectionKeys(store.getState().document)).toEqual([...CV_SECTION_KEYS]);

    // Boundary no-op: moving the first section up does not record history
    store.getState().moveSection("summary", "up");
    expect(store.getState().canUndo()).toBe(false);

    // Move educations up above projects
    store.getState().moveSection("educations", "up");
    expect(getOrderedSectionKeys(store.getState().document)).toEqual([
      "summary",
      "experiences",
      "educations",
      "projects",
      "organizations",
      "skills",
      "certifications",
    ]);
    expect(store.getState().canUndo()).toBe(true);

    // Undo reverts section order
    store.getState().undo();
    expect(getOrderedSectionKeys(store.getState().document)).toEqual([...CV_SECTION_KEYS]);

    // Redo re-applies custom section order
    store.getState().redo();
    expect(getOrderedSectionKeys(store.getState().document)[2]).toBe("educations");

    // Reset restores canonical default order
    store.getState().resetSectionOrder();
    expect(getOrderedSectionKeys(store.getState().document)).toEqual([...CV_SECTION_KEYS]);
  });
});
