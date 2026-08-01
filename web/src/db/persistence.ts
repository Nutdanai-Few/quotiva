// ชั้นเก็บข้อมูลถาวร: File System Access API (หลัก) + IndexedDB (fallback)
import { createEmptyData } from './seed';
import type { QuotivaData } from './types';
import { handleStore, fallbackStore } from './idbHandle';
import { parseData, serialize } from './serialize';

export { parseData, serialize } from './serialize';

export type StorageMode = 'file' | 'fallback';

export function supportsFileSystemAccess(): boolean {
  return typeof window !== 'undefined' && 'showSaveFilePicker' in window;
}

async function ensurePermission(
  handle: FileSystemFileHandle,
  mode: 'read' | 'readwrite',
): Promise<boolean> {
  // @ts-expect-error — queryPermission ยังไม่อยู่ใน lib.dom มาตรฐาน
  const q = await handle.queryPermission({ mode });
  if (q === 'granted') return true;
  // @ts-expect-error — requestPermission เช่นกัน
  const r = await handle.requestPermission({ mode });
  return r === 'granted';
}

export interface LoadResult {
  mode: StorageMode;
  data: QuotivaData;
  handle: FileSystemFileHandle | null;
  needsPermission?: boolean; // true = มี handle เดิมแต่ยังไม่ได้สิทธิ์ (ต้องให้ผู้ใช้กดปุ่ม)
}

/** พยายามโหลดข้อมูลตอนเปิดแอป: จำไฟล์เดิม หรือ fallback */
export async function tryAutoLoad(): Promise<LoadResult | null> {
  if (supportsFileSystemAccess()) {
    const handle = await handleStore.get();
    if (!handle) return null; // ยังไม่เคยเลือกไฟล์
    // queryPermission แบบไม่ prompt ก่อน — ถ้าไม่ granted ต้องรอ user gesture
    // @ts-expect-error
    const perm = await handle.queryPermission({ mode: 'readwrite' });
    if (perm !== 'granted') {
      return { mode: 'file', data: createEmptyData(), handle, needsPermission: true };
    }
    const data = await readHandle(handle);
    return { mode: 'file', data, handle };
  }
  // fallback: IndexedDB
  const json = await fallbackStore.get();
  if (!json) return null;
  return { mode: 'fallback', data: parseData(json), handle: null };
}

async function readHandle(handle: FileSystemFileHandle): Promise<QuotivaData> {
  const file = await handle.getFile();
  const text = await file.text();
  return text.trim() ? parseData(text) : createEmptyData();
}

/** ผู้ใช้กดยืนยันสิทธิ์ไฟล์เดิม (ต้องเรียกจาก user gesture) */
export async function resumeHandle(handle: FileSystemFileHandle): Promise<QuotivaData> {
  const ok = await ensurePermission(handle, 'readwrite');
  if (!ok) throw new Error('ไม่ได้รับสิทธิ์เข้าถึงไฟล์');
  return readHandle(handle);
}

/** สร้างไฟล์เก็บข้อมูลใหม่ (Save As) */
export async function createNewFile(now: Date = new Date()): Promise<LoadResult> {
  const handle = await window.showSaveFilePicker({
    suggestedName: 'quotiva-data.json',
    types: [{ description: 'Quotiva data', accept: { 'application/json': ['.json'] } }],
  });
  const data = createEmptyData(now);
  await writeFile(handle, data);
  await handleStore.set(handle);
  return { mode: 'file', data, handle };
}

/** เปิดไฟล์ข้อมูลที่มีอยู่ */
export async function openExistingFile(): Promise<LoadResult> {
  const [handle] = await window.showOpenFilePicker({
    types: [{ description: 'Quotiva data', accept: { 'application/json': ['.json'] } }],
    multiple: false,
  });
  const ok = await ensurePermission(handle, 'readwrite');
  if (!ok) throw new Error('ไม่ได้รับสิทธิ์เข้าถึงไฟล์');
  const data = await readHandle(handle);
  await handleStore.set(handle);
  return { mode: 'file', data, handle };
}

async function writeFile(handle: FileSystemFileHandle, data: QuotivaData): Promise<void> {
  // @ts-expect-error createWritable ยังไม่อยู่ใน lib.dom
  const writable = await handle.createWritable();
  await writable.write(serialize(data));
  await writable.close();
}

/** บันทึกข้อมูลตามโหมด */
export async function persist(
  mode: StorageMode,
  handle: FileSystemFileHandle | null,
  data: QuotivaData,
): Promise<void> {
  if (mode === 'file' && handle) {
    await writeFile(handle, data);
  } else {
    await fallbackStore.set(serialize(data));
  }
}

/** เริ่มใช้งานแบบ fallback (เบราว์เซอร์ไม่รองรับ FS Access) */
export async function startFallback(now: Date = new Date()): Promise<LoadResult> {
  const data = createEmptyData(now);
  await fallbackStore.set(serialize(data));
  return { mode: 'fallback', data, handle: null };
}
