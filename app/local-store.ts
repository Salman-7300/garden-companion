export const STORAGE_KEY = "garden-companion-state-v3";
export const STORAGE_BACKUP_KEY = "garden-companion-state-v3-backup";
export const PREVIOUS_STORAGE_KEY = "garden-companion-state-v2";
export const PREVIOUS_STORAGE_BACKUP_KEY = "garden-companion-state-v2-backup";
export const STORAGE_VERSION = 3;
export const MAX_PLANTS = 300;
export const MAX_TASKS = 1_200;
export const MAX_JOURNAL_ENTRIES = 500;
export const MAX_IMPORT_BYTES = 50 * 1024 * 1024;

type ImageRecord = { key: string; value: string };
type SnapshotRecord = Record<string, unknown>;

const IMAGE_DB_NAME = "garden-companion-images";
const IMAGE_STORE_NAME = "images";

function canUseIndexedDb() {
  return typeof window !== "undefined" && "indexedDB" in window;
}

function openImageDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!canUseIndexedDb()) {
      reject(new Error("IndexedDB ist in diesem Browser nicht verfügbar."));
      return;
    }
    const request = window.indexedDB.open(IMAGE_DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(IMAGE_STORE_NAME)) request.result.createObjectStore(IMAGE_STORE_NAME, { keyPath: "key" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Bildspeicher konnte nicht geöffnet werden."));
  });
}

async function putImage(key: string, value: string) {
  const db = await openImageDb();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(IMAGE_STORE_NAME, "readwrite");
    transaction.objectStore(IMAGE_STORE_NAME).put({ key, value } satisfies ImageRecord);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("Bild konnte nicht gespeichert werden."));
  });
  db.close();
}

async function getImage(key: string) {
  const db = await openImageDb();
  const value = await new Promise<string | undefined>((resolve, reject) => {
    const request = db.transaction(IMAGE_STORE_NAME, "readonly").objectStore(IMAGE_STORE_NAME).get(key);
    request.onsuccess = () => resolve((request.result as ImageRecord | undefined)?.value);
    request.onerror = () => reject(request.error ?? new Error("Bild konnte nicht geladen werden."));
  });
  db.close();
  return value;
}

export async function deleteStoredImage(key: string) {
  if (!canUseIndexedDb()) return;
  try {
    const db = await openImageDb();
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(IMAGE_STORE_NAME, "readwrite");
      transaction.objectStore(IMAGE_STORE_NAME).delete(key);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("Bild konnte nicht gelöscht werden."));
    });
    db.close();
  } catch {
    // An orphaned local image is harmless and will be replaced on the next save.
  }
}

export async function clearStoredImages() {
  if (!canUseIndexedDb()) return;
  try {
    const db = await openImageDb();
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(IMAGE_STORE_NAME, "readwrite");
      transaction.objectStore(IMAGE_STORE_NAME).clear();
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("Bildspeicher konnte nicht geleert werden."));
    });
    db.close();
  } catch {
    // The text state can still be cleared even if the optional image store fails.
  }
}

async function imageReference(key: string, value: unknown, fallback: string) {
  if (typeof value !== "string" || !value) return fallback;
  if (!value.startsWith("data:image/")) return value;
  try {
    await putImage(key, value);
    return `idb:${key}`;
  } catch {
    // Keep only small images in localStorage when IndexedDB is unavailable.
    return value.length <= 350_000 ? value : fallback;
  }
}

async function imageValue(value: unknown, fallback?: string) {
  if (typeof value !== "string" || !value.startsWith("idb:")) return typeof value === "string" ? value : fallback;
  try {
    return (await getImage(value.slice(4))) ?? fallback;
  } catch {
    return fallback;
  }
}

export type LocalSnapshot = {
  version: number;
  savedAt: string;
  plants: unknown[];
  tasks: unknown[];
  journal: unknown[];
  notifications: boolean;
  location: string;
  theme: "light" | "dark";
  weather: unknown | null;
};

export async function prepareSnapshot(snapshot: LocalSnapshot) {
  const plants = await Promise.all(snapshot.plants.map(async (plant) => {
    const record = { ...((plant ?? {}) as SnapshotRecord) };
    record.image = await imageReference(`plant:${String(record.id ?? "unknown")}`, record.image, "/assets/hero-monstera.png");
    return record;
  }));
  const journal = await Promise.all(snapshot.journal.map(async (entry) => {
    const record = { ...((entry ?? {}) as SnapshotRecord) };
    if (record.image) record.image = await imageReference(`journal:${String(record.id ?? "unknown")}`, record.image, "");
    return record;
  }));
  return { ...snapshot, version: STORAGE_VERSION, savedAt: new Date().toISOString(), plants, journal } satisfies LocalSnapshot;
}

export async function hydrateSnapshot(snapshot: LocalSnapshot) {
  const plants = await Promise.all(snapshot.plants.map(async (plant) => {
    const record = { ...((plant ?? {}) as SnapshotRecord) };
    record.image = await imageValue(record.image, "/assets/hero-monstera.png");
    return record;
  }));
  const journal = await Promise.all(snapshot.journal.map(async (entry) => {
    const record = { ...((entry ?? {}) as SnapshotRecord) };
    if (record.image) record.image = await imageValue(record.image);
    return record;
  }));
  return { ...snapshot, plants, journal } satisfies LocalSnapshot;
}
