// Domain operations — ทำงานบน QuotivaData โดยตรง (port จาก routes + $transaction เดิม)
// ทุกฟังก์ชัน mutate `data` ที่ส่งเข้ามา แล้ว return ผลลัพธ์ หรือ throw DomainError พร้อมข้อความไทย
import { calcTotals, round2, type VatMode } from '../logic/vat';
import { formatDocNumber } from '../logic/docNumber';
import type {
  Customer,
  DailyOpening,
  ManualEntry,
  PaymentChannel,
  PaymentType,
  Product,
  Quotation,
  QuotivaData,
  Sale,
} from './types';

/** error ที่คาดไว้ (validation/ทางธุรกิจ) — แยกจาก bug เพื่อโชว์ให้ผู้ใช้ */
export class DomainError extends Error {}

// ---- input types (หลัง validate ด้วย zod) ----
export interface LineItemInput {
  productId?: number | null;
  description: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  discount?: number;
  vatApplicable?: boolean;
  imageDataUrl?: string | null;
}
export interface QuotationInput {
  customerId: number;
  issueDate?: string;
  vatMode?: VatMode;
  vatRate?: number;
  note?: string | null;
  items: LineItemInput[];
}
export interface PaymentInput {
  paymentChannelId: number;
  amount: number;
}
export interface ConvertInput {
  saleDate?: string;
  payments: PaymentInput[];
  note?: string | null;
}
export interface DirectSaleInput extends QuotationInput {
  customerId: number;
  saleDate?: string;
  payments: PaymentInput[];
}

function addDays(d: Date, days: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + days);
  return r;
}

// =====================================================================
// Customers
// =====================================================================
export function addCustomer(
  data: QuotivaData,
  input: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>,
  now: Date = new Date(),
): Customer {
  const ts = now.toISOString();
  const c: Customer = { ...input, id: ++data.counters.customer, createdAt: ts, updatedAt: ts };
  data.customers.push(c);
  return c;
}
export function updateCustomer(
  data: QuotivaData,
  id: number,
  patch: Partial<Omit<Customer, 'id' | 'createdAt'>>,
  now: Date = new Date(),
): Customer {
  const c = data.customers.find((x) => x.id === id);
  if (!c) throw new DomainError('ไม่พบลูกค้า');
  Object.assign(c, patch, { updatedAt: now.toISOString() });
  return c;
}
export function deleteCustomer(data: QuotivaData, id: number): void {
  const used = data.quotations.some((q) => q.customerId === id);
  if (used) throw new DomainError('ลบไม่ได้: มีใบเสนอราคาที่อ้างอิงลูกค้ารายนี้');
  data.customers = data.customers.filter((x) => x.id !== id);
}

// =====================================================================
// Products
// =====================================================================
export function addProduct(
  data: QuotivaData,
  input: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>,
  now: Date = new Date(),
): Product {
  const ts = now.toISOString();
  const p: Product = { ...input, id: ++data.counters.product, createdAt: ts, updatedAt: ts };
  data.products.push(p);
  return p;
}
export function updateProduct(
  data: QuotivaData,
  id: number,
  patch: Partial<Omit<Product, 'id' | 'createdAt'>>,
  now: Date = new Date(),
): Product {
  const p = data.products.find((x) => x.id === id);
  if (!p) throw new DomainError('ไม่พบสินค้า/บริการ');
  Object.assign(p, patch, { updatedAt: now.toISOString() });
  return p;
}
export function deleteProduct(data: QuotivaData, id: number): void {
  data.products = data.products.filter((x) => x.id !== id);
}

