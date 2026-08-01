import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { ZodError } from 'zod';

/** ห่อ async route handler เพื่อส่ง error ไป error middleware */
export function asyncH(fn: RequestHandler): RequestHandler {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

export function ok(res: Response, data: unknown, status = 200) {
  return res.status(status).json({ success: true, data, error: null });
}

export function fail(res: Response, status: number, message: string, details?: unknown) {
  return res.status(status).json({
    success: false,
    data: null,
    error: { message, details: details ?? null },
  });
}

/** error middleware กลาง */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (err instanceof ZodError) {
    return fail(res, 400, 'ข้อมูลไม่ถูกต้อง', err.flatten());
  }
  const e = err as { code?: string; message?: string };
  // Prisma unique constraint
  if (e?.code === 'P2002') {
    return fail(res, 409, 'ข้อมูลซ้ำ (เลขที่เอกสาร/ค่าที่ต้องไม่ซ้ำ)');
  }
  if (e?.code === 'P2025') {
    return fail(res, 404, 'ไม่พบข้อมูลที่ต้องการ');
  }
  console.error(err);
  return fail(res, 500, e?.message ?? 'เกิดข้อผิดพลาดภายในระบบ');
}
