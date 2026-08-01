import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { asyncH, ok, fail } from '../lib/http.js';
import { paymentChannelSchema } from '../lib/validators.js';

export const paymentChannelsRouter = Router();

// GET /api/payment-channels?active=
paymentChannelsRouter.get(
  '/',
  asyncH(async (req, res) => {
    const channels = await prisma.paymentChannel.findMany({
      where: req.query.active === 'true' ? { isActive: true } : {},
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });
    ok(res, channels);
  }),
);

// POST /api/payment-channels
paymentChannelsRouter.post(
  '/',
  asyncH(async (req, res) => {
    const data = paymentChannelSchema.parse(req.body);
    const channel = await prisma.paymentChannel.create({ data });
    ok(res, channel, 201);
  }),
);

// PUT /api/payment-channels/:id
paymentChannelsRouter.put(
  '/:id',
  asyncH(async (req, res) => {
    const data = paymentChannelSchema.parse(req.body);
    const channel = await prisma.paymentChannel.update({
      where: { id: Number(req.params.id) },
      data,
    });
    ok(res, channel);
  }),
);

// DELETE /api/payment-channels/:id (soft delete — กันการลบช่องทางที่มีประวัติการขาย)
paymentChannelsRouter.delete(
  '/:id',
  asyncH(async (req, res) => {
    const id = Number(req.params.id);
    const remaining = await prisma.paymentChannel.count({ where: { isActive: true } });
    if (remaining <= 1) return fail(res, 400, 'ต้องมีช่องทางรับเงินอย่างน้อย 1 ช่อง');
    await prisma.paymentChannel.update({ where: { id }, data: { isActive: false } });
    ok(res, { deleted: true });
  }),
);
