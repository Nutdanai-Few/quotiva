import { describe, it, expect, afterAll } from 'vitest';
import request from 'supertest';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import { createApp } from '../app.js';

const app = createApp();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, '../../public');

// PNG โปร่งใส 1x1 (base64) ใช้ทดสอบการอัปโหลดจริง
const PNG_1x1 =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

const written: string[] = [];

afterAll(() => {
  // ลบไฟล์ที่เทสสร้างขึ้น
  for (const rel of written) {
    const p = path.join(publicDir, rel.replace(/^\//, ''));
    if (fs.existsSync(p)) fs.rmSync(p);
  }
});

describe('POST /api/uploads', () => {
  it('อัปโหลดรูป png สำเร็จ -> 201 พร้อม path และไฟล์ถูกเขียนจริง', async () => {
    const res = await request(app).post('/api/uploads').send({ dataUrl: PNG_1x1 });
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.path).toMatch(/^\/uploads\/[0-9a-f-]+\.png$/);
    written.push(res.body.data.path);
    const filePath = path.join(publicDir, res.body.data.path.replace(/^\//, ''));
    expect(fs.existsSync(filePath)).toBe(true);
  });

  it('ปฏิเสธ dataUrl ที่ไม่ใช่รูปภาพ -> 400', async () => {
    const res = await request(app)
      .post('/api/uploads')
      .send({ dataUrl: 'data:application/pdf;base64,JVBERi0=' });
    expect(res.status).toBe(400);
  });
});
