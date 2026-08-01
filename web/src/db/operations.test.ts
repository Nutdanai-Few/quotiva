import { describe, it, expect, beforeEach } from 'vitest';
import { createEmptyData } from './seed';
import {
  DomainError,
  addCustomer,
  updateCustomer,
  deleteCustomer,
  addProduct,
  updateProduct,
  deleteProduct,
  addPaymentChannel,
  updatePaymentChannel,
  deletePaymentChannel,
  createQuotation,
  updateQuotation,
  deleteQuotation,
  convertToSale,
  createDirectSale,
  summarizeSales,
  salesCsv,
  salesExcel,
  topCustomers,
  dailySalesSeries,
  addManualEntry,
  deleteManualEntry,
  setDailyOpening,
  getDailyOpening,
  cashReconciliation,
} from './operations';
import type { QuotivaData } from './types';

const NOW = new Date('2026-07-30T10:00:00');
let data: QuotivaData;

beforeEach(() => {
  data = createEmptyData(NOW);
});

function sampleItems() {
  return [
    { description: 'สินค้า A', unit: 'ชิ้น', quantity: 2, unitPrice: 100 },
    { description: 'สินค้า B', unit: 'ชิ้น', quantity: 1, unitPrice: 50, discount: 10 },
  ];
}

describe('seed', () => {
  it('มีช่องทางเงินสด/เงินโอนตั้งต้น + counter ถูกต้อง', () => {
    expect(data.paymentChannels.map((c) => c.type)).toEqual(['cash', 'transfer']);
    expect(data.counters.paymentChannel).toBe(2);
  });
});

describe('customers CRUD', () => {
  it('เพิ่ม/แก้/ลบ ได้ และ id เพิ่มอัตโนมัติ', () => {
    const c1 = addCustomer(data, base({ name: 'ลูกค้า 1' }), NOW);
    const c2 = addCustomer(data, base({ name: 'ลูกค้า 2' }), NOW);
    expect([c1.id, c2.id]).toEqual([1, 2]);
    updateCustomer(data, c1.id, { name: 'แก้ชื่อ' }, NOW);
    expect(data.customers.find((x) => x.id === c1.id)!.name).toBe('แก้ชื่อ');
    deleteCustomer(data, c2.id);
    expect(data.customers).toHaveLength(1);
  });

  it('แก้ลูกค้าที่ไม่มี -> DomainError', () => {
    expect(() => updateCustomer(data, 999, { name: 'x' })).toThrow(DomainError);
  });

  it('ลบลูกค้าที่มีใบเสนอราคาอ้างอิงไม่ได้', () => {
    const c = addCustomer(data, base({ name: 'ลูกค้า' }), NOW);
    createQuotation(data, { customerId: c.id, items: sampleItems() }, NOW);
    expect(() => deleteCustomer(data, c.id)).toThrow('ลบไม่ได้');
  });
});

describe('products & payment channels', () => {
  it('product CRUD', () => {
    const p = addProduct(data, { name: 'บริการ', unit: 'งาน', unitPrice: 500, vatApplicable: true, isActive: true }, NOW);
    updateProduct(data, p.id, { unitPrice: 600 }, NOW);
    expect(data.products[0].unitPrice).toBe(600);
    deleteProduct(data, p.id);
    expect(data.products).toHaveLength(0);
    expect(() => updateProduct(data, 1, {})).toThrow(DomainError);
  });

  it('payment channel เพิ่ม/แก้/ลบ + กันลบเมื่อถูกใช้', () => {
    const ch = addPaymentChannel(data, { name: 'พร้อมเพย์', type: 'transfer' }, NOW);
    expect(ch.id).toBe(3);
    updatePaymentChannel(data, ch.id, { name: 'PromptPay' }, NOW);
    expect(data.paymentChannels.find((c) => c.id === 3)!.name).toBe('PromptPay');
    deletePaymentChannel(data, ch.id);
    expect(data.paymentChannels).toHaveLength(2);
    expect(() => updatePaymentChannel(data, 999, {})).toThrow(DomainError);
  });
});

