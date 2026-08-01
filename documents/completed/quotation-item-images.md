# ฟีเจอร์: แนบ/วางรูปภาพในรายการใบเสนอราคา (Quotation Item Images)

> **หมายเหตุสำคัญ (แอปที่ deploy จริง):** ผลิตภัณฑ์ที่ใช้งานจริงคือ **React SPA ในโฟลเดอร์ `web/`**
> (deploy ขึ้น GitHub Pages ผ่าน `.github/workflows/deploy.yml` — ข้อมูลเก็บเป็นไฟล์ JSON บนเครื่อง
> ผ่าน File System Access API / IndexedDB ไม่มี backend). เวอร์ชัน backend + `public/` เดิมเป็นของก่อน
> migration และ **ไม่ได้ deploy**.
>
> ฟีเจอร์นี้ถูก implement ใน **`web/`** เป็นหลัก โดยเก็บรูปเป็น **data URL (base64) ต่อรายการ**
> ในไฟล์ข้อมูล (แนวเดียวกับ `logoDataUrl`/`signatureDataUrl` ของบริษัท) — ไม่มี upload endpoint.
> ส่วนของ backend/`public/` (upload endpoint + คอลัมน์ `image_path`) ยังคงไว้และทดสอบผ่าน แต่เป็นแอปที่ไม่ได้ deploy.
>
> **ไฟล์ที่แก้ใน `web/`:** `src/db/types.ts` (+`imageDataUrl`), `src/db/operations.ts` (create/update),
> `src/logic/validators.ts`, `src/pages/QuotationEdit.tsx` (ปุ่มแนบ + paste + thumbnail),
> `src/pdf/quotationPdf.ts` (รูปในเซลล์รายการ), `src/styles.css`, `src/db/operations.test.ts` (regression).

## Feature specification
เพิ่มความสามารถให้ผู้ใช้แนบรูปภาพประกอบใน **แต่ละรายการ (line item)** ของใบเสนอราคา
เพื่อให้ลูกค้าเห็นภาพสินค้า/ตัวอย่างงานประกอบราคา รูปที่แนบจะแสดงทั้งในหน้าจอสร้าง
ใบเสนอราคาและใน PDF ที่พิมพ์/ส่งให้ลูกค้า

รองรับการเพิ่มรูป 2 วิธี:
1. เลือกไฟล์จากเครื่อง (file picker)
2. **วางรูปที่คัดลอกมา (paste, Ctrl+V)** — เช่น จับภาพหน้าจอหรือคัดลอกรูปจากที่อื่น

## Scope & out of scope
**In scope**
- รูปภาพ 1 รูปต่อ 1 รายการในใบเสนอราคา
- อัปโหลดผ่าน endpoint กลาง เก็บไฟล์ลงดิสก์ที่ `public/uploads/` และเก็บ path ใน DB
- แนบด้วยการเลือกไฟล์ และการวาง (paste) รูปที่คัดลอกมา
- แสดง thumbnail ในหน้าสร้าง + ปุ่มลบรูป
- ฝังรูป (inline base64) ในไฟล์ PDF

**Out of scope**
- หลายรูปต่อรายการ (รองรับ 1 รูป/รายการในเวอร์ชันนี้)
- รูปภาพระดับเอกสาร (แกลเลอรีท้ายใบ / รูปในหมายเหตุ)
- การครอป/แก้ไข/หมุนรูปในระบบ
- CDN / cloud storage (เก็บลงดิสก์ในเครื่องเซิร์ฟเวอร์)
- การลบไฟล์กำพร้า (orphan cleanup) เมื่อรายการถูกลบ — เก็บไว้เป็นงานภายหลัง

## User stories
- ในฐานะ**พนักงานขาย** ฉันอยากแนบรูปสินค้าในแต่ละรายการ เพื่อให้ลูกค้าเห็นภาพสินค้าที่เสนอราคาชัดเจน
- ในฐานะ**พนักงานขาย** ฉันอยากวางภาพหน้าจอ/รูปที่คัดลอกมาได้ทันที เพื่อไม่ต้องเซฟไฟล์ก่อนแล้วค่อยเลือก
- ในฐานะ**ลูกค้า** ฉันอยากเห็นรูปประกอบในใบเสนอราคา PDF เพื่อเข้าใจสิ่งที่จะได้รับ

## Acceptance criteria
- [x] แต่ละบรรทัดรายการมีปุ่ม "แนบรูป" และรองรับการวาง (paste) รูปในบรรทัดนั้น
- [x] เมื่อแนบ/วางรูปแล้ว แสดง thumbnail ทันที พร้อมปุ่มลบ (✕)
- [x] บันทึกใบเสนอราคาแล้ว `imagePath` ถูกเก็บกับรายการนั้นใน DB (ยืนยัน E2E: รายการ 1 มี path, รายการ 2 = null)
- [x] เปิด PDF แล้วรูปแสดงในบรรทัดของรายการที่แนบ (PDF 200, ฝัง base64)
- [x] อัปโหลดไฟล์ที่ไม่ใช่รูปภาพ → ถูกปฏิเสธด้วย 400
- [x] รายการที่ไม่มีรูปยังทำงานปกติทุกจุด (backward compatible)

## Architecture & technical design
- **DB**: เพิ่มคอลัมน์ `image_path VARCHAR NULL` ในตาราง `quotation_item` (Prisma: `QuotationItem.imagePath`)
- **Upload endpoint**: `POST /api/uploads` รับ JSON `{ dataUrl }` (data URL แบบ base64),
  ตรวจ mime ว่าเป็นรูป, ถอดรหัส base64, เขียนไฟล์ลง `public/uploads/<uuid>.<ext>`,
  คืน `{ path: "/uploads/<uuid>.<ext>" }`. ใช้ JSON body (ไม่เพิ่ม dependency เช่น multer)
  รองรับทั้ง file-picker และ paste เพราะทั้งคู่แปลงเป็น data URL ฝั่ง client ได้