// =====================================================================
// Payment channels
// =====================================================================
export function addPaymentChannel(
  data: QuotivaData,
  input: { name: string; type: PaymentType; bankAccount?: string | null; isActive?: boolean; sortOrder?: number },
  now: Date = new Date(),
): PaymentChannel {
  const ts = now.toISOString();
  const ch: PaymentChannel = {
    id: ++data.counters.paymentChannel,
    name: input.name,
    type: input.type,
    bankAccount: input.bankAccount ?? null,
    isActive: input.isActive ?? true,
    sortOrder: input.sortOrder ?? 0,
    createdAt: ts,
    updatedAt: ts,
  };
  data.paymentChannels.push(ch);
  return ch;
}
export function updatePaymentChannel(
  data: QuotivaData,
  id: number,
  patch: Partial<Omit<PaymentChannel, 'id' | 'createdAt'>>,
  now: Date = new Date(),
): PaymentChannel {
  const ch = data.paymentChannels.find((x) => x.id === id);
  if (!ch) throw new DomainError('ไม่พบช่องทางรับเงิน');
  Object.assign(ch, patch, { updatedAt: now.toISOString() });
  return ch;
}
export function deletePaymentChannel(data: QuotivaData, id: number): void {
  const used = data.sales.some((s) => s.payments.some((p) => p.paymentChannelId === id));
  if (used) throw new DomainError('ลบไม่ได้: มีรายการขายที่ใช้ช่องทางนี้');
  data.paymentChannels = data.paymentChannels.filter((x) => x.id !== id);
}

// =====================================================================
// Quotations
// =====================================================================
export function createQuotation(
  data: QuotivaData,
  input: QuotationInput,
  now: Date = new Date(),
): Quotation {
  const { settings, counters } = data;
  const vatMode: VatMode = input.vatMode ?? settings.vatMode;
  const vatRate = input.vatRate ?? settings.vatRate;
  const totals = calcTotals(input.items, vatMode, vatRate);

  const nextSeq = counters.quotationRunningSeq + 1;
  const issueDate = input.issueDate ? new Date(input.issueDate) : now;
  const quotationNo = formatDocNumber(settings.quotationNoFormat, {
    prefix: settings.quotationPrefix,
    date: issueDate,
    seq: nextSeq,
  });
  counters.quotationRunningSeq = nextSeq;

  const expireDate = addDays(issueDate, settings.quotationValidDays);
  const ts = now.toISOString();

  const q: Quotation = {
    id: ++counters.quotation,
    quotationNo,
    customerId: input.customerId,
    issueDate: issueDate.toISOString(),
    expireDate: expireDate.toISOString(),
    status: 'draft',
    vatMode,
    vatRate,
    subtotal: totals.subtotal,
    discountTotal: totals.discountTotal,
    vatAmount: totals.vatAmount,
    grandTotal: totals.grandTotal,
    note: input.note ?? null,
    items: input.items.map((it, idx) => ({
      productId: it.productId ?? null,
      description: it.description,
      unit: it.unit,
      quantity: it.quantity,
      unitPrice: it.unitPrice,
      discount: it.discount ?? 0,
      lineTotal: totals.lineTotals[idx],
      vatApplicable: it.vatApplicable ?? true,
      imageDataUrl: it.imageDataUrl ?? null,
    })),
    createdAt: ts,
    updatedAt: ts,
  };
  data.quotations.push(q);
  return q;
}

export function updateQuotation(
  data: QuotivaData,
  id: number,
  input: QuotationInput,
  now: Date = new Date(),
): Quotation {
  const q = data.quotations.find((x) => x.id === id);
  if (!q) throw new DomainError('ไม่พบใบเสนอราคา');
  if (q.status === 'converted')
    throw new DomainError('ใบเสนอราคานี้ถูกแปลงเป็นการขายแล้ว แก้ไขไม่ได้');

  const vatMode: VatMode = input.vatMode ?? q.vatMode;
  const vatRate = input.vatRate ?? q.vatRate;
  const totals = calcTotals(input.items, vatMode, vatRate);

  q.customerId = input.customerId;
  q.vatMode = vatMode;
  q.vatRate = vatRate;
  q.subtotal = totals.subtotal;
  q.discountTotal = totals.discountTotal;
  q.vatAmount = totals.vatAmount;
  q.grandTotal = totals.grandTotal;
  q.note = input.note ?? null;
  q.items = input.items.map((it, idx) => ({
    productId: it.productId ?? null,
    description: it.description,
    unit: it.unit,
    quantity: it.quantity,
    unitPrice: it.unitPrice,
    discount: it.discount ?? 0,
    lineTotal: totals.lineTotals[idx],
    vatApplicable: it.vatApplicable ?? true,
    imageDataUrl: it.imageDataUrl ?? null,
  }));
  q.updatedAt = now.toISOString();
  return q;
}

export function deleteQuotation(data: QuotivaData, id: number): void {
  data.quotations = data.quotations.filter((x) => x.id !== id);
}

