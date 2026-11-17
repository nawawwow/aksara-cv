import type { StateStorage } from "zustand/middleware";

export type StorageMode = "indexeddb" | "localstorage" | "memory";

export interface AksaraStateStorage extends StateStorage {
  getStorageMode: () => StorageMode;
}

interface StorageOptions {
  dbName?: string;
  storeName?: string;
  localStoragePrefix?: string;
  indexedDbFactory?: IDBFactory | undefined;
  localStorageRef?: Storage | undefined;
}

function getDefaultIndexedDb(): IDBFactory | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    return window.indexedDB;
  } catch {
    return undefined;
  }
}

function getDefaultLocalStorage(): Storage | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

function testLocalStorageUsable(storage: Storage | undefined): storage is Storage {
  if (!storage) return false;
  try {
    const probeKey = "__aksara_probe__";
    storage.setItem(probeKey, "1");
    storage.removeItem(probeKey);
    return true;
  } catch {
    return false;
  }
}

function openDatabase(
  factory: IDBFactory,
  dbName: string,
  storeName: string
): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    try {
      const request = factory.open(dbName, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(storeName)) {
          db.createObjectStore(storeName);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("IndexedDB open failed"));
      request.onblocked = () => reject(new Error("IndexedDB open blocked"));
    } catch (error) {
      reject(error);
    }
  });
}

function runIdbTransaction<T>(
  db: IDBDatabase,
  storeName: string,
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      const req = executor(store);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error("IndexedDB request failed"));
    } catch (error) {
      reject(error);
    }
  });
}

/**
 * Creates a resilient multi-tier StateStorage adapter: IndexedDB -> localStorage -> in-memory Map.
 */
export function createAksaraStorage(options: StorageOptions = {}): AksaraStateStorage {
  const dbName = options.dbName ?? "aksara-cv-db";
  const storeName = options.storeName ?? "kv";
  const prefix = options.localStoragePrefix ?? "aksara-cv:";

  const idbFactory =
    "indexedDbFactory" in options ? options.indexedDbFactory : getDefaultIndexedDb();
  const localStorageRef =
    "localStorageRef" in options ? options.localStorageRef : getDefaultLocalStorage();

  const memoryFallback = new Map<string, string>();
  let mode: StorageMode = idbFactory
    ? "indexeddb"
    : testLocalStorageUsable(localStorageRef)
      ? "localstorage"
      : "memory";

  let dbPromise: Promise<IDBDatabase> | null = null;

  const downgradeFromIdb = () => {
    dbPromise = null;
    mode = testLocalStorageUsable(localStorageRef) ? "localstorage" : "memory";
  };

  const getDb = async (): Promise<IDBDatabase | null> => {
    if (mode !== "indexeddb" || !idbFactory) return null;
    try {
      if (!dbPromise) {
        dbPromise = openDatabase(idbFactory, dbName, storeName);
      }
      return await dbPromise;
    } catch {
      downgradeFromIdb();
      return null;
    }
  };

  const readFallback = (key: string): string | null => {
    if (mode === "localstorage" && localStorageRef) {
      try {
        return localStorageRef.getItem(`${prefix}${key}`);
      } catch {
        mode = "memory";
      }
    }
    return memoryFallback.get(key) ?? null;
  };

  const writeFallback = (key: string, value: string): void => {
    if (mode === "localstorage" && localStorageRef) {
      try {
        localStorageRef.setItem(`${prefix}${key}`, value);
        return;
      } catch {
        mode = "memory";
      }
    }
    memoryFallback.set(key, value);
  };

  const removeFallback = (key: string): void => {
    if (mode === "localstorage" && localStorageRef) {
      try {
        localStorageRef.removeItem(`${prefix}${key}`);
      } catch {
        mode = "memory";
      }
    }
    memoryFallback.delete(key);
  };

  return {
    getStorageMode: () => mode,
    getItem: async (name) => {
      const db = await getDb();
      if (db) {
        try {
          const result = await runIdbTransaction<unknown>(db, storeName, "readonly", (store) =>
            store.get(name)
          );
          return typeof result === "string" ? result : null;
        } catch {
          downgradeFromIdb();
        }
      }
      return readFallback(name);
    },
    setItem: async (name, value) => {
      const db = await getDb();
      if (db) {
        try {
          await runIdbTransaction(db, storeName, "readwrite", (store) => store.put(value, name));
          return;
        } catch {
          downgradeFromIdb();
        }
      }
      writeFallback(name, value);
    },
    removeItem: async (name) => {
      const db = await getDb();
      if (db) {
        try {
          await runIdbTransaction(db, storeName, "readwrite", (store) => store.delete(name));
          return;
        } catch {
          downgradeFromIdb();
        }
      }
      removeFallback(name);
    },
  };
}

export const aksaraStateStorage = createAksaraStorage();
