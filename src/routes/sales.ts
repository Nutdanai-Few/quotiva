import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { asyncH, ok, fail } from '../lib/http.js';
import { quotationItemSchema, salePaymentSchema } from '../lib/validators.js';
import { calcTotals, round2, type VatMode } from '../services/vat.js';
import { formatDocNumber } from '../services/docNumber.js';

export const salesRouter = Router();

const directSaleSchema = z.object({
  customerId: z.coerce.number().int().optional().nullable(),
  saleDate: z.string().optional(),
  vatMode: z.enum(['included', 'none']).optional(),
  vatRate: z.coerce.number().min(0).max(100).optional(),
  note: z.string().optional().nullable(),
  items: z.array(quotationItemSchema).min(1, 'ต้องมีอย่างน้อย 1 รายการ'),
  payments: z.array(salePaymentSchema).min(1, 'ต้องระบุการชำระเงิน'),
});

// GET /api/sales?from=&to=
salesRouter.get(
  '/',
  asyncH(async (req, res) => {
    const where: any = {};
    if (req.query.from || req.query.to) {
      where.saleDate = {};
      if (req.query.from) where.saleDate.gte = new Date(String(req.query.from));
      if (req.query.to) where.saleDate.lte = endOfDay(String(req.query.to));
    }
    const sales = await prisma.sale.findMany({
      where,
      include: { customer: true, payments: { include: { channel: true } } },
      orderBy: { saleDate: 'desc' },
    });
    ok(res, sales);
  }),
);

// GET /api/sales/:id
salesRouter.get(
  '/:id',
  asyncH(async (req, res) => {
    const sale = await prisma.sale.findUnique({
      where: { id: Number(req.params.id) },
      include: {
        customer: true,
        quotation: true,
        payments: { include: { channel: true } },
      },
    });
    if (!sale) return fail(res, 404, 'ไม่พบรายการขาย');
    ok(res, sale);
  }),
);

// POST /api/sales — สร้างการขายตรง (ไม่ผ่านใบเสนอราคา)
salesRouter.post(
  '/',
  asyncH(async (req, res) => {
    const body = directSaleSchema.parse(req.body);

    const settings =
      (await prisma.appSettings.findFirst({ orderBy: { id: 'asc' } })) ??
      (await prisma.appSettings.create({ data: {} }));

    const vatMode: VatMode = body.vatMode ?? (settings.vatMode as VatMode);
    const vatRate = body.vatRate ?? Number(settings.vatRate);
    const totals = calcTotals(body.items, vatMode, vatRate);

    const paidTotal = round2(
      body.payments.reduce((sum, p) => sum + Number(p.amount), 0),
    );
    if (paidTotal !== totals.grandTotal)
      return fail(
        res,
        400,
        `ยอดชำระรวม (${paidTotal}) ต้องเท่ากับยอดบิล (${totals.grandTotal})`,
      );

    const sale = await prisma.$transaction(async (tx) => {
      const nextSeq = settings.saleRunningSeq + 1;
      const saleDate = body.saleDate ? new Date(body.saleDate) : new Date();
      const saleNo = formatDocNumber('SL-{YYYYMM}-{SEQ4}', {
        prefix: 'SL',
        date: saleDate,
        seq: nextSeq,
      });
      await tx.appSettings.update({
        where: { id: settings.id },
        data: { saleRunningSeq: nextSeq },
      });

      return tx.sale.create({
        data: {
          saleNo,
          customerId: body.customerId ?? null,
          saleDate,
          subtotal: totals.subtotal,
          discountTotal: totals.discountTotal,
          vatAmount: totals.vatAmount,
          grandTotal: totals.grandTotal,
          note: body.note ?? null,
          payments: {
            create: body.payments.map((p) => ({
              paymentChannelId: p.paymentChannelId,
              amount: p.amount,
            })),
          },
        },
        include: { payments: { include: { channel: true } } },
      });
    });

    ok(res, sale, 201);
  }),
);

function endOfDay(dateStr: string): Date {
  const d = new Date(dateStr);
  d.setHours(23, 59, 59, 999);
  return d;
}