// =====================================================================
// Convert to sale / direct sale
// =====================================================================
function makeSale(
  data: QuotivaData,
  base: {
    quotationId: number | null;
    customerId: number | null;
    subtotal: number;
    discountTotal: number;
    vatAmount: number;
    grandTotal: number;
  },
  payments: PaymentInput[],
  saleDateStr: string | undefined,
  note: string | null,
  now: Date,
): Sale {
  const paidTotal = round2(payments.reduce((sum, p) => sum + Number(p.amount), 0));
  if (paidTotal !== round2(base.grandTotal))
    throw new DomainError(
      `ยอดชำระรวม (${paidTotal}) ต้องเท่ากับยอดบิล (${round2(base.grandTotal)})`,
    );

  const nextSeq = data.counters.saleRunningSeq + 1;
  const saleDate = saleDateStr ? new Date(saleDateStr) : now;
  const saleNo = formatDocNumber('SL-{YYYYMM}-{SEQ4}', {
    prefix: 'SL',
    date: saleDate,
    seq: nextSeq,
  });
  data.counters.saleRunningSeq = nextSeq;

  const sale: Sale = {
    id: ++data.counters.sale,
    saleNo,
    quotationId: base.quotationId,
    customerId: base.customerId,
    saleDate: saleDate.toISOString(),
    subtotal: base.subtotal,
    discountTotal: base.discountTotal,
    vatAmount: base.vatAmount,
    grandTotal: base.grandTotal,
    note,
    payments: payments.map((p) => ({ paymentChannelId: p.paymentChannelId, amount: p.amount })),
    createdAt: now.toISOString(),
  };
  data.sales.push(sale);
  return sale;
}

export function convertToSale(
  data: QuotivaData,
  quotationId: number,
  input: ConvertInput,
  now: Date = new Date(),
): Sale {
  const q = data.quotations.find((x) => x.id === quotationId);
  if (!q) throw new DomainError('ไม่พบใบเสนอราคา');
  if (q.status === 'converted') throw new DomainError('ใบเสนอราคานี้ถูกแปลงเป็นการขายแล้ว');

  const sale = makeSale(
    data,
    {
      quotationId: q.id,
      customerId: q.customerId,
      subtotal: q.subtotal,
      discountTotal: q.discountTotal,
      vatAmount: q.vatAmount,
      grandTotal: q.grandTotal,
    },
    input.payments,
    input.saleDate,
    input.note ?? null,
    now,
  );
  q.status = 'converted';
  return sale;
}

export function createDirectSale(
  data: QuotivaData,
  input: DirectSaleInput,
  now: Date = new Date(),
): Sale {
  const vatMode: VatMode = input.vatMode ?? data.settings.vatMode;
  const vatRate = input.vatRate ?? data.settings.vatRate;
  const totals = calcTotals(input.items, vatMode, vatRate);
  return makeSale(
    data,
    {
      quotationId: null,
      customerId: input.customerId ?? null,
      subtotal: totals.subtotal,
      discountTotal: totals.discountTotal,
      vatAmount: totals.vatAmount,
      grandTotal: totals.grandTotal,
    },
    input.payments,
    input.saleDate,
    input.note ?? null,
    now,
  );
}

// =====================================================================
// Manual income/expense + เงินสดตั้งต้นรายวัน
// =====================================================================
export interface ManualEntryInput {
  date: string; // YYYY-MM-DD
  kind: 'income' | 'expense';
  channelType: PaymentType;
  amount: number;
  note?: string | null;
}

export function addManualEntry(
  data: QuotivaData,
  input: ManualEntryInput,
  now: Date = new Date(),
): ManualEntry {
  const amount = round2(Math.abs(Number(input.amount) || 0));
  if (amount <= 0) throw new DomainError('จำนวนเงินต้องมากกว่า 0');
  const entry: ManualEntry = {
    id: ++data.counters.manualEntry,
    date: input.date,
    kind: input.kind,
    channelType: input.channelType,
    amount,
    note: input.note?.trim() ? input.note.trim() : null,
    createdAt: now.toISOString(),
  };
  data.manualEntries.push(entry);
  return entry;
}

export function deleteManualEntry(data: QuotivaData, id: number): void {
  data.manualEntries = data.manualEntries.filter((m) => m.id !== id);
}

