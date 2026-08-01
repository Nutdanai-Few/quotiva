import { describe, it, expect } from 'vitest';
import {
  ACCENTS,
  THEME_PREFS,
  parseThemePref,
  parseAccent,
  resolveTheme,
} from './appearance';

describe('parseThemePref', () => {
  it('รับค่าที่ถูกต้อง', () => {
    expect(parseThemePref('light')).toBe('light');
    expect(parseThemePref('dark')).toBe('dark');
    expect(parseThemePref('system')).toBe('system');
  });
  it('fallback เป็น system เมื่อค่าเพี้ยน/ว่าง', () => {
    expect(parseThemePref(null)).toBe('system');
    expect(parseThemePref(undefined)).toBe('system');
    expect(parseThemePref('')).toBe('system');
    expect(parseThemePref('neon')).toBe('system');
  });
});

describe('parseAccent', () => {
  it('รับ accent ที่รู้จักทุกตัว', () => {
    for (const a of ACCENTS) expect(parseAccent(a.value)).toBe(a.value);
  });
  it('fallback เป็น purple เมื่อค่าเพี้ยน/ว่าง', () => {
    expect(parseAccent(null)).toBe('purple');
    expect(parseAccent(undefined)).toBe('purple');
    expect(parseAccent('rainbow')).toBe('purple');
  });
});

describe('resolveTheme', () => {
  it('pref ชัดเจนคืนค่าตรง ๆ ไม่สน OS', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });
  it('system ตามสถานะ OS', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
  });
});

describe('ลิสต์ค่าคงที่', () => {
  it('accent value ไม่ซ้ำ และมีครบ 6 สี', () => {
    const values = ACCENTS.map((a) => a.value);
    expect(new Set(values).size).toBe(values.length);
    expect(values).toHaveLength(6);
  });
  it('purple เป็นตัวแรก (ค่าเริ่มต้น)', () => {
    expect(ACCENTS[0].value).toBe('purple');
  });
  it('มีโหมดครบ 3 แบบ', () => {
    expect(THEME_PREFS.map((p) => p.value)).toEqual(['light', 'dark', 'system']);
  });
});

