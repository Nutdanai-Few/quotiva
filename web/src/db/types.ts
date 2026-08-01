// โครงสร้างข้อมูลทั้งหมดของ Quotiva (เทียบเท่า Prisma schema เดิม)
// เก็บทั้งก้อนเป็น JSON object เดียวลงไฟล์บนดิสก์

export type VatMode = 'included' | 'none';
export type PaymentType = 'cash' | 'transfer';
export type QuotationStatus =
  | 'draft'
  | 'sent'
  | 'accepted'
  | 'rejected'
  | 'expired'
  | 'converted';

export interface Company {
  name: string;
  nameEn: string | null; // ชื่อภาษาอังกฤษ (แสดงใต้ชื่อไทยในหัวเอกสาร)
  taxId: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  logoDataUrl: string | null; // โลโก้เก็บเป็น data URL (ไม่มี backend เก็บไฟล์)
  signatureDataUrl: string | null; // ลายเซ็นผู้เสนอราคา (data URL, ไม่บังคับ)
}

export interface AppSettings {
  vatRate: number;
  vatMode: VatMode;
  quotationPrefix: string;
  quotationNoFormat: string;
  quotationValidDays: number; // ใช้คำนวณ expireDate ภายใน (ไม่แสดงใน UI แล้ว)
  currency: string;
  // เงื่อนไข/ลงนาม — ใช้เป็นค่าเริ่มต้นในเอกสาร PDF
  termLeadTime: string; // ระยะเวลาดำเนินการ
  termValidity: string; // กำหนดยืนราคา
  termPayment: string; // เงื่อนไขการชำระ
  preparedBy: string; // ชื่อผู้เสนอราคา (ใต้ช่องลงนาม)
}

export interface Customer {
  id: number;
  name: string;
  taxId: string | null;
  address: string | null;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  note: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: number;
  name: string;
  unit: string;
  unitPrice: number;
  vatApplicable: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentChannel {
  id: number;
  name: string;
  type: PaymentType;
  bankAccount: string | null;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface QuotationItem {
  productId: number | null;
  description: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  lineTotal: number;
  vatApplicable: boolean;
  imageDataUrl: string | null; // รูปประกอบรายการ (data URL, ไม่บังคับ) — แนบไฟล์หรือวาง (paste) ได้
}

export interface Quotation {
  id: number;
  quotationNo: string;
  customerId: number;
  issueDate: string; // ISO date
  expireDate: string; // ISO date
  status: QuotationStatus;
  vatMode: VatMode;
  vatRate: number;
  subtotal: number;
  discountTotal: number;
  vatAmount: number;
  grandTotal: number;
  note: string | null;
  items: QuotationItem[];
  createdAt: string;
  updatedAt: string;
}

export interface SalePayment {
  paymentChannelId: number;
  amount: number;
}

export interface Sale {
  id: number;
  saleNo: string;
  quotationId: number | null;
  customerId: number | null;
  saleDate: string; // ISO
  subtotal: number;
  discountTotal: number;
  vatAmount: number;
  grandTotal: number;
  note: string | null;
  payments: SalePayment[];
  createdAt: string;
}

/** รายรับ/รายจ่ายที่บันทึกเอง (นอกเหนือจากใบเสนอราคา) — รวมเข้ายอดขาย */
export interface ManualEntry {
  id: number;
  date: string; // YYYY-MM-DD (local)
  kind: 'income' | 'expense';
  channelType: PaymentType; // 'cash' | 'transfer'
  amount: number; // จำนวนบวกเสมอ (kind เป็นตัวบอกทิศทาง)
  note: string | null;
  createdAt: string;
}

/** เงินสดตั้งต้นของแต่ละวัน (ไว้กระทบยอดเงินสดคงเหลือปลายวัน) */
export interface DailyOpening {
  date: string; // YYYY-MM-DD
  openingCash: number;
}

/** เลขนับ id ล่าสุดต่อ entity + running seq ของเอกสาร */
export interface Counters {
  customer: number;
  product: number;
  paymentChannel: number;
  quotation: number;
  sale: number;
  manualEntry: number;
  quotationRunningSeq: number;
  saleRunningSeq: number;
}

export const DB_VERSION = 1 as const;

/** ข้อมูลทั้งก้อนที่เก็บลงไฟล์ */
export interface QuotivaData {
  version: number;
  company: Company;
  settings: AppSettings;
  customers: Customer[];
  products: Product[];
  paymentChannels: PaymentChannel[];
  quotations: Quotation[];
  sales: Sale[];
  manualEntries: ManualEntry[];
  dailyOpenings: DailyOpening[];
  counters: Counters;
}
