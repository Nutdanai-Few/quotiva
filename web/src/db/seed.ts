// ข้อมูลเริ่มต้นเมื่อไฟล์ว่าง (port จาก prisma/seed.ts + ค่า default จาก schema เดิม)
import { DB_VERSION, type QuotivaData } from './types';

export function createEmptyData(now: Date = new Date()): QuotivaData {
  const ts = now.toISOString();
  return {
    version: DB_VERSION,
    company: {
      name: 'บริษัทของฉัน (แก้ไขที่หน้าตั้งค่าบริษัท)',
      nameEn: null,
      taxId: null,
      address: null,
      phone: null,
      email: null,
      logoDataUrl: null,
      signatureDataUrl: null,
    },
    settings: {
      vatRate: 7,
      vatMode: 'none',
      quotationPrefix: 'QT',
      quotationNoFormat: '{PREFIX}-{YYYYMM}-{SEQ4}',
      quotationValidDays: 30,
      currency: 'THB',
      termLeadTime: '7 วันทำการ',
      termValidity: 'ภายใน 30 วัน นับจากวันที่เสนอราคา',
      termPayment: 'เงินสด/โอนชำระ',
      preparedBy: '',
    },
    customers: [],
    products: [],
    paymentChannels: [
      {
        id: 1,
        name: 'เงินสด',
        type: 'cash',
        bankAccount: null,
        isActive: true,
        sortOrder: 1,
        createdAt: ts,
        updatedAt: ts,
      },
      {
        id: 2,
        name: 'เงินโอน',
        type: 'transfer',
        bankAccount: null,
        isActive: true,
        sortOrder: 2,
        createdAt: ts,
        updatedAt: ts,
      },
    ],
    quotations: [],
    sales: [],
    manualEntries: [],
    dailyOpenings: [],
    counters: {
      customer: 0,
      product: 0,
      paymentChannel: 2,
      quotation: 0,
      sale: 0,
      manualEntry: 0,
      quotationRunningSeq: 0,
      saleRunningSeq: 0,
    },
  };
}
