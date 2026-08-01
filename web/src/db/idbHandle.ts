// เก็บ FileSystemFileHandle (และ fallback data) ลง IndexedDB ด้วย native API เล็ก ๆ
// FileSystemFileHandle เป็น structured-cloneable → เก็บใน IndexedDB เพื่อ "จำไฟล์" ข้ามเซสชันได้

const DB_NAME = 'quotiva-meta';
const STORE = 'kv';
const KEY_HANDLE = 'fileHandle';
const KEY_FALLBACK = 'fallbackData';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet<T>(key: string): Promise<T | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

async function idbSet(key: string, value: unknown): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(value, key);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => reject(tx.error);
  });
}

async function idbDel(key: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(key);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => reject(tx.error);
  });
}

export const handleStore = {
  get: () => idbGet<FileSystemFileHandle>(KEY_HANDLE),
  set: (h: FileSystemFileHandle) => idbSet(KEY_HANDLE, h),
  clear: () => idbDel(KEY_HANDLE),
};

export const fallbackStore = {
  get: () => idbGet<string>(KEY_FALLBACK),
  set: (json: string) => idbSet(KEY_FALLBACK, json),
};
