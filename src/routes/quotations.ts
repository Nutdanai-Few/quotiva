import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { asyncH, ok, fail } from '../lib/http.js';
import { quotationSchema, convertSchema } from '../lib/validators.js';
import { calcTotals, round2, type VatMode } from '../services/vat.js';
import { formatDocNumber } from '../services/docNumber.js';
import { renderQuotationPdf } from '../lib/pdf.js';

export const quotationsRouter = Router();

const quotationInclude = {
  customer: true,
  items: { orderBy: { sortOrder: 'asc' as const } },
};

// GET /api/quotations?status=
quotationsRouter.get(
  '/',
  asyncH(async (req, res) => {
    const status = req.query.status ? String(req.query.status) : undefined;
    const list = await prisma.quotation.findMany({
      where: status ? { status: status as any } : {},
      include: { customer: true },
      orderBy: { id: 'desc' },
    });
    ok(res, list);
  }),
);

// GET /api/quotations/:id
quotationsRouter.get(
  '/:id',
  asyncH(async (req, res) => {
    const q = await prisma.quotation.findUnique({
      where: { id: Number(req.params.id) },
      include: quotationInclude,
    });
    if (!q) return fail(res, 404, 'ไม่พบใบเสนอราคา');
    ok(res, q);
  }),
);

// POST /api/quotations
quotationsRouter.post(
  '/',
  asyncH(async (req, res) => {
    const body = quotationSchema.parse(req.body);

    const created = await prisma.$transaction(async (tx) => {
      const settings =
        (await tx.appSettings.findFirst({ orderBy: { id: 'asc' } })) ??
        (await tx.appSettings.create({ data: {} }));

      const vatMode: VatMode = body.vatMode ?? (settings.vatMode as VatMode);
      const vatRate = body.vatRate ?? Number(settings.vatRate);

      const totals = calcTotals(body.items, vatMode, vatRate);

      // ออกเลขที่เอกสารอัตโนมัติ (increment seq ใน transaction เดียวกัน)
      const nextSeq = settings.quotationRunningSeq + 1;
      const issueDate = body.issueDate ? new Date(body.issueDate) : new Date();
      const quotationNo = formatDocNumber(settings.quotationNoFormat, {
        prefix: settings.quotationPrefix,
        date: issueDate,
        seq: nextSeq,
      });
      await tx.appSettings.update({
        where: { id: settings.id },
        data: { quotationRunningSeq: nextSeq },
      });

      const expireDate = new Date(issueDate);
      expireDate.setDate(expireDate.getDate() + settings.quotationValidDays);

      return tx.quotation.create({
        data: {
          quotationNo,
          customerId: body.customerId,
          issueDate,
          expireDate,
          vatMode,
          vatRate,
          subtotal: totals.subtotal,
          discountTotal: totals.discountTotal,
          vatAmount: totals.vatAmount,
          grandTotal: totals.grandTotal,
          note: body.note ?? null,
          items: {
            create: body.items.map((it, idx) => ({
              productId: it.productId ?? null,
              description: it.description,
              unit: it.unit,
              quantity: it.quantity,
              unitPrice: it.unitPrice,
              discount: it.discount,
              lineTotal: totals.lineTotals[idx],
              vatApplicable: it.vatApplicable,
              imagePath: it.imagePath ?? null,
              sortOrder: idx,
            })),
          },
        },
        include: quotationInclude,
      });
    });

    ok(res, created, 201);
  }),
);