/** ตั้ง/แก้เงินสดตั้งต้นของวัน (บันทึกเดียวต่อวัน) */
export function setDailyOpening(data: QuotivaData, date: string, openingCash: number): DailyOpening {
  const value = round2(Number(openingCash) || 0);
  const existing = data.dailyOpenings.find((o) => o.date === date);
  if (existing) {
    existing.openingCash = value;
    return existing;
  }
  const o: DailyOpening = { date, openingCash: value };
  data.dailyOpenings.push(o);
  return o;
}

export function getDailyOpening(data: QuotivaData, date: string): number {
  return data.dailyOpenings.find((o) => o.date === date)?.openingCash ?? 0;
}

/** manual entries ที่อยู่ในช่วงวัน (เทียบด้วย date string YYYY-MM-DD) */
function manualInRange(data: QuotivaData, fromDay: string, toDay: string): ManualEntry[] {
  return (data.manualEntries ?? []).filter((m) => m.date >= fromDay && m.date <= toDay);
}

export interface CashReconciliation {
  date: string;
  opening: number;
  cashSales: number; // เงินสดจากบิลขาย
  cashIncome: number; // รายรับสด (manual)
  cashExpense: number; // รายจ่ายสด (manual)
  ending: number; // เงินตั้งต้น + ขายสด + รายรับสด − รายจ่ายสด
}

/** กระทบยอดเงินสดคงเหลือปลายวันของวันเดียว */
export function cashReconciliation(data: QuotivaData, date: string): CashReconciliation {
  const chanType = new Map(data.paymentChannels.map((c) => [c.id, c.type]));
  let cashSales = 0;
  for (const sale of data.sales) {
    if (sale.saleDate.slice(0, 10) !== date) continue;
    for (const p of sale.payments) {
      if (chanType.get(p.paymentChannelId) === 'cash') cashSales += Number(p.amount);
    }
  }
  let cashIncome = 0;
  let cashExpense = 0;
  for (const m of manualInRange(data, date, date)) {
    if (m.channelType !== 'cash') continue;
    if (m.kind === 'income') cashIncome += m.amount;
    else cashExpense += m.amount;
  }
  const opening = getDailyOpening(data, date);
  cashSales = round2(cashSales);
  cashIncome = round2(cashIncome);
  cashExpense = round2(cashExpense);
  return {
    date,
    opening,
    cashSales,
    cashIncome,
    cashExpense,
    ending: round2(opening + cashSales + cashIncome - cashExpense),
  };
}

// =====================================================================
// Reports (port จาก routes/reports.ts)
// =====================================================================
export interface SalesSummary {
  from: string;
  to: string;
  billCount: number;
  cash: number;
  transfer: number;
  grandTotal: number;
  manualIncome: number; // รายรับ manual (รวมเข้ายอดแล้ว) — ไว้แสดงแยก
  manualExpense: number; // รายจ่าย manual (หักออกแล้ว)
  sales: Sale[];
}

export function summarizeSales(
  data: QuotivaData,
  fromStr: string,
  toStr: string,
  channelType?: PaymentType,
): SalesSummary {
  const from = new Date(fromStr);
  from.setHours(0, 0, 0, 0);
  const to = new Date(toStr);
  to.setHours(23, 59, 59, 999);

  const chanType = new Map(data.paymentChannels.map((c) => [c.id, c.type]));
  const inRange = data.sales.filter((s) => {
    const t = new Date(s.saleDate).getTime();
    return t >= from.getTime() && t <= to.getTime();
  });

  let cash = 0;
  let transfer = 0;
  let grandTotal = 0;
  for (const sale of inRange) {
    grandTotal += Number(sale.grandTotal);
    for (const p of sale.payments) {
      const amt = Number(p.amount);
      if (chanType.get(p.paymentChannelId) === 'cash') cash += amt;
      else transfer += amt;
    }
  }

  // รวมรายรับ/รายจ่าย manual เข้ายอดขายเลย (income +, expense −)
  let manualIncome = 0;
  let manualExpense = 0;
  for (const m of manualInRange(data, fromStr.slice(0, 10), toStr.slice(0, 10))) {
    const signed = m.kind === 'income' ? m.amount : -m.amount;
    grandTotal += signed;
    if (m.channelType === 'cash') cash += signed;
    else transfer += signed;
    if (m.kind === 'income') manualIncome += m.amount;
    else manualExpense += m.amount;
  }

  return {
    from: from.toISOString(),
    to: to.toISOString(),
    billCount: inRange.length,
    cash: round2(cash),
    transfer: round2(transfer),
    grandTotal: round2(grandTotal),
    manualIncome: round2(manualIncome),
    manualExpense: round2(manualExpense),
    sales: channelType
      ? inRange.filter((s) =>
          s.payments.some((p) => chanType.get(p.paymentChannelId) === channelType),
        )
      : inRange,
  };
}

