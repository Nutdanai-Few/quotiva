import { describe, it, expect } from 'vitest';
import { calcTotals, round2 } from './vat.js';

describe('round2', () => {
  it('ปัดทศนิยม 2 ตำแหน่ง', () => {
    expect(round2(1.005)).toBe(1.01);
    expect(round2(2.675)).toBe(2.68);
    expect(round2(100)).toBe(100);
  });
});

describe('calcTotals — โหมด none (แยก = ไม่คิด VAT)', () => {
  it('ไม่คำนวณ VAT และ grandTotal = net', () => {
    const r = calcTotals(
      [
        { quantity: 2, unitPrice: 100 },
        { quantity: 1, unitPrice: 50, discount: 10 },
      ],
      'none',
      7,
    );
    expect(r.subtotal).toBe(250); // 200 + 50
    expect(r.discountTotal).toBe(10);
    expect(r.net).toBe(240);
    expect(r.vatAmount).toBe(0);
    expect(r.grandTotal).toBe(240);
    expect(r.lineTotals).toEqual([200, 40]);
  });
});

describe('calcTotals — โหมด included (ราคารวม VAT)', () => {
  it('ถอด VAT ออกมาจากราคาที่รวมแล้ว', () => {
    const r = calcTotals([{ quantity: 1, unitPrice: 107 }], 'included', 7);
    expect(r.net).toBe(107);
    expect(r.grandTotal).toBe(107); // grandTotal คงเดิม เพราะราคารวม VAT อยู่แล้ว
    // vat = 107 * 7 / 107 = 7.00
    expect(r.vatAmount).toBe(7);
  });

  it('vatRate = 0 -> ไม่มี VAT แม้ mode included', () => {
    const r = calcTotals([{ quantity: 1, unitPrice: 100 }], 'included', 0);
    expect(r.vatAmount).toBe(0);
    expect(r.grandTotal).toBe(100);
  });
});

describe('calcTotals — edge cases', () => {
  it('รายการว่างได้ทั้งหมดเป็น 0', () => {
    const r = calcTotals([], 'none', 7);
    expect(r).toMatchObject({ subtotal: 0, net: 0, vatAmount: 0, grandTotal: 0 });
  });

  it('จัดการค่าที่ไม่ใช่ตัวเลขเป็น 0', () => {
    const r = calcTotals([{ quantity: NaN as any, unitPrice: 100 }], 'none', 7);
    expect(r.subtotal).toBe(0);
  });
});