// PUT /api/quotations/:id — แก้ไข (คงเลขที่เอกสารเดิม, คำนวณใหม่)
quotationsRouter.put(
  '/:id',
  asyncH(async (req, res) => {
    const id = Number(req.params.id);
    const body = quotationSchema.parse(req.body);

    const existing = await prisma.quotation.findUnique({ where: { id } });
    if (!existing) return fail(res, 404, 'ไม่พบใบเสนอราคา');
    if (existing.status === 'converted')
      return fail(res, 409, 'ใบเสนอราคานี้ถูกแปลงเป็นการขายแล้ว แก้ไขไม่ได้');

    const vatMode: VatMode = body.vatMode ?? (existing.vatMode as VatMode);
    const vatRate = body.vatRate ?? Number(existing.vatRate);
    const totals = calcTotals(body.items, vatMode, vatRate);

    const updated = await prisma.$transaction(async (tx) => {
      await tx.quotationItem.deleteMany({ where: { quotationId: id } });
      return tx.quotation.update({
        where: { id },
        data: {
          customerId: body.customerId,
          vatMode,
          vatRate,
          subtotal: totals.subtotal,
          discountTotal: totals.discountTotal,
          vatAmount: totals.vatAmount,
          grandTotal: totals.grandTotal,
          note: body.note ?? null,
          items: {
            create: body.items.map((it, idx) => ({
              productId: it.productId ?? null,
              description: it.description,
              unit: it.unit,
              quantity: it.quantity,
              unitPrice: it.unitPrice,
              discount: it.discount,
              lineTotal: totals.lineTotals[idx],
              vatApplicable: it.vatApplicable,
              imagePath: it.imagePath ?? null,
              sortOrder: idx,
            })),
          },
        },
        include: quotationInclude,
      });
    });

    ok(res, updated);
  }),
);

// DELETE /api/quotations/:id
quotationsRouter.delete(
  '/:id',
  asyncH(async (req, res) => {
    await prisma.quotation.delete({ where: { id: Number(req.params.id) } });
    ok(res, { deleted: true });
  }),
);

// GET /api/quotations/:id/pdf — สร้าง PDF ใบเสนอราคา
quotationsRouter.get(
  '/:id/pdf',
  asyncH(async (req, res) => {
    const q = await prisma.quotation.findUnique({
      where: { id: Number(req.params.id) },
      include: quotationInclude,
    });
    if (!q) return fail(res, 404, 'ไม่พบใบเสนอราคา');

    const company = await prisma.company.findFirst({ orderBy: { id: 'asc' } });
    if (!company || !company.name)
      return fail(res, 400, 'ต้องกรอกชื่อบริษัทก่อนออกใบเสนอราคา');

    const pdf = await renderQuotationPdf(q, company);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${q.quotationNo}.pdf"`,
    );
    res.send(pdf);
  }),
);

// POST /api/quotations/:id/convert — แปลงเป็นการขาย + บันทึกช่องทางรับเงิน
quotationsRouter.post(
  '/:id/convert',
  asyncH(async (req, res) => {
    const id = Number(req.params.id);
    const body = convertSchema.parse(req.body);

    const q = await prisma.quotation.findUnique({ where: { id } });
    if (!q) return fail(res, 404, 'ไม่พบใบเสนอราคา');
    if (q.status === 'converted')
      return fail(res, 409, 'ใบเสนอราคานี้ถูกแปลงเป็นการขายแล้ว');

    // ตรวจว่ายอดชำระรวมเท่ากับยอดบิล (รองรับแบ่งชำระหลายช่องทาง)
    const paidTotal = round2(
      body.payments.reduce((sum, p) => sum + Number(p.amount), 0),
    );
    if (paidTotal !== round2(Number(q.grandTotal)))
      return fail(
        res,
        400,
        `ยอดชำระรวม (${paidTotal}) ต้องเท่ากับยอดบิล (${Number(q.grandTotal)})`,
      );

    const sale = await prisma.$transaction(async (tx) => {
      const settings =
        (await tx.appSettings.findFirst({ orderBy: { id: 'asc' } })) ??
        (await tx.appSettings.create({ data: {} }));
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

      const newSale = await tx.sale.create({
        data: {
          saleNo,
          quotationId: q.id,
          customerId: q.customerId,
          saleDate,
          subtotal: q.subtotal,
          discountTotal: q.discountTotal,
          vatAmount: q.vatAmount,
          grandTotal: q.grandTotal,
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

      await tx.quotation.update({
        where: { id: q.id },
        data: { status: 'converted' },
      });

      return newSale;
    });

    ok(res, sale, 201);
  }),
);