describe('createQuotation', () => {
  it('ออกเลขที่ QT-202607-0001 และคำนวณยอด (mode none)', () => {
    const q = createQuotation(data, { customerId: 1, items: sampleItems() }, NOW);
    expect(q.quotationNo).toBe('QT-202607-0001');
    expect(q.subtotal).toBe(250);
    expect(q.discountTotal).toBe(10);
    expect(q.grandTotal).toBe(240);
    expect(q.vatAmount).toBe(0);
    expect(q.status).toBe('draft');
    // expireDate = issue + 30 วัน
    expect(q.expireDate.slice(0, 10)).toBe('2026-08-29');
  });

  it('เลขที่ +1 ไม่ซ้ำเมื่อออกหลายใบ', () => {
    const a = createQuotation(data, { customerId: 1, items: sampleItems() }, NOW);
    const b = createQuotation(data, { customerId: 1, items: sampleItems() }, NOW);
    expect(a.quotationNo).toBe('QT-202607-0001');
    expect(b.quotationNo).toBe('QT-202607-0002');
    expect(data.counters.quotationRunningSeq).toBe(2);
  });

  it('เก็บ imageDataUrl ต่อรายการ และ default เป็น null เมื่อไม่ส่ง', () => {
    const dataUrl = 'data:image/png;base64,iVBORw0KGgo=';
    const q = createQuotation(
      data,
      {
        customerId: 1,
        items: [
          { description: 'มีรูป', unit: 'ชิ้น', quantity: 1, unitPrice: 100, imageDataUrl: dataUrl },
          { description: 'ไม่มีรูป', unit: 'ชิ้น', quantity: 1, unitPrice: 50 },
        ],
      },
      NOW,
    );
    expect(q.items[0].imageDataUrl).toBe(dataUrl);
    expect(q.items[1].imageDataUrl).toBeNull();
  });

  it('updateQuotation คงรูปที่ส่งเข้ามาใหม่', () => {
    const dataUrl = 'data:image/png;base64,AAAA';
    const q = createQuotation(data, { customerId: 1, items: sampleItems() }, NOW);
    const u = updateQuotation(
      data,
      q.id,
      { customerId: 1, items: [{ description: 'แก้', unit: 'ชิ้น', quantity: 1, unitPrice: 10, imageDataUrl: dataUrl }] },
      NOW,
    );
    expect(u.items[0].imageDataUrl).toBe(dataUrl);
  });

  it('override vatMode=included ถอด VAT', () => {
    const q = createQuotation(
      data,
      { customerId: 1, vatMode: 'included', vatRate: 7, items: [{ description: 'x', unit: 'ชิ้น', quantity: 1, unitPrice: 107 }] },
      NOW,
    );
    expect(q.grandTotal).toBe(107);
    expect(q.vatAmount).toBe(7);
  });
});

describe('updateQuotation', () => {
  it('คงเลขที่เดิม คำนวณใหม่', () => {
    const q = createQuotation(data, { customerId: 1, items: sampleItems() }, NOW);
    const u = updateQuotation(
      data,
      q.id,
      { customerId: 2, items: [{ description: 'ใหม่', unit: 'ชิ้น', quantity: 1, unitPrice: 999 }] },
      NOW,
    );
    expect(u.quotationNo).toBe(q.quotationNo);
    expect(u.customerId).toBe(2);
    expect(u.grandTotal).toBe(999);
  });

  it('แก้ไม่ได้ถ้า converted แล้ว', () => {
    const q = createQuotation(data, { customerId: 1, items: sampleItems() }, NOW);
    convertToSale(data, q.id, { payments: [{ paymentChannelId: 1, amount: 240 }] }, NOW);
    expect(() =>
      updateQuotation(data, q.id, { customerId: 1, items: sampleItems() }, NOW),
    ).toThrow('แก้ไขไม่ได้');
  });

  it('แก้ใบที่ไม่มี -> DomainError', () => {
    expect(() => updateQuotation(data, 999, { customerId: 1, items: sampleItems() })).toThrow(DomainError);
  });

  it('deleteQuotation ลบได้', () => {
    const q = createQuotation(data, { customerId: 1, items: sampleItems() }, NOW);
    deleteQuotation(data, q.id);
    expect(data.quotations).toHaveLength(0);
  });
});

