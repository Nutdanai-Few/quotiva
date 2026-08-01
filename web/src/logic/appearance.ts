// การแสดงผล (ธีม) — logic ล้วน ไม่แตะ browser API เพื่อให้ทดสอบได้
// ส่วนที่ผูกกับ browser (localStorage / matchMedia / DOM) อยู่ใน components/ui.tsx

/** โหมดที่ apply จริงบน <html data-theme> */
export type Theme = 'light' | 'dark';
/** ค่าที่ผู้ใช้เลือก — 'system' = ตามการตั้งค่าของ OS */
export type ThemePref = Theme | 'system';
/** สีหลัก (accent) ของระบบ — map กับ [data-accent] ใน styles.css */
export type Accent = 'purple' | 'blue' | 'green' | 'orange' | 'pink' | 'slate';

/** รายการสีหลักที่เลือกได้ (label ไทย + สี swatch สำหรับพรีวิวในหน้าตั้งค่า) */
export const ACCENTS: { value: Accent; label: string; swatch: string }[] = [
  { value: 'purple', label: 'ม่วง', swatch: '#6d4dfa' },
  { value: 'blue', label: 'น้ำเงิน', swatch: '#2f6ad9' },
  { value: 'green', label: 'เขียว', swatch: '#12a074' },
  { value: 'orange', label: 'ส้ม', swatch: '#dd6b20' },
  { value: 'pink', label: 'ชมพู', swatch: '#d6407f' },
  { value: 'slate', label: 'เทา', swatch: '#5b6b8c' },
];

/** ตัวเลือกโหมดการแสดงผล (label ไทย) */
export const THEME_PREFS: { value: ThemePref; label: string; icon: string }[] = [
  { value: 'light', label: 'สว่าง', icon: '☀' },
  { value: 'dark', label: 'มืด', icon: '☾' },
  { value: 'system', label: 'ตามระบบ', icon: '🖥' },
];

export const THEME_KEY = 'quotiva-theme';
export const ACCENT_KEY = 'quotiva-accent';

const ACCENT_VALUES = ACCENTS.map((a) => a.value);

/** แปลงค่าดิบจาก localStorage เป็น ThemePref (default 'system' ถ้าเพี้ยน) */
export function parseThemePref(raw: string | null | undefined): ThemePref {
  return raw === 'light' || raw === 'dark' || raw === 'system' ? raw : 'system';
}

/** แปลงค่าดิบจาก localStorage เป็น Accent (default 'purple' ถ้าเพี้ยน) */
export function parseAccent(raw: string | null | undefined): Accent {
  return ACCENT_VALUES.includes(raw as Accent) ? (raw as Accent) : 'purple';
}

/** resolve ค่าที่ผู้ใช้เลือก + สถานะ OS → โหมดจริงที่ apply */
export function resolveTheme(pref: ThemePref, systemPrefersDark: boolean): Theme {
  if (pref === 'system') return systemPrefersDark ? 'dark' : 'light';
  return pref;
}

