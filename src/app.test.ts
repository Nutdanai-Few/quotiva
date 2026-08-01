import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from './app.js';

// เทสต์ระดับ API ที่ไม่แตะฐานข้อมูล (health, 404, validation)
// การ validate ด้วย zod เกิดก่อนเรียก Prisma จึงทดสอบ error path ได้โดยไม่ต้องมี DB
const app = createApp();

describe('API — health & routing', () => {
  it('GET /api/health -> 200', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('endpoint ที่ไม่มี -> 404 ในรูปแบบมาตรฐาน', async () => {
    const res = await request(app).get('/api/ไม่มีจริง');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.message).toBeTruthy();
  });
});

describe('API — validation (400)', () => {
  it('POST /api/customers ที่ไม่มีชื่อ -> 400', async () => {
    const res = await request(app).post('/api/customers').send({});
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('POST /api/quotations ที่ไม่มี items -> 400', async () => {
    const res = await request(app)
      .post('/api/quotations')
      .send({ customerId: 1, items: [] });
    expect(res.status).toBe(400);
  });

  it('POST /api/payment-channels ที่ type ผิด -> 400', async () => {
    const res = await request(app)
      .post('/api/payment-channels')
      .send({ name: 'x', type: 'bitcoin' });
    expect(res.status).toBe(400);
  });

  it('POST /api/uploads ที่ไม่มี dataUrl -> 400', async () => {
    const res = await request(app).post('/api/uploads').send({});
    expect(res.status).toBe(400);
  });

  it('POST /api/uploads ที่ dataUrl ไม่ใช่รูปภาพ -> 400', async () => {
    const res = await request(app)
      .post('/api/uploads')
      .send({ dataUrl: 'data:text/plain;base64,aGVsbG8=' });
    expect(res.status).toBe(400);
  });
});
