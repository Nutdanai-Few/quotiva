import { describe, it, expect } from 'vitest';
import {
  companySchema,
  settingsSchema,
  customerSchema,
  productSchema,
  paymentChannelSchema,
  quotationSchema,
  convertSchema,
} from './validators';

describe('validators', () => {
  it('company: ต้องมีชื่อ, อีเมลว่างได้', () => {
    expect(companySchema.safeParse({ name: 'ก' }).success).toBe(true);
    expect(companySchema.safeParse({ name: '' }).success).toBe(false);
    expect(companySchema.safeParse({ name: 'ก', email: '' }).success).toBe(true);
    expect(companySchema.safeParse({ name: 'ก', email: 'ไม่ใช่อีเมล' }).success).toBe(false);
  });

  it('settings: coerce ตัวเลข + จำกัดช่วง', () => {
    const r = settingsSchema.safeParse({
      vatRate: '7',
      vatMode: 'included',
      quotationPrefix: 'QT',
      quotationNoFormat: '{PREFIX}-{SEQ4}',
      quotationValidDays: '30',
      currency: 'THB',
    });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.vatRate).toBe(7);
    expect(settingsSchema.safeParse({ vatRate: 200, vatMode: 'none', quotationPrefix: 'Q', quotationNoFormat: 'x', quotationValidDays: 1, currency: 'THB' }).success).toBe(false);
  });

  it('customer & product', () => {
    expect(customerSchema.safeParse({ name: 'ลูกค้า' }).success).toBe(true);
    expect(customerSchema.safeParse({ name: '' }).success).toBe(false);
    const p = productSchema.safeParse({ name: 'x', unitPrice: '100' });
    expect(p.success).toBe(true);
    if (p.success) expect(p.data.unitPrice).toBe(100);
    expect(productSchema.safeParse({ name: 'x', unitPrice: -1 }).success).toBe(false);
  });

  it('paymentChannel: type ต้องเป็น cash/transfer', () => {
    expect(paymentChannelSchema.safeParse({ name: 'สด', type: 'cash' }).success).toBe(true);
    expect(paymentChannelSchema.safeParse({ name: 'x', type: 'bitcoin' }).success).toBe(false);
  });

  it('quotation: ต้องมีลูกค้า + อย่างน้อย 1 รายการ', () => {
    const ok = quotationSchema.safeParse({
      customerId: 1,
      items: [{ description: 'ก', quantity: 1, unitPrice: 10 }],
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.items[0].unit).toBe('หน่วย'); // default
      expect(ok.data.items[0].discount).toBe(0);
    }
    expect(quotationSchema.safeParse({ customerId: 1, items: [] }).success).toBe(false);
    expect(quotationSchema.safeParse({ customerId: 1, items: [{ description: 'ก', quantity: 0, unitPrice: 10 }] }).success).toBe(false);
  });

  it('convert: ต้องมี payment อย่างน้อย 1 + amount > 0', () => {
    expect(convertSchema.safeParse({ payments: [{ paymentChannelId: 1, amount: 100 }] }).success).toBe(true);
    expect(convertSchema.safeParse({ payments: [] }).success).toBe(false);
    expect(convertSchema.safeParse({ payments: [{ paymentChannelId: 1, amount: 0 }] }).success).toBe(false);
  });
});
