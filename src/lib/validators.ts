import { z } from 'zod';

export const companySchema = z.object({
  name: z.string().min(1, 'ต้องระบุชื่อบริษัท'),
  taxId: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  email: z.string().email('อีเมลไม่ถูกต้อง').optional().or(z.literal('')).nullable(),
  logoPath: z.string().optional().nullable(),
});

export const settingsSchema = z.object({
  vatRate: z.coerce.number().min(0).max(100),
  vatMode: z.enum(['included', 'none']),
  quotationPrefix: z.string().min(1),
  quotationNoFormat: z.string().min(1),
  quotationValidDays: z.coerce.number().int().min(1),
  currency: z.string().min(1),
});

export const customerSchema = z.object({
  name: z.string().min(1, 'ต้องระบุชื่อลูกค้า'),
  taxId: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  contactName: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  email: z.string().email('อีเมลไม่ถูกต้อง').optional().or(z.literal('')).nullable(),
  note: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
});

export const productSchema = z.object({
  name: z.string().min(1, 'ต้องระบุชื่อสินค้า/บริการ'),
  unit: z.string().min(1).default('หน่วย'),
  unitPrice: z.coerce.number().min(0),
  vatApplicable: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export const paymentChannelSchema = z.object({
  name: z.string().min(1, 'ต้องระบุชื่อช่องทาง'),
  type: z.enum(['cash', 'transfer']),
  bankAccount: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
  sortOrder: z.coerce.number().int().optional(),
});

export const quotationItemSchema = z.object({
  productId: z.coerce.number().int().optional().nullable(),
  description: z.string().min(1, 'ต้องระบุรายการ'),
  unit: z.string().min(1).default('หน่วย'),
  quantity: z.coerce.number().positive('จำนวนต้องมากกว่า 0'),
  unitPrice: z.coerce.number().min(0),
  discount: z.coerce.number().min(0).default(0),
  vatApplicable: z.boolean().optional().default(true),
  imagePath: z.string().optional().nullable(),
});

// อัปโหลดรูปภาพ (data URL แบบ base64) — ใช้กับ POST /api/uploads
export const uploadSchema = z.object({
  dataUrl: z
    .string()
    .regex(
      /^data:image\/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+/]+=*$/,
      'ต้องเป็นรูปภาพ (png, jpg, gif, webp)',
    ),
});

export const quotationSchema = z.object({
  customerId: z.coerce.number().int('ต้องเลือกลูกค้า'),
  issueDate: z.string().optional(),
  vatMode: z.enum(['included', 'none']).optional(),
  vatRate: z.coerce.number().min(0).max(100).optional(),
  note: z.string().optional().nullable(),
  items: z.array(quotationItemSchema).min(1, 'ต้องมีอย่างน้อย 1 รายการ'),
});

export const salePaymentSchema = z.object({
  paymentChannelId: z.coerce.number().int(),
  amount: z.coerce.number().positive('จำนวนเงินต้องมากกว่า 0'),
});

export const convertSchema = z.object({
  saleDate: z.string().optional(),
  payments: z.array(salePaymentSchema).min(1, 'ต้องระบุการชำระเงินอย่างน้อย 1 ช่องทาง'),
  note: z.string().optional().nullable(),
});
