import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { asyncH, ok, fail } from '../lib/http.js';
import { customerSchema } from '../lib/validators.js';

export const customersRouter = Router();

// GET /api/customers?q=&active=
customersRouter.get(
  '/',
  asyncH(async (req, res) => {
    const q = String(req.query.q ?? '').trim();
    const customers = await prisma.customer.findMany({
      where: {
        ...(q ? { name: { contains: q } } : {}),
        ...(req.query.active === 'true' ? { isActive: true } : {}),
      },
      orderBy: { name: 'asc' },
    });
    ok(res, customers);
  }),
);

// GET /api/customers/:id
customersRouter.get(
  '/:id',
  asyncH(async (req, res) => {
    const customer = await prisma.customer.findUnique({
      where: { id: Number(req.params.id) },
    });
    if (!customer) return fail(res, 404, 'ไม่พบลูกค้า');
    ok(res, customer);
  }),
);

// POST /api/customers
customersRouter.post(
  '/',
  asyncH(async (req, res) => {
    const data = customerSchema.parse(req.body);
    const customer = await prisma.customer.create({ data });
    ok(res, customer, 201);
  }),
);

// PUT /api/customers/:id
customersRouter.put(
  '/:id',
  asyncH(async (req, res) => {
    const data = customerSchema.parse(req.body);
    const customer = await prisma.customer.update({
      where: { id: Number(req.params.id) },
      data,
    });
    ok(res, customer);
  }),
);

// DELETE /api/customers/:id (soft delete)
customersRouter.delete(
  '/:id',
  asyncH(async (req, res) => {
    await prisma.customer.update({
      where: { id: Number(req.params.id) },
      data: { isActive: false },
    });
    ok(res, { deleted: true });
  }),
);
