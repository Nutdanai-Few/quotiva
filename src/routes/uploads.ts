import { Router } from 'express';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { asyncH, ok, fail } from '../lib/http.js';
import { uploadSchema } from '../lib/validators.js';

export const uploadsRouter = Router();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// public/uploads (เสิร์ฟผ่าน express.static(public) ที่ตั้งไว้ใน app.ts)
const uploadsDir = path.resolve(__dirname, '../../public/uploads');

// map นามสกุลไฟล์ตามชนิดรูปที่รองรับ
const EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
};

// POST /api/uploads — รับ data URL (base64) เขียนไฟล์ลงดิสก์ คืน path สาธารณะ
uploadsRouter.post(
  '/',
  asyncH(async (req, res) => {
    const { dataUrl } = uploadSchema.parse(req.body);

    const match = /^data:(image\/[a-z+]+);base64,(.+)$/i.exec(dataUrl);
    if (!match) return fail(res, 400, 'รูปแบบรูปภาพไม่ถูกต้อง');
    const mime = match[1].toLowerCase();
    const ext = EXT[mime];
    if (!ext) return fail(res, 400, 'ชนิดรูปภาพไม่รองรับ');

    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0) return fail(res, 400, 'ไฟล์รูปภาพว่างเปล่า');

    await fs.mkdir(uploadsDir, { recursive: true });
    const filename = `${randomUUID()}.${ext}`;
    await fs.writeFile(path.join(uploadsDir, filename), buffer);

    ok(res, { path: `/uploads/${filename}` }, 201);
  }),
);