describe('convertToSale', () => {
  it('แปลงสำเร็จเมื่อยอดชำระตรง -> quotation = converted, ออกเลข SL', () => {
    const q = createQuotation(data, { customerId: 1, items: sampleItems() }, NOW);
    const sale = convertToSale(data, q.id, { payments: [{ paymentChannelId: 1, amount: 240 }] }, NOW);
    expect(sale.saleNo).toBe('SL-202607-0001');
    expect(sale.grandTotal).toBe(240);
    expect(data.quotations.find((x) => x.id === q.id)!.status).toBe('converted');
  });

  it('reject เมื่อยอดชำระไม่ตรงยอดบิล', () => {
    const q = createQuotation(data, { customerId: 1, items: sampleItems() }, NOW);
    expect(() =>
      convertToSale(data, q.id, { payments: [{ paymentChannelId: 1, amount: 200 }] }, NOW),
    ).toThrow('ต้องเท่ากับยอดบิล');
  });

  it('reject เมื่อแปลงซ้ำ', () => {
    const q = createQuotation(data, { customerId: 1, items: sampleItems() }, NOW);
    convertToSale(data, q.id, { payments: [{ paymentChannelId: 1, amount: 240 }] }, NOW);
    expect(() =>
      convertToSale(data, q.id, { payments: [{ paymentChannelId: 1, amount: 240 }] }, NOW),
    ).toThrow('ถูกแปลงเป็นการขายแล้ว');
  });

  it('แปลงใบที่ไม่มี -> DomainError', () => {
    expect(() => convertToSale(data, 999, { payments: [{ paymentChannelId: 1, amount: 1 }] })).toThrow(DomainError);
  });

  it('แบ่งชำระหลายช่องทาง', () => {
    const q = createQuotation(data, { customerId: 1, items: sampleItems() }, NOW);
    const sale = convertToSale(
      data,
      q.id,
      { payments: [{ paymentChannelId: 1, amount: 100 }, { paymentChannelId: 2, amount: 140 }] },
      NOW,
    );
    expect(sale.payments).toHaveLength(2);
  });
});

describe('createDirectSale', () => {
  it('ขายตรงไม่ผ่านใบเสนอราคา', () => {
    const sale = createDirectSale(
      data,
      { customerId: 1, items: sampleItems(), payments: [{ paymentChannelId: 1, amount: 240 }] },
      NOW,
    );
    expect(sale.quotationId).toBeNull();
    expect(sale.saleNo).toBe('SL-202607-0001');
  });
});

describe('reports', () => {
  beforeEach(() => {
    const q1 = createQuotation(data, { customerId: 1, items: sampleItems() }, NOW);
    convertToSale(data, q1.id, { payments: [{ paymentChannelId: 1, amount: 240 }] }, NOW);
    createDirectSale(
      data,
      { customerId: 1, items: [{ description: 'x', unit: 'ชิ้น', quantity: 1, unitPrice: 500 }], payments: [{ paymentChannelId: 2, amount: 500 }] },
      NOW,
    );
  });

  it('summarize รวมยอด + แยก cash/transfer', () => {
    const r = summarizeSales(data, '2026-07-30', '2026-07-30');
    expect(r.billCount).toBe(2);
    expect(r.cash).toBe(240);
    expect(r.transfer).toBe(500);
    expect(r.grandTotal).toBe(740);
  });

  it('กรองตามช่องทาง', () => {
    const r = summarizeSales(data, '2026-07-30', '2026-07-30', 'transfer');
    expect(r.sales).toHaveLength(1);
    expect(r.sales[0].grandTotal).toBe(500);
  });

  it('นอกช่วงวันที่ไม่นับ', () => {
    const r = summarizeSales(data, '2026-08-01', '2026-08-31');
    expect(r.billCount).toBe(0);
  });

  it('salesCsv มี header + BOM + แถวข้อมูล', () => {
    const csv = salesCsv(data, '2026-07-30', '2026-07-30');
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv).toContain('เลขที่บิล');
    expect(csv).toContain('SL-202607-0001');
  });
});

