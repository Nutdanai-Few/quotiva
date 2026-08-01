// อ่าน/เขียน JSON ของ QuotivaData แบบ pure (แยกจาก persistence เพื่อทดสอบได้)
import { createEmptyData } from './seed';
import { DB_VERSION, type QuotivaData } from './types';

/** validate + เติมค่าที่ขาดจากไฟล์ กัน crash เมื่อไฟล์เพี้ยน */
export function parseData(json: string): QuotivaData {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new Error('ไฟล์ข้อมูลเสียหาย (ไม่ใช่ JSON ที่ถูกต้อง)');
  }
  if (!raw || typeof raw !== 'object') throw new Error('ไฟล์ข้อมูลไม่ถูกต้อง');
  const d = raw as Partial<QuotivaData>;
  const empty = createEmptyData();
  return {
    version: d.version ?? DB_VERSION,
    company: { ...empty.company, ...d.company },
    settings: { ...empty.settings, ...d.settings },
    customers: d.customers ?? [],
    products: d.products ?? [],
    paymentChannels: d.paymentChannels ?? empty.paymentChannels,
    quotations: d.quotations ?? [],
    sales: d.sales ?? [],
    manualEntries: d.manualEntries ?? [],
    dailyOpenings: d.dailyOpenings ?? [],
    counters: { ...empty.counters, ...d.counters },
  };
}

export function serialize(data: QuotivaData): string {
  return JSON.stringify(data, null, 2);
}
