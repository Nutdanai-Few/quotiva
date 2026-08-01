/**
 * บริการคำนวณยอดและ VAT — pure functions (ทดสอบได้ง่าย)
 *
 * โหมด VAT:
 *  - "included": ราคาที่กรอกรวม VAT อยู่แล้ว -> ถอด VAT ออกมาแสดง
 *  - "none":     แยก = ไม่คิด/ไม่คำนวณ VAT (vatAmount = 0)
 */

export type VatMode = 'included' | 'none';

export interface LineInput {
  quantity: number;
  unitPrice: number;
  discount?: number;
}

export interface CalcResult {
  subtotal: number; // รวมราคาก่อนหักส่วนลด = Σ(quantity × unitPrice)
  discountTotal: number; // รวมส่วนลดทุกบรรทัด
  net: number; // subtotal − discountTotal
  vatAmount: number; // ภาษีที่คำนวณได้ (0 เมื่อ mode = none)
  grandTotal: number; // ยอดสุทธิที่ต้องชำระ (= net ทั้งสองโหมด)
  lineTotals: number[]; // ยอดรวมต่อบรรทัด (gross − discount)
}

/** ปัดเป็นทศนิยม 2 ตำแหน่งแบบปลอดภัยจาก floating point */
export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * คำนวณยอดรวมของเอกสารจากรายการบรรทัด
 * @param lines รายการสินค้า/บริการ
 * @param vatMode โหมด VAT
 * @param vatRate อัตราภาษี (%) — มีผลเฉพาะ mode = "included"
 */
export function calcTotals(
  lines: LineInput[],
  vatMode: VatMode,
  vatRate: number,
): CalcResult {
  const lineTotals: number[] = [];
  let subtotal = 0;
  let discountTotal = 0;

  for (const line of lines) {
    const qty = Number(line.quantity) || 0;
    const price = Number(line.unitPrice) || 0;
    const discount = Number(line.discount) || 0;

    const gross = round2(qty * price);
    const lineTotal = round2(gross - discount);

    subtotal = round2(subtotal + gross);
    discountTotal = round2(discountTotal + discount);
    lineTotals.push(lineTotal);
  }

  const net = round2(subtotal - discountTotal);

  let vatAmount = 0;
  if (vatMode === 'included' && vatRate > 0) {
    // ราคารวม VAT แล้ว -> ถอด VAT: vat = net × rate / (100 + rate)
    vatAmount = round2((net * vatRate) / (100 + vatRate));
  }

  // grandTotal = net ทั้งสองโหมด
  // (included: net คือราคารวม VAT อยู่แล้ว / none: ไม่มี VAT)
  const grandTotal = net;

  return { subtotal, discountTotal, net, vatAmount, grandTotal, lineTotals };
}