describe('topCustomers & dailySalesSeries', () => {
  const D29 = new Date('2026-07-29T09:00:00');
  const D30 = new Date('2026-07-30T15:00:00');
  beforeEach(() => {
    // ลูกค้า 1: 2 บิล (เงินสด 240 + เงินโอน 500) วันที่ 30
    const q = createQuotation(data, { customerId: 1, items: sampleItems() }, D30);
    convertToSale(data, q.id, { payments: [{ paymentChannelId: 1, amount: 240 }] }, D30);
    createDirectSale(
      data,
      { customerId: 1, items: [{ description: 'x', unit: 'ชิ้น', quantity: 1, unitPrice: 500 }], payments: [{ paymentChannelId: 2, amount: 500 }] },
      D30,
    );
    // ลูกค้า 2: 1 บิลใหญ่ (เงินโอน 1000) วันที่ 29
    createDirectSale(
      data,
      { customerId: 2, items: [{ description: 'y', unit: 'ชิ้น', quantity: 1, unitPrice: 1000 }], payments: [{ paymentChannelId: 2, amount: 1000 }] },
      D29,
    );
  });

  it('topCustomers เรียงจากยอดมากไปน้อย + นับบิล + บิลล่าสุด', () => {
    const rows = topCustomers(data, '2026-07-01', '2026-07-31');
    expect(rows).toHaveLength(2);
    expect(rows[0].customerId).toBe(2); // 1000 มากสุด
    expect(rows[0].total).toBe(1000);
    expect(rows[0].billCount).toBe(1);
    expect(rows[1].customerId).toBe(1); // 740
    expect(rows[1].total).toBe(740);
    expect(rows[1].billCount).toBe(2);
    expect(rows[1].lastDate.slice(0, 10)).toBe('2026-07-30');
  });

  it('topCustomers จำกัดจำนวนด้วย limit', () => {
    expect(topCustomers(data, '2026-07-01', '2026-07-31', 1)).toHaveLength(1);
  });

  it('topCustomers เคารพช่วงวันที่', () => {
    const rows = topCustomers(data, '2026-07-30', '2026-07-30');
    expect(rows).toHaveLength(1);
    expect(rows[0].customerId).toBe(1);
  });

  it('dailySalesSeries แยกวัน + เงินสด/โอน เรียงตามวันที่', () => {
    const series = dailySalesSeries(data, '2026-07-01', '2026-07-31');
    expect(series.map((d) => d.date)).toEqual(['2026-07-29', '2026-07-30']);
    expect(series[0]).toMatchObject({ cash: 0, transfer: 1000, total: 1000 });
    expect(series[1]).toMatchObject({ cash: 240, transfer: 500, total: 740 });
  });

  it('dailySalesSeries ว่างเมื่อไม่มีบิลในช่วง', () => {
    expect(dailySalesSeries(data, '2026-06-01', '2026-06-30')).toEqual([]);
  });
});

