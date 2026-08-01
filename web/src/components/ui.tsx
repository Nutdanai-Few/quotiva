import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  ACCENT_KEY,
  THEME_KEY,
  parseAccent,
  parseThemePref,
  resolveTheme,
  type Accent,
  type Theme,
  type ThemePref,
} from '../logic/appearance';

export type { Accent, Theme, ThemePref };

// ---- Appearance (theme mode + accent color) ----
function systemPrefersDark(): boolean {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch {
    return false;
  }
}
function getInitialThemePref(): ThemePref {
  try {
    return parseThemePref(localStorage.getItem(THEME_KEY));
  } catch {
    return 'system';
  }
}
function getInitialAccent(): Accent {
  try {
    return parseAccent(localStorage.getItem(ACCENT_KEY));
  } catch {
    return 'purple';
  }
}

interface ThemeApi {
  /** โหมดจริงที่ apply อยู่ (light/dark) — ใช้แสดงไอคอน */
  theme: Theme;
  /** ค่าที่ผู้ใช้เลือก (light/dark/system) */
  themePref: ThemePref;
  setThemePref: (p: ThemePref) => void;
  /** สลับ light↔dark แบบชัดเจน (สำหรับปุ่มลัดที่ topbar/Welcome) */
  toggle: () => void;
  accent: Accent;
  setAccent: (a: Accent) => void;
}
const ThemeCtx = createContext<ThemeApi | null>(null);

/** จำค่าธีม/สีหลักใน localStorage + ตั้ง data-theme / data-accent บน <html> (ใช้ร่วมกันทั้งแอป) */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [themePref, setThemePref] = useState<ThemePref>(getInitialThemePref);
  const [accent, setAccent] = useState<Accent>(getInitialAccent);
  const [sysDark, setSysDark] = useState<boolean>(systemPrefersDark);

  // ฟังการเปลี่ยนโหมดสว่าง/มืดของ OS (มีผลเฉพาะโหมด 'system')
  useEffect(() => {
    let mq: MediaQueryList;
    try {
      mq = window.matchMedia('(prefers-color-scheme: dark)');
    } catch {
      return;
    }
    const onChange = (e: MediaQueryListEvent) => setSysDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const theme = resolveTheme(themePref, sysDark);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  useEffect(() => {
    try {
      localStorage.setItem(THEME_KEY, themePref);
    } catch {
      /* ignore */
    }
  }, [themePref]);
  useEffect(() => {
    document.documentElement.dataset.accent = accent;
    try {
      localStorage.setItem(ACCENT_KEY, accent);
    } catch {
      /* ignore */
    }
  }, [accent]);

  const toggle = useCallback(() => {
    setThemePref(resolveTheme(themePref, sysDark) === 'dark' ? 'light' : 'dark');
  }, [themePref, sysDark]);

  const value = useMemo<ThemeApi>(
    () => ({ theme, themePref, setThemePref, toggle, accent, setAccent }),
    [theme, themePref, toggle, accent],
  );
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}

export function useTheme(): ThemeApi {
  const ctx = useContext(ThemeCtx);
  if (!ctx) throw new Error('useTheme ต้องใช้ภายใน <ThemeProvider>');
  return ctx;
}

export const baht = (n: unknown) =>
  Number(n || 0).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const dateTh = (d: string | Date) =>
  new Date(d).toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric' });

export const dateThLong = (d: string | Date) =>
  new Date(d).toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' });

export const timeTh = (d: string | Date) =>
  new Date(d).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });

/** วันที่ท้องถิ่นเป็น YYYY-MM-DD (ไม่แปลงเป็น UTC — กัน off-by-one ในโซนเวลา +7) */
export const isoDate = (d: Date = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** คำทักทายตามช่วงเวลาของวัน */
export function greeting(now: Date = new Date()): string {
  const h = now.getHours();
  if (h < 12) return 'สวัสดีตอนเช้า';
  if (h < 17) return 'สวัสดีตอนบ่าย';
  return 'สวัสดีตอนเย็น';
}

/** ตัวอักษรแรกของชื่อ (สำหรับ avatar วงกลม) */
export const initial = (name: string) => (name.trim()[0] ?? '?').toUpperCase();

/** ป้ายช่องทางรับเงิน (สี + ข้อความ) — รองรับแบ่งจ่ายหลายช่องทาง */
export function ChannelBadges({
  payments,
  chan,
  short = false,
}: {
  payments: { paymentChannelId: number }[];
  chan: Map<number, { name: string; type: 'cash' | 'transfer' }>;
  short?: boolean;
}) {
  const seen = new Map<number, { name: string; type: 'cash' | 'transfer' }>();
  for (const p of payments) {
    const c = chan.get(p.paymentChannelId);
    if (c && !seen.has(p.paymentChannelId)) seen.set(p.paymentChannelId, c);
  }
  const list = [...seen.values()];
  if (list.length === 0) return <span className="muted">—</span>;
  return (
    <span className="chan-group">
      {list.map((c, i) => (
        <span key={i} className={'chan ' + c.type}>
          {short ? (c.type === 'cash' ? 'สด' : 'โอน') : c.name}
        </span>
      ))}
    </span>
  );
}

// ---- Toast ----
interface ToastMsg {
  id: number;
  text: string;
  error: boolean;
}
const ToastCtx = createContext<(text: string, error?: boolean) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

let toastId = 0;
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMsg[]>([]);
  const push = useCallback((text: string, error = false) => {
    const id = ++toastId;
    setToasts((t) => [...t, { id, text, error }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2800);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      {toasts.map((t) => (
        <div key={t.id} className={'toast show' + (t.error ? ' error' : '')}>
          {t.text}
        </div>
      ))}
    </ToastCtx.Provider>
  );
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