- **Static serving**: `public/uploads/` เสิร์ฟผ่าน `express.static(publicDir)` ที่มีอยู่แล้ว
- **Frontend** (`public/quotations/new.html`): แต่ละ row มี image toolbar (ปุ่มเลือกไฟล์ + paste + thumbnail + ลบ)
  เก็บ `imagePath` ใน rowObj และส่งไปกับ payload ตอนบันทึก
- **PDF** (`src/lib/pdf.ts`): `renderQuotationPdf` อ่านไฟล์รูปจากดิสก์ แปลงเป็น data URL
  (`imageDataUrl`) ก่อนสร้าง HTML เพราะ puppeteer `setContent` ไม่มี base URL ให้ resolve path สัมพัทธ์
  `quotationHtml` (sync, เทสได้) แสดง `<img>` เมื่อมี `it.imageDataUrl`

## API contract
### POST /api/uploads
Request: `{ "dataUrl": "data:image/png;base64,iVBORw0..." }`
- 201 → `{ success: true, data: { path: "/uploads/<uuid>.png" } }`
- 400 → dataUrl ว่าง/ไม่ใช่รูปภาพ/ชนิดไม่รองรับ

### POST /api/quotations และ PUT /api/quotations/:id (แก้ไข field เดิม)
- `items[].imagePath?: string | null` — เพิ่มฟิลด์นี้ในแต่ละรายการ

## Database changes
- Migration ใหม่: `ALTER TABLE quotation_item ADD COLUMN image_path VARCHAR(191) NULL;`
- ไม่ต้อง backfill (NULL = ไม่มีรูป)

## UI/UX considerations
- Thumbnail ขนาดเล็ก (~สูง 48px) ใต้ช่องชื่อรายการ ไม่รบกวน layout ตาราง
- สถานะ: ว่าง (ปุ่มแนบ) / กำลังอัปโหลด (disable + ข้อความ) / มีรูป (thumbnail + ✕)
- Paste ทำงานเมื่อโฟกัสอยู่ในช่องชื่อรายการของบรรทัดนั้น
- ชนิดที่รองรับ: png, jpeg, gif, webp

## Security considerations
- ตรวจ mime ผ่าน regex ของ data URL + whitelist ชนิดรูป, ปฏิเสธชนิดอื่น (กัน upload สคริปต์)
- ตั้งชื่อไฟล์ด้วย UUID + นามสกุลจาก whitelist เท่านั้น (กัน path traversal / ชื่อไฟล์อันตราย)
- จำกัดขนาด: `express.json({ limit: '5mb' })` เดิม → รูป ~3.7MB หลังถอด base64
- HTML escape ใน PDF มีอยู่แล้ว; `imageDataUrl` เป็น data URL ที่เราสร้างเองจากไฟล์บนดิสก์

## Performance considerations
- เก็บ path ใน DB (ไม่ใช่ base64) → DB เบา, query เร็ว
- PDF อ่านไฟล์เท่าที่มีรูปในเอกสารนั้น

## Edge cases & error handling
- ไฟล์รูปหายจากดิสก์ตอนสร้าง PDF → ข้ามรูปนั้น (ไม่ทำให้ PDF ล้ม)
- dataUrl ผิดรูปแบบ → 400
- รายการไม่มีรูป → ไม่แสดง `<img>`, ไม่ส่ง imagePath

## Testing strategy
- `app.test.ts`: POST /api/uploads ที่ไม่มี dataUrl / dataUrl ไม่ใช่รูป → 400
- `src/routes/uploads.test.ts`: อัปโหลด png 1x1 สำเร็จ → คืน path และไฟล์ถูกเขียน (แล้วลบทิ้ง)
- `pdf.test.ts`: มี `imageDataUrl` → HTML มี `<img`; ไม่มี → ไม่มีรูปในบรรทัด
- validators: `imagePath` optional ไม่ทำให้ payload เดิมพัง

## Dependencies
- ไม่มี dependency ใหม่ (ใช้ node fs/crypto ที่มีอยู่)

## Migration & rollback plan
- Deploy: รัน `prisma migrate deploy` เพื่อเพิ่มคอลัมน์ (nullable, ปลอดภัย)
- Rollback: คอลัมน์ nullable ไม่กระทบโค้ดเดิม; หากต้องถอน ลบคอลัมน์ + revert โค้ด

## Open questions
- ต้องการหลายรูปต่อรายการในอนาคตหรือไม่? (ตอนนี้ 1 รูป/รายการ)
- ต้องการลบไฟล์กำพร้าอัตโนมัติเมื่อแก้/ลบรายการหรือไม่?

## Todo list
- [x] เอกสารฟีเจอร์
- [x] Prisma schema + migration (`imagePath`) — `20260801000000_quotation_item_image`
- [x] Upload endpoint + validators + ลงทะเบียน route (`src/routes/uploads.ts`)
- [x] เดินสาย `imagePath` ใน quotations route (create/update)
- [x] Frontend new.html (แนบไฟล์ + paste + thumbnail + ลบ)
- [x] PDF แสดงรูป (inline base64)
- [x] เทสครบและรันผ่าน (15/15 ในไฟล์ที่เกี่ยวข้อง; web/ เดิม fail อยู่ก่อนแล้ว)