describe('manual entries + เงินสดตั้งต้น', () => {
  it('addManualEntry รายรับสด -> เพิ่ม cash + grandTotal', () => {
    addManualEntry(data, { date: '2026-07-30', kind: 'income', channelType: 'cash', amount: 100 }, NOW);
    const r = summarizeSales(data, '2026-07-30', '2026-07-30');
    expect(r.cash).toBe(100);
    expect(r.grandTotal).toBe(100);
    expect(r.manualIncome).toBe(100);
    expect(r.billCount).toBe(0); // ไม่นับเป็นบิล
  });

  it('รายจ่ายโอน -> หักออกจาก transfer + grandTotal', () => {
    addManualEntry(data, { date: '2026-07-30', kind: 'income', channelType: 'cash', amount: 100 }, NOW);
    addManualEntry(data, { date: '2026-07-30', kind: 'expense', channelType: 'transfer', amount: 40 }, NOW);
    const r = summarizeSales(data, '2026-07-30', '2026-07-30');
    expect(r.cash).toBe(100);
    expect(r.transfer).toBe(-40);
    expect(r.grandTotal).toBe(60);
    expect(r.manualExpense).toBe(40);
  });

  it('amount <= 0 -> DomainError', () => {
    expect(() => addManualEntry(data, { date: '2026-07-30', kind: 'income', channelType: 'cash', amount: 0 })).toThrow(DomainError);
  });

  it('deleteManualEntry ลบได้', () => {
    const m = addManualEntry(data, { date: '2026-07-30', kind: 'income', channelType: 'cash', amount: 50 }, NOW);
    expect(data.manualEntries).toHaveLength(1);
    deleteManualEntry(data, m.id);
    expect(data.manualEntries).toHaveLength(0);
  });

  it('manual นอกช่วงวันที่ไม่นับ', () => {
    addManualEntry(data, { date: '2026-08-05', kind: 'income', channelType: 'cash', amount: 100 }, NOW);
    expect(summarizeSales(data, '2026-07-01', '2026-07-31').grandTotal).toBe(0);
  });

  it('setDailyOpening/getDailyOpening — สร้างแล้วแก้ค่าเดิม', () => {
    setDailyOpening(data, '2026-07-30', 10);
    expect(getDailyOpening(data, '2026-07-30')).toBe(10);
    setDailyOpening(data, '2026-07-30', 25);
    expect(data.dailyOpenings).toHaveLength(1);
    expect(getDailyOpening(data, '2026-07-30')).toBe(25);
    expect(getDailyOpening(data, '2026-07-29')).toBe(0);
  });

  it('cashReconciliation = ตั้งต้น + ขายสด + รายรับสด − รายจ่ายสด', () => {
    setDailyOpening(data, '2026-07-30', 10);
    // ขายเงินสด 240
    createDirectSale(
      data,
      { customerId: 1, items: [{ description: 'x', unit: 'ชิ้น', quantity: 1, unitPrice: 240 }], payments: [{ paymentChannelId: 1, amount: 240 }] },
      NOW,
    );
    addManualEntry(data, { date: '2026-07-30', kind: 'income', channelType: 'cash', amount: 100 }, NOW);
    addManualEntry(data, { date: '2026-07-30', kind: 'expense', channelType: 'cash', amount: 30 }, NOW);
    // รายการโอนไม่กระทบเงินสด
    addManualEntry(data, { date: '2026-07-30', kind: 'income', channelType: 'transfer', amount: 999 }, NOW);
    const rec = cashReconciliation(data, '2026-07-30');
    expect(rec.opening).toBe(10);
    expect(rec.cashSales).toBe(240);
    expect(rec.cashIncome).toBe(100);
    expect(rec.cashExpense).toBe(30);
    expect(rec.ending).toBe(320); // 10 + 240 + 100 − 30
  });

  it('dailySalesSeries รวม manual เข้าแต่ละวัน', () => {
    createDirectSale(
      data,
      { customerId: 1, items: [{ description: 'x', unit: 'ชิ้น', quantity: 1, unitPrice: 500 }], payments: [{ paymentChannelId: 2, amount: 500 }] },
      NOW,
    );
    addManualEntry(data, { date: '2026-07-30', kind: 'income', channelType: 'cash', amount: 100 }, NOW);
    const series = dailySalesSeries(data, '2026-07-30', '2026-07-30');
    expect(series).toHaveLength(1);
    expect(series[0]).toMatchObject({ cash: 100, transfer: 500, total: 600 });
  });

  it('salesExcel มี BOM + header + แถวรายรับ + ยอดรวมสุทธิ', () => {
    createDirectSale(
      data,
      { customerId: 1, items: [{ description: 'x', unit: 'ชิ้น', quantity: 1, unitPrice: 500 }], payments: [{ paymentChannelId: 1, amount: 500 }] },
      NOW,
    );
    addManualEntry(data, { date: '2026-07-30', kind: 'income', channelType: 'cash', amount: 100, note: 'ดอกเบี้ย' }, NOW);
    const xls = salesExcel(data, '2026-07-30', '2026-07-30');
    expect(xls).toContain('<table');
    expect(xls).toContain('ประเภท');
    expect(xls).toContain('รายรับ');
    expect(xls).toContain('ดอกเบี้ย');
    expect(xls).toContain('ยอดรวมสุทธิ');
    expect(xls).toContain('600'); // 500 + 100
  });
});

function base(p: { name: string }) {
  return {
    name: p.name,
    taxId: null,
    address: null,
    contactName: null,
    phone: null,
    email: null,
    note: null,
    isActive: true,
  };
}
