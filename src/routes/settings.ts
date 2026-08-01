import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { asyncH, ok } from '../lib/http.js';
import { settingsSchema } from '../lib/validators.js';

export const settingsRouter = Router();

/** อ่าน settings (สร้าง default ถ้ายังไม่มี) */
export async function getSettings() {
  let s = await prisma.appSettings.findFirst({ orderBy: { id: 'asc' } });
  if (!s) s = await prisma.appSettings.create({ data: {} });
  return s;
}

// GET /api/settings
settingsRouter.get(
  '/',
  asyncH(async (_req, res) => {
    ok(res, await getSettings());
  }),
);

// PUT /api/settings
settingsRouter.put(
  '/',
  asyncH(async (req, res) => {
    const data = settingsSchema.parse(req.body);
    const existing = await getSettings();
    const updated = await prisma.appSettings.update({
      where: { id: existing.id },
      data,
    });
    ok(res, updated);
  }),
);
