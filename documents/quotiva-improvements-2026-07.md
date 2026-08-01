# Quotiva — ชุดปรับปรุง (ก.ค. 2026)

## Feature specification
ปรับปรุง 4 จุดตามที่ผู้ใช้แจ้ง:
1. **PDF ใบเสนอราคา** — ออกแบบใหม่ให้สวย/เป็นทางการตามไฟล์อ้างอิง (`บราเดอร์ ออโต้พาร์ทส์.pdf`) และเพิ่มช่องลงนาม/อนุมัติ
2. **หน้าใบเสนอราคา** — แก้ปุ่ม "ลบ" ล้นออกนอกการ์ด และ **ตัดแนวคิดวันหมดอายุออกทั้งหมด**
3. **Dashboard** — การ์ดกราฟ 2 อันล่าง (โดนัท + บิลวันนี้) ให้สูงเท่ากัน
4. **สรุปยอดขาย** — เพิ่มรายรับ/รายจ่าย manual (รวมเข้ายอดขายเลย), เปลี่ยนคำ "ส่งออก CSV" → "ส่งออก Excel", เพิ่มเงินตั้งต้นเงินสดรายวัน + คำนวณเงินสดคงเหลือปลายวัน

## Scope & out of scope
**In scope**
- รื้อ `web/src/pdf/quotationPdf.ts` ใหม่ทั้งไฟล์ + ฟิลด์ค่าเริ่มต้นเงื่อนไข/ผู้เสนอราคา/ลายเซ็น
- แก้ layout ปุ่มการ์ดใบเสนอราคา + ตัด UI วันหมดอายุ (list, edit, PDF, ตัวกรอง "ใกล้หมดอายุ")
- แก้ CSS ให้การ์ด dashboard สูงเท่ากัน
- โครงสร้างข้อมูลใหม่: `manualEntries` (รายรับ/รายจ่าย), `dailyOpenings` (เงินตั้งต้น)
- Reports: ฟอร์มรายรับ/รายจ่าย, การ์ดกระทบยอดเงินสดรายวัน, ปุ่มส่งออก Excel (.xls)

**Out of scope**
- ไม่ทำ workflow อนุมัติสถานะในระบบ (ผู้ใช้เลือก "ช่องลงนามใน PDF" เท่านั้น)
- ไม่แตะ backend เดิม (`src/`) ซึ่งไม่ได้ใช้งานแล้ว — แอปจริงคือ `web/`
- ไม่ลบฟิลด์ `expireDate`/`quotationValidDays` ออกจาก data model (เก็บไว้เพื่อไม่ให้ logic/เทสต์เดิมพัง) แต่ซ่อนจาก UI ทั้งหมด

## การตัดสินใจจากผู้ใช้ (คำถามที่เคลียร์แล้ว)
- **อนุมัติ PDF** = ช่องลงนามในเอกสาร (ผู้เสนอราคา + ผู้อนุมัติ) ตามไฟล์อ้างอิง
- **หมดอายุ** = ไม่ต้องมีวันหมดอายุเลย → ตัดออกจาก UI
- **รายรับ/รายจ่าย manual** = รวมเข้ายอดขายเลย (income เพิ่มยอด, expense ลดยอด, แยกช่องทางสด/โอน)
- **เงินสดคงเหลือปลายวัน** = เงินตั้งต้น + ขายเงินสด + รายรับสด − รายจ่ายสด
  (หมายเหตุ: คำตอบผู้ใช้พิมพ์เครื่องหมายลบไว้หน้าวงเล็บ แต่ใช้บวกจึงจะได้ "เงินคงเหลือจริง" — แสดงแยกบรรทัดให้เห็นเครื่องหมายชัดเจน รอผู้ใช้ยืนยันถ้าต้องการตามที่พิมพ์)

