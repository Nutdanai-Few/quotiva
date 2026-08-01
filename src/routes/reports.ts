import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { asyncH, ok } from '../lib/http.js';

export const reportsRouter = Router();

interface Range {
  from: Date;
  to: Date;
}

function dayRange(dateStr: string): Range {
  const from = new Date(dateStr);
  from.setHours(0, 0, 0, 0);
  const to = new Date(dateStr);
  to.setHours(23, 59, 59, 999);
  return { from, to };
}

/** รวมยอดขายในช่วงเวลา แยกตามประเภทช่องทาง (cash/transfer) */
async function summarize(range: Range, channelType?: 'cash' | 'transfer') {
  const sales = await prisma.sale.findMany({
    where: { saleDate: { gte: range.from, lte: range.to } },
    include: { payments: { include: { channel: true } } },
  });

  let cash = 0;
  let transfer = 0;
  let grandTotal = 0;
  for (const sale of sales) {
    grandTotal += Number(sale.grandTotal);
    for (const p of sale.payments) {
      const amt = Number(p.amount);
      if (p.channel.type === 'cash') cash += amt;
      else transfer += amt;
    }
  }

  const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
  return {
    from: range.from,
    to: range.to,
    billCount: sales.length,
    cash: round2(cash),
    transfer: round2(transfer),
    grandTotal: round2(grandTotal),
    sales: channelType
      ? sales.filter((s) => s.payments.some((p) => p.channel.type === channelType))
      : sales,
  };
}

// GET /api/reports/daily?date=YYYY-MM-DD
reportsRouter.get(
  '/daily',
  asyncH(async (req, res) => {
    const date = req.query.date ? String(req.query.date) : new Date().toISOString();
    ok(res, await summarize(dayRange(date)));
  }),
);

// GET /api/reports/sales?from=&to=&channelType=
reportsRouter.get(
  '/sales',
  asyncH(async (req, res) => {
    const now = new Date();
    const from = req.query.from ? new Date(String(req.query.from)) : now;
    const to = req.query.to ? new Date(String(req.query.to)) : now;
    from.setHours(0, 0, 0, 0);
    to.setHours(23, 59, 59, 999);
    const channelType = req.query.channelType as 'cash' | 'transfer' | undefined;
    ok(res, await summarize({ from, to }, channelType));
  }),
);

// GET /api/reports/export?from=&to=&format=csv — ส่งออกรายการขายเป็น CSV
reportsRouter.get(
  '/export',
  asyncH(async (req, res) => {
    const now = new Date();
    const from = req.query.from ? new Date(String(req.query.from)) : now;
    const to = req.query.to ? new Date(String(req.query.to)) : now;
    from.setHours(0, 0, 0, 0);
    to.setHours(23, 59, 59, 999);

    const sales = await prisma.sale.findMany({
      where: { saleDate: { gte: from, lte: to } },
      include: { customer: true, payments: { include: { channel: true } } },
      orderBy: { saleDate: 'asc' },
    });

    const rows = [
      ['เลขที่บิล', 'วันที่', 'ลูกค้า', 'ยอดรวม', 'VAT', 'ช่องทาง'].join(','),
      ...sales.map((s) =>
        [
          s.saleNo,
          s.saleDate.toISOString().slice(0, 10),
          csv(s.customer?.name ?? '-'),
          Number(s.grandTotal),
          Number(s.vatAmount),
          csv(s.payments.map((p) => `${p.channel.name}:${Number(p.amount)}`).join(' | ')),
        ].join(','),
      ),
    ];

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="sales.csv"');
    res.send('﻿' + rows.join('\n')); // BOM เพื่อให้ Excel อ่านภาษาไทยถูก
  }),
);

function csv(v: string): string {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}
