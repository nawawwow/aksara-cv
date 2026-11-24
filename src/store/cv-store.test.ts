import { beforeEach, describe, expect, it } from "vitest";
import { CV_SECTION_KEYS, getOrderedSectionKeys } from "@/lib/cv-schema";
import { SAMPLE_CV_DRAFTS } from "@/lib/cv-fixtures";
import { createAksaraStorage } from "./indexeddb-storage";
import { MAX_HISTORY_PER_DRAFT, TYPING_COALESCE_MS, createCvStore } from "./cv-store";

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

describe("useCvStore Pure Harvard multi-draft management", () => {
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

  it("starts with one ready-to-fill guided Pure Harvard CV draft", () => {
    const state = store.getState();
    expect(state.drafts.length).toBe(1);
    const active = state.getActiveDraft();
    expect(active.id).toBe(state.activeDraftId);
    expect(active.templateId).toBe("harvard");
    expect(active.fullName).toBe("");
    expect(active.experiences.length).toBe(1);
    expect(active.projects.length).toBe(1);
  });

  it("creates blank and sample drafts, toggles sections, duplicates, and deletes safely", () => {
    const blankId = store.getState().createDraft();
    expect(store.getState().drafts.length).toBe(2);
    expect(store.getState().activeDraftId).toBe(blankId);
    expect(store.getState().getActiveDraft().templateId).toBe("harvard");

    const sampleId = store.getState().createDraft(SAMPLE_CV_DRAFTS[1]!.id);
    expect(store.getState().drafts.length).toBe(3);
    expect(store.getState().getActiveDraft().fullName).toBe(SAMPLE_CV_DRAFTS[1]!.fullName);

    store.getState().toggleSectionVisibility("projects");
    expect(store.getState().getActiveDraft().hiddenSections).toContain("projects");
    store.getState().toggleSectionVisibility("projects");
    expect(store.getState().getActiveDraft().hiddenSections).not.toContain("projects");

    const dupId = store.getState().duplicateDraft(sampleId);
    expect(dupId).not.toBeNull();
    expect(store.getState().drafts.length).toBe(4);
    expect(store.getState().getActiveDraft().draftTitle).toContain("(Salinan)");

    for (const draft of [...store.getState().drafts]) {
      store.getState().deleteDraft(draft.id);
    }
    expect(store.getState().drafts.length).toBe(1);
    expect(store.getState().getActiveDraft().id).toBe(store.getState().activeDraftId);
  });

  it("updates active draft fields and refreshes updatedAt", () => {
    const before = store.getState().getActiveDraft().updatedAt;
    store.getState().updateActiveDraft({ fullName: "Siti Rahmawati", cvLocale: "en" });

    const after = store.getState().getActiveDraft();
    expect(after.fullName).toBe("Siti Rahmawati");
    expect(after.cvLocale).toBe("en");
    expect(after.updatedAt).not.toBe("");
    expect(typeof before).toBe("string");
  });

  it("exports active draft to JSON and imports legacy modern-ats JSON cleanly as Pure Harvard", () => {
    store.getState().updateActiveDraft({ fullName: "Dewi Lestari" });
    const originalId = store.getState().activeDraftId;
    const raw = JSON.parse(store.getState().exportActiveDraftJson()) as Record<string, unknown>;
    raw.templateId = "modern-ats";
    raw.photoDataUrl = "data:image/png;base64,iVBORw0KGgo=";

    const imported = store.getState().importDraftFromJson(JSON.stringify(raw));
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.draftId).not.toBe(originalId);
      const active = store.getState().getActiveDraft();
      expect(active.fullName).toBe("Dewi Lestari");
      expect(active.templateId).toBe("harvard");
    }
  });

  it("rejects malformed JSON or dangerous URL payloads during import", () => {
    const badJson = store.getState().importDraftFromJson("{not valid json");
    expect(badJson.ok).toBe(false);

    const validJson = JSON.parse(store.getState().exportActiveDraftJson()) as Record<
      string,
      unknown
    >;
    const tampered = {
      ...validJson,
      contact: {
        email: "dewi@example.com",
        phone: "08123456789",
        location: "Jakarta",
        linkedin: "javascript:alert(1)",
      },
    };
    const rejected = store.getState().importDraftFromJson(JSON.stringify(tampered));
    expect(rejected.ok).toBe(false);
    if (!rejected.ok) {
      expect(rejected.error.length).toBeGreaterThan(5);
    }
  });

  it("coalesces rapid typing within 600ms, separates field/structural changes, and supports per-draft undo/redo", () => {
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
    timedStore.getState().updateActiveDraft({ fullName: "A" });
    clock += 120;
    timedStore.getState().updateActiveDraft({ fullName: "Ah" });
    clock += 150;
    timedStore.getState().updateActiveDraft({ fullName: "Ahmad" });

    expect(timedStore.getState().canUndo()).toBe(true);
    expect(timedStore.getState().undo()).toBe(true);
    expect(timedStore.getState().getActiveDraft().fullName).toBe("");
    expect(timedStore.getState().canRedo()).toBe(true);

    // Redo restores "Ahmad"
    expect(timedStore.getState().redo()).toBe(true);
    expect(timedStore.getState().getActiveDraft().fullName).toBe("Ahmad");

    // Typing after >600ms pause starts a fresh undo snapshot
    clock += TYPING_COALESCE_MS + 100;
    timedStore.getState().updateActiveDraft({ fullName: "Ahmad Nawawi" });
    expect(timedStore.getState().undo()).toBe(true);
    expect(timedStore.getState().getActiveDraft().fullName).toBe("Ahmad");

    // New edit clears redo stack
    timedStore.getState().updateActiveDraft({ headline: "Backend Engineer" });
    expect(timedStore.getState().canRedo()).toBe(false);

    // Per-draft history isolation: switching drafts does not share undo stack
    const draft1Id = timedStore.getState().activeDraftId;
    const draft2Id = timedStore.getState().createDraft();
    expect(timedStore.getState().canUndo()).toBe(false);
    timedStore.getState().updateActiveDraft({ fullName: "Fika Qoshdina" });
    expect(timedStore.getState().canUndo()).toBe(true);

    timedStore.getState().selectDraft(draft1Id);
    expect(timedStore.getState().getActiveDraft().headline).toBe("Backend Engineer");
    expect(timedStore.getState().canUndo()).toBe(true);

    // Resetting active draft can be recovered via Undo
    timedStore.getState().resetActiveDraftToBlank();
    expect(timedStore.getState().getActiveDraft().fullName).toBe("");
    expect(timedStore.getState().undo()).toBe(true);
    expect(timedStore.getState().getActiveDraft().fullName).toBe("Ahmad");

    timedStore.getState().selectDraft(draft2Id);
    expect(timedStore.getState().getActiveDraft().fullName).toBe("Fika Qoshdina");
  });

  it("caps per-draft undo history at MAX_HISTORY_PER_DRAFT entries", () => {
    let clock = 1_000;
    const cappedStore = createCvStore(
      createAksaraStorage({
        indexedDbFactory: undefined,
        localStorageRef: window.localStorage,
      }),
      { now: () => clock }
    );

    for (let i = 1; i <= MAX_HISTORY_PER_DRAFT + 15; i += 1) {
      clock += TYPING_COALESCE_MS + 50;
      cappedStore.getState().updateActiveDraft({ fullName: `User ${i}` });
    }

    let undoCount = 0;
    while (cappedStore.getState().undo()) {
      undoCount += 1;
    }
    expect(undoCount).toBe(MAX_HISTORY_PER_DRAFT);
  });

  it("reorders CV sections with moveSection, resets with resetSectionOrder, and supports undo/redo", () => {
    expect(getOrderedSectionKeys(store.getState().getActiveDraft())).toEqual([...CV_SECTION_KEYS]);

    // Boundary no-op: moving the first section up does not record history
    store.getState().moveSection("summary", "up");
    expect(store.getState().canUndo()).toBe(false);

    // Move educations up above projects
    store.getState().moveSection("educations", "up");
    expect(getOrderedSectionKeys(store.getState().getActiveDraft())).toEqual([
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
    expect(getOrderedSectionKeys(store.getState().getActiveDraft())).toEqual([...CV_SECTION_KEYS]);

    // Redo re-applies custom section order
    store.getState().redo();
    expect(getOrderedSectionKeys(store.getState().getActiveDraft())[2]).toBe("educations");

    // Reset restores canonical default order
    store.getState().resetSectionOrder();
    expect(getOrderedSectionKeys(store.getState().getActiveDraft())).toEqual([...CV_SECTION_KEYS]);
  });
});