## Data model changes (`web/src/db/types.ts`)
```ts
interface Company { …; nameEn: string | null; signatureDataUrl: string | null; }
interface AppSettings { …; termLeadTime: string; termValidity: string; termPayment: string; preparedBy: string; }
interface ManualEntry { id; date: 'YYYY-MM-DD'; kind: 'income'|'expense'; channelType: 'cash'|'transfer'; amount: number; note: string|null; createdAt: string; }
interface DailyOpening { date: 'YYYY-MM-DD'; openingCash: number; }
interface Counters { …; manualEntry: number; }
interface QuotivaData { …; manualEntries: ManualEntry[]; dailyOpenings: DailyOpening[]; }
```
Migration: `seed.createEmptyData` เติม default; `serialize.parseData` เติม `manualEntries ?? []`, `dailyOpenings ?? []` — ไฟล์เก่าอ่านได้อัตโนมัติ (spread `{...empty, ...d}`)

## Operations (`web/src/db/operations.ts`)
- `addManualEntry`, `deleteManualEntry`, `setDailyOpening`
- `summarizeSales` / `dailySalesSeries` — รวม manualEntries (income +, expense −) ตามช่องทาง
- `cashReconciliation(data, date)` → { opening, cashSales, cashIncome, cashExpense, ending }
- `salesExcel(data, from, to)` → HTML table string (เปิดใน Excel ได้, มี BOM/utf-8)

## UI
- **QuotationList**: ปุ่ม 2 แถว (ปิดการขายเต็มแถว, แล้ว แก้ไข/PDF/ลบ) — ไม่ล้น; ตัด badge/ตัวกรองหมดอายุ
- **Dashboard/CSS**: `.dash-cols { align-items: stretch }` + การ์ดสูง 100%
- **Reports**: การ์ด "รายรับ/รายจ่ายเพิ่มเติม" (ฟอร์ม+ลิสต์), การ์ด "กระทบยอดเงินสดรายวัน", ปุ่ม "⬇ ส่งออก Excel"
- **Settings**: ฟิลด์เงื่อนไข (ระยะเวลาดำเนินการ/กำหนดยืนราคา/เงื่อนไขการชำระ/ชื่อผู้เสนอราคา) แทนช่อง "อายุใบเสนอราคา"
- **Company**: ชื่อภาษาอังกฤษ + อัปโหลดลายเซ็นผู้เสนอราคา

## Testing strategy
- เพิ่มเทสต์ใน `operations.test.ts`: manual entry รวมเข้ายอด, ช่องทางสด/โอน, `cashReconciliation`, `salesExcel`
- รัน `pnpm test` ให้ผ่าน + typecheck (`tsc`)

## Todo
- [x] types + seed + serialize
- [x] operations + tests (56 tests ผ่าน)
- [x] quotationPdf redesign + ช่องลงนาม ผู้เสนอราคา/ผู้อนุมัติ
- [x] QuotationList (ปุ่ม 2 แถวไม่ล้น + ตัดหมดอายุ)
- [x] Dashboard CSS (การ์ดล่างสูงเท่ากัน — วัดได้ 347=347)
- [x] Reports (manual + reconcile + Excel)
- [x] Settings + Company fields
- [x] รันเทสต์ + typecheck + verify ใน browser (Playwright)

## บันทึกเพิ่มเติม (ระหว่างทำ)
- **เจอ+แก้บั๊ก latent**: store mutate ข้อมูลแบบ in-place (อ้างอิง object เดิม) แล้ว bump `rev`
  เท่านั้น → `useMemo([data])` ไม่ recompute เมื่อเพิ่ม manual entry ทำให้ KPI อัปเดตแต่ลิสต์ค้าง
  แก้โดยคำนวณสดใน Reports (ไม่ memo กับ `data`)
- **สูตรเงินสดคงเหลือ**: ใช้ `เงินตั้งต้น + ขายสด + รายรับสด − รายจ่ายสด` (ให้ผลเป็นเงินคงเหลือจริง
  ต่างจากที่ผู้ใช้พิมพ์เครื่องหมายลบหน้าวงเล็บ) แสดงแยกบรรทัดพร้อมเครื่องหมาย — **รอผู้ใช้ยืนยัน**
  ถ้าต้องการตามที่พิมพ์เป๊ะ ปรับที่ `cashReconciliation()` บรรทัดเดียว
