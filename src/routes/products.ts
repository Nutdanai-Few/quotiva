import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { asyncH, ok, fail } from '../lib/http.js';
import { productSchema } from '../lib/validators.js';

export const productsRouter = Router();

// GET /api/products?q=&active=
productsRouter.get(
  '/',
  asyncH(async (req, res) => {
    const q = String(req.query.q ?? '').trim();
    const products = await prisma.product.findMany({
      where: {
        ...(q ? { name: { contains: q } } : {}),
        ...(req.query.active === 'true' ? { isActive: true } : {}),
      },
      orderBy: { name: 'asc' },
    });
    ok(res, products);
  }),
);

// GET /api/products/:id
productsRouter.get(
  '/:id',
  asyncH(async (req, res) => {
    const product = await prisma.product.findUnique({
      where: { id: Number(req.params.id) },
    });
    if (!product) return fail(res, 404, 'ไม่พบสินค้า');
    ok(res, product);
  }),
);

// POST /api/products
productsRouter.post(
  '/',
  asyncH(async (req, res) => {
    const data = productSchema.parse(req.body);
    const product = await prisma.product.create({ data });
    ok(res, product, 201);
  }),
);

// PUT /api/products/:id
productsRouter.put(
  '/:id',
  asyncH(async (req, res) => {
    const data = productSchema.parse(req.body);
    const product = await prisma.product.update({
      where: { id: Number(req.params.id) },
      data,
    });
    ok(res, product);
  }),
);

// DELETE /api/products/:id (soft delete)
productsRouter.delete(
  '/:id',
  asyncH(async (req, res) => {
    await prisma.product.update({
      where: { id: Number(req.params.id) },
      data: { isActive: false },
    });
    ok(res, { deleted: true });
  }),
);