/** ช่วงเวลาเป็น [start, end] แบบครอบทั้งวัน (local) */
function dayRange(fromStr: string, toStr: string): { from: number; to: number } {
  const from = new Date(fromStr);
  from.setHours(0, 0, 0, 0);
  const to = new Date(toStr);
  to.setHours(23, 59, 59, 999);
  return { from: from.getTime(), to: to.getTime() };
}

export interface CustomerSalesRow {
  customerId: number | null;
  billCount: number;
  total: number;
  lastDate: string; // ISO ของบิลล่าสุด
}

/** ลูกค้าที่ซื้อมากที่สุดในช่วงเวลา — รวมยอด/นับบิล/หาบิลล่าสุด แล้วเรียงจากมากไปน้อย */
export function topCustomers(
  data: QuotivaData,
  fromStr: string,
  toStr: string,
  limit = 5,
): CustomerSalesRow[] {
  const { from, to } = dayRange(fromStr, toStr);
  const byCust = new Map<number | null, CustomerSalesRow>();
  for (const sale of data.sales) {
    const t = new Date(sale.saleDate).getTime();
    if (t < from || t > to) continue;
    const key = sale.customerId ?? null;
    const row = byCust.get(key) ?? { customerId: key, billCount: 0, total: 0, lastDate: sale.saleDate };
    row.billCount += 1;
    row.total = round2(row.total + Number(sale.grandTotal));
    if (sale.saleDate > row.lastDate) row.lastDate = sale.saleDate;
    byCust.set(key, row);
  }
  return [...byCust.values()]
    .sort((a, b) => b.total - a.total || b.billCount - a.billCount)
    .slice(0, limit);
}

export interface DayPoint {
  date: string; // YYYY-MM-DD
  cash: number;
  transfer: number;
  total: number;
}

/** ยอดขายรายวัน (เฉพาะวันที่มีบิล/รายการ) แยกเงินสด/เงินโอน สำหรับกราฟแท่ง — รวม manual */
export function dailySalesSeries(data: QuotivaData, fromStr: string, toStr: string): DayPoint[] {
  const { from, to } = dayRange(fromStr, toStr);
  const chanType = new Map(data.paymentChannels.map((c) => [c.id, c.type]));
  const byDay = new Map<string, DayPoint>();
  const get = (day: string) => byDay.get(day) ?? { date: day, cash: 0, transfer: 0, total: 0 };
  for (const sale of data.sales) {
    const t = new Date(sale.saleDate).getTime();
    if (t < from || t > to) continue;
    const day = sale.saleDate.slice(0, 10);
    const p = get(day);
    p.total = round2(p.total + Number(sale.grandTotal));
    for (const pay of sale.payments) {
      const amt = Number(pay.amount);
      if (chanType.get(pay.paymentChannelId) === 'cash') p.cash = round2(p.cash + amt);
      else p.transfer = round2(p.transfer + amt);
    }
    byDay.set(day, p);
  }
  for (const m of manualInRange(data, fromStr.slice(0, 10), toStr.slice(0, 10))) {
    const signed = m.kind === 'income' ? m.amount : -m.amount;
    const p = get(m.date);
    p.total = round2(p.total + signed);
    if (m.channelType === 'cash') p.cash = round2(p.cash + signed);
    else p.transfer = round2(p.transfer + signed);
    byDay.set(m.date, p);
  }
  return [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date));
}

