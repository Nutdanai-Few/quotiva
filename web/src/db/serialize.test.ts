import { describe, it, expect } from 'vitest';
import { parseData, serialize } from './serialize';
import { createEmptyData } from './seed';
import { addCustomer } from './operations';

const NOW = new Date('2026-07-30T10:00:00');

describe('serialize / parseData', () => {
  it('round-trip ข้อมูลครบ', () => {
    const data = createEmptyData(NOW);
    addCustomer(data, base('ลูกค้า'), NOW);
    const back = parseData(serialize(data));
    expect(back.customers).toHaveLength(1);
    expect(back.customers[0].name).toBe('ลูกค้า');
    expect(back.counters.customer).toBe(1);
  });

  it('เติม default ให้ field ที่ขาด', () => {
    const back = parseData(JSON.stringify({ version: 1, customers: [] }));
    expect(back.company.name).toContain('บริษัท');
    expect(back.settings.vatMode).toBe('none');
    expect(back.paymentChannels).toHaveLength(2); // default channels
  });

  it('JSON เสีย -> error ภาษาไทย', () => {
    expect(() => parseData('{ไม่ใช่ json')).toThrow('เสียหาย');
  });

  it('ไม่ใช่ object -> error', () => {
    expect(() => parseData('123')).toThrow('ไม่ถูกต้อง');
  });
});

function base(name: string) {
  return {
    name,
    taxId: null,
    address: null,
    contactName: null,
    phone: null,
    email: null,
    note: null,
    isActive: true,
  };
}
