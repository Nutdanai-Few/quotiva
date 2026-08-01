import { describe, it, expect } from 'vitest';
import { formatDocNumber } from './docNumber.js';

describe('formatDocNumber', () => {
  const date = new Date('2026-07-30T00:00:00');

  it('รูปแบบ default QT-{YYYYMM}-{SEQ4}', () => {
    const no = formatDocNumber('{PREFIX}-{YYYYMM}-{SEQ4}', { prefix: 'QT', date, seq: 1 });
    expect(no).toBe('QT-202607-0001');
  });

  it('เติม 0 นำหน้าลำดับ 4 หลัก', () => {
    expect(formatDocNumber('{SEQ4}', { prefix: 'QT', date, seq: 123 })).toBe('0123');
    expect(formatDocNumber('{SEQ4}', { prefix: 'QT', date, seq: 12345 })).toBe('12345');
  });

  it('รองรับ token แยก YYYY / MM / SEQ', () => {
    const no = formatDocNumber('{PREFIX}/{YYYY}/{MM}/{SEQ}', { prefix: 'SL', date, seq: 7 });
    expect(no).toBe('SL/2026/07/7');
  });
});