function csvCell(v: string): string {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

/** สร้าง CSV รายการขาย (มี BOM ให้ Excel อ่านไทยถูก) — port จาก /export เดิม */
export function salesCsv(data: QuotivaData, fromStr: string, toStr: string): string {
  const from = new Date(fromStr);
  from.setHours(0, 0, 0, 0);
  const to = new Date(toStr);
  to.setHours(23, 59, 59, 999);

  const chanName = new Map(data.paymentChannels.map((c) => [c.id, c.name]));
  const custName = new Map(data.customers.map((c) => [c.id, c.name]));
  const sales = data.sales
    .filter((s) => {
      const t = new Date(s.saleDate).getTime();
      return t >= from.getTime() && t <= to.getTime();
    })
    .sort((a, b) => a.saleDate.localeCompare(b.saleDate));

  const rows = [
    ['เลขที่บิล', 'วันที่', 'ลูกค้า', 'ยอดรวม', 'VAT', 'ช่องทาง'].join(','),
    ...sales.map((s) =>
      [
        s.saleNo,
        s.saleDate.slice(0, 10),
        csvCell(s.customerId != null ? (custName.get(s.customerId) ?? '-') : '-'),
        Number(s.grandTotal),
        Number(s.vatAmount),
        csvCell(
          s.payments.map((p) => `${chanName.get(p.paymentChannelId) ?? '?'}:${Number(p.amount)}`).join(' | '),
        ),
      ].join(','),
    ),
  ];
  return '﻿' + rows.join('\n');
}

function htmlCell(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * สร้างไฟล์ Excel (.xls) รายการขาย + รายรับ/รายจ่าย manual
 * ใช้รูปแบบ HTML table ที่ Excel เปิดได้โดยตรง (คอลัมน์/ภาษาไทยถูกต้อง)
 */
export function salesExcel(data: QuotivaData, fromStr: string, toStr: string): string {
  const from = new Date(fromStr);
  from.setHours(0, 0, 0, 0);
  const to = new Date(toStr);
  to.setHours(23, 59, 59, 999);

  const chanName = new Map(data.paymentChannels.map((c) => [c.id, c.name]));
  const custName = new Map(data.customers.map((c) => [c.id, c.name]));

  interface Line {
    date: string;
    type: string;
    ref: string;
    detail: string;
    channel: string;
    amount: number;
  }
  const lines: Line[] = [];

  for (const s of data.sales) {
    const t = new Date(s.saleDate).getTime();
    if (t < from.getTime() || t > to.getTime()) continue;
    lines.push({
      date: s.saleDate.slice(0, 10),
      type: 'ขาย',
      ref: s.saleNo,
      detail: s.customerId != null ? (custName.get(s.customerId) ?? '-') : '-',
      channel: s.payments
        .map((p) => `${chanName.get(p.paymentChannelId) ?? '?'}:${Number(p.amount)}`)
        .join(' | '),
      amount: Number(s.grandTotal),
    });
  }
  for (const m of manualInRange(data, fromStr.slice(0, 10), toStr.slice(0, 10))) {
    lines.push({
      date: m.date,
      type: m.kind === 'income' ? 'รายรับ' : 'รายจ่าย',
      ref: '-',
      detail: m.note ?? '-',
      channel: m.channelType === 'cash' ? 'เงินสด' : 'เงินโอน',
      amount: m.kind === 'income' ? m.amount : -m.amount,
    });
  }
  lines.sort((a, b) => a.date.localeCompare(b.date) || a.type.localeCompare(b.type));

  const total = round2(lines.reduce((s, l) => s + l.amount, 0));
  const head = ['วันที่', 'ประเภท', 'เลขที่', 'รายละเอียด/ลูกค้า', 'ช่องทาง', 'จำนวนเงิน'];
  const body = lines
    .map(
      (l) =>
        `<tr><td>${htmlCell(l.date)}</td><td>${htmlCell(l.type)}</td><td>${htmlCell(l.ref)}</td>` +
        `<td>${htmlCell(l.detail)}</td><td>${htmlCell(l.channel)}</td>` +
        `<td style="mso-number-format:'#,##0.00'" align="right">${l.amount}</td></tr>`,
    )
    .join('');

  return (
    `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head>` +
    `<meta charset="utf-8"></head><body>` +
    `<table border="1"><thead><tr>${head
      .map((h) => `<th>${htmlCell(h)}</th>`)
      .join('')}</tr></thead><tbody>${body}` +
    `<tr><td colspan="5" align="right"><b>ยอดรวมสุทธิ</b></td>` +
    `<td style="mso-number-format:'#,##0.00'" align="right"><b>${total}</b></td></tr>` +
    `</tbody></table></body></html>`
  );
}
