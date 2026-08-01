// React store แบบ singleton — ถือ QuotivaData + persist อัตโนมัติ (debounce)
import { useSyncExternalStore } from 'react';
import type { QuotivaData } from './types';
import {
  createNewFile,
  openExistingFile,
  parseData,
  persist,
  resumeHandle,
  serialize,
  startFallback,
  supportsFileSystemAccess,
  tryAutoLoad,
  type LoadResult,
  type StorageMode,
} from './persistence';

export type StoreStatus = 'loading' | 'no-file' | 'needs-permission' | 'ready';

interface State {
  status: StoreStatus;
  mode: StorageMode | null;
  handle: FileSystemFileHandle | null;
  data: QuotivaData | null;
  fileName: string | null;
  savedAt: number | null;
  saving: boolean;
  error: string | null;
  rev: number; // เพิ่มทุกครั้งที่ข้อมูลเปลี่ยน เพื่อ trigger re-render
}

let state: State = {
  status: 'loading',
  mode: null,
  handle: null,
  data: null,
  fileName: null,
  savedAt: null,
  saving: false,
  error: null,
  rev: 0,
};

const listeners = new Set<() => void>();
function emit() {
  for (const l of listeners) l();
}
function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  emit();
}

function applyLoad(result: LoadResult) {
  set({
    status: result.needsPermission ? 'needs-permission' : 'ready',
    mode: result.mode,
    handle: result.handle,
    data: result.data,
    fileName: result.handle?.name ?? (result.mode === 'fallback' ? '(เก็บในเบราว์เซอร์)' : null),
    error: null,
    rev: state.rev + 1,
  });
}

// ---- persist (debounce) ----
let saveTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 300);
}
async function saveNow() {
  if (!state.data || !state.mode) return;
  set({ saving: true });
  try {
    await persist(state.mode, state.handle, state.data);
    set({ saving: false, savedAt: Date.now(), error: null });
  } catch (e) {
    set({ saving: false, error: `บันทึกไม่สำเร็จ: ${(e as Error).message}` });
  }
}

export const store = {
  subscribe(cb: () => void) {
    listeners.add(cb);
    return () => listeners.delete(cb);
  },
  getState: () => state,

  async init() {
    if (state.status !== 'loading' && state.data) return;
    try {
      const result = await tryAutoLoad();
      if (!result) {
        set({ status: 'no-file' });
        return;
      }
      applyLoad(result);
    } catch (e) {
      set({ status: 'no-file', error: (e as Error).message });
    }
  },

  async createNew() {
    applyLoad(await createNewFile());
  },
  async openExisting() {
    applyLoad(await openExistingFile());
  },
  async resume() {
    if (!state.handle) return;
    const data = await resumeHandle(state.handle);
    set({ status: 'ready', data, error: null, rev: state.rev + 1 });
  },
  async useFallback() {
    applyLoad(await startFallback());
  },

  /** แก้ข้อมูลแล้ว persist อัตโนมัติ; ฟังก์ชัน mutate จะได้ draft (คือ data ปัจจุบัน) */
  mutate<T>(fn: (data: QuotivaData) => T): T {
    if (!state.data) throw new Error('ยังไม่ได้เปิดไฟล์ข้อมูล');
    const result = fn(state.data);
    set({ rev: state.rev + 1 });
    scheduleSave();
    return result;
  },

  /** Export เป็นไฟล์ .json ให้ผู้ใช้ดาวน์โหลด */
  exportJson(): { blob: Blob; filename: string } {
    if (!state.data) throw new Error('ไม่มีข้อมูล');
    const blob = new Blob([serialize(state.data)], { type: 'application/json' });
    return { blob, filename: `quotiva-backup-${new Date().toISOString().slice(0, 10)}.json` };
  },

  /** Import จากไฟล์ที่ผู้ใช้เลือก (แทนที่ข้อมูลทั้งหมด) */
  async importJson(text: string) {
    const data = parseData(text);
    set({ data, rev: state.rev + 1 });
    await saveNow();
  },

  supportsFile: supportsFileSystemAccess,
};

// ---- React hooks ----
export function useStore(): State {
  return useSyncExternalStore(store.subscribe, store.getState);
}

/** ได้ data ที่การันตีว่ามีค่า (ใช้ในหน้าที่อยู่หลัง guard 'ready') */
export function useData(): QuotivaData {
  const s = useStore();
  if (!s.data) throw new Error('ยังไม่มีข้อมูล');
  return s.data;
}
