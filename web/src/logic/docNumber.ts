/**
 * บริการออกเลขที่เอกสารอัตโนมัติ (port จาก backend เดิม src/services/docNumber.ts)
 * รูปแบบ default: {PREFIX}-{YYYYMM}-{SEQ4} เช่น QT-202607-0001
 */

export interface DocNumberParts {
  prefix: string;
  date: Date;
  seq: number;
}

/** เติมเลข 0 ด้านหน้าให้ครบตามจำนวนหลัก */
function pad(n: number, width: number): string {
  return String(n).padStart(width, '0');
}

/**
 * แปลง template + ส่วนประกอบ -> เลขที่เอกสาร
 * รองรับ token: {PREFIX} {YYYY} {MM} {YYYYMM} {SEQ4} {SEQ}
 */
export function formatDocNumber(template: string, parts: DocNumberParts): string {
  const yyyy = parts.date.getFullYear();
  const mm = pad(parts.date.getMonth() + 1, 2);
  return template
    .replace(/\{PREFIX\}/g, parts.prefix)
    .replace(/\{YYYYMM\}/g, `${yyyy}${mm}`)
    .replace(/\{YYYY\}/g, String(yyyy))
    .replace(/\{MM\}/g, mm)
    .replace(/\{SEQ4\}/g, pad(parts.seq, 4))
    .replace(/\{SEQ\}/g, String(parts.seq));
}
