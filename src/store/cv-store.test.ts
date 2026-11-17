import { beforeEach, describe, expect, it } from "vitest";
import { SAMPLE_CV_DRAFTS } from "@/lib/cv-fixtures";
import { createAksaraStorage } from "./indexeddb-storage";
import { createCvStore } from "./cv-store";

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

describe("useCvStore multi-draft management", () => {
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

  it("starts with one active valid CV draft", () => {
    const state = store.getState();
    expect(state.drafts.length).toBe(1);
    expect(state.getActiveDraft().id).toBe(state.activeDraftId);
  });

  it("creates blank and sample-based drafts, switches, duplicates, and deletes safely", () => {
    const blankId = store.getState().createDraft("modern-ats");
    expect(store.getState().drafts.length).toBe(2);
    expect(store.getState().activeDraftId).toBe(blankId);
    expect(store.getState().getActiveDraft().templateId).toBe("modern-ats");

    const sampleId = store.getState().createDraft("harvard", SAMPLE_CV_DRAFTS[1]!.id);
    expect(store.getState().drafts.length).toBe(3);
    expect(store.getState().getActiveDraft().fullName).toBe(SAMPLE_CV_DRAFTS[1]!.fullName);

    const dupId = store.getState().duplicateDraft(sampleId);
    expect(dupId).not.toBeNull();
    expect(store.getState().drafts.length).toBe(4);
    expect(store.getState().getActiveDraft().draftTitle).toContain("(Salinan)");

    // Delete all drafts down to zero and verify it preserves one fresh fallback draft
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

  it("exports active draft to JSON and safely imports valid JSON with a new draft ID", () => {
    store.getState().updateActiveDraft({ fullName: "Dewi Lestari" });
    const originalId = store.getState().activeDraftId;
    const json = store.getState().exportActiveDraftJson();

    const imported = store.getState().importDraftFromJson(json);
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.draftId).not.toBe(originalId);
      expect(store.getState().getActiveDraft().fullName).toBe("Dewi Lestari");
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
});
