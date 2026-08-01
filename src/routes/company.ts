import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { asyncH, ok } from '../lib/http.js';
import { companySchema } from '../lib/validators.js';

export const companyRouter = Router();

// GET /api/company — ข้อมูลบริษัท (single row, สร้างว่างถ้ายังไม่มี)
companyRouter.get(
  '/',
  asyncH(async (_req, res) => {
    let company = await prisma.company.findFirst({ orderBy: { id: 'asc' } });
    if (!company) company = await prisma.company.create({ data: { name: '' } });
    ok(res, company);
  }),
);

// PUT /api/company — แก้ไขข้อมูลบริษัท
companyRouter.put(
  '/',
  asyncH(async (req, res) => {
    const data = companySchema.parse(req.body);
    const existing = await prisma.company.findFirst({ orderBy: { id: 'asc' } });
    const company = existing
      ? await prisma.company.update({ where: { id: existing.id }, data })
      : await prisma.company.create({ data });
    ok(res, company);
  }),
);
