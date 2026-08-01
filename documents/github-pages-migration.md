# Quotiva — ย้ายไปรันบน GitHub Pages (Static + Local File, ไม่มี backend)

> สถานะ: กำลังทำ (In progress) · เริ่ม 2026-07-30
> เป้าหมาย: เปิดใช้ผ่านลิงก์ GitHub Pages, **ฟรีตลอด ไม่มีวันหมดอายุ ไม่มีบริการภายนอก**

---

## 1. Feature specification — ทำอะไร & ทำไม

เดิม Quotiva เป็น **Express + Prisma + MySQL** + Puppeteer (ออก PDF ฝั่งเซิร์ฟเวอร์) รันบน GitHub Pages ไม่ได้

แผนนี้เปลี่ยนเป็น **Client-only SPA ที่เก็บข้อมูลเป็นไฟล์จริงบนดิสก์**:

- **Frontend**: React + Vite + TypeScript → build static → GitHub Pages
- **Storage**: **File System Access API** — เก็บข้อมูลทั้งหมดเป็นไฟล์ `.json` บนดิสก์เครื่องผู้ใช้ (Chrome/Edge)
  - fallback: IndexedDB สำหรับเบราว์เซอร์ที่ไม่รองรับ
- **Business logic**: รันในเบราว์เซอร์ทั้งหมด (port มาจาก `src/services`, `src/lib`)
- **PDF**: `pdfmake` ฝั่ง browser + ฝังฟอนต์ไทย (Sarabun)
- **ไม่มี** backend, ไม่มี login, ไม่มีบริการภายนอก

**ทำไมแนวนี้**: ตรงเงื่อนไข "ฟรี + ไม่มีวันหมดอายุ" ที่สุด — Supabase free จะ pause เมื่อไม่ใช้เกิน ~7 วัน, ส่วน local file ไม่มีข้อจำกัดใด ๆ

---

## 2. Scope & out of scope

**In scope**
- โครง React+Vite + GitHub Actions deploy ขึ้น Pages (`base:'/quotiva/'`, HashRouter)
- Storage layer: File System Access (หลัก) + IndexedDB (fallback) + Export/Import `.json`
- Data model + seed ค่าเริ่มต้น (app_settings, company placeholder, ช่องทางเงินสด/เงินโอน)
- ย้าย logic: VAT/totals, ออกเลขเอกสาร, convert-to-sale
- ย้าย 8 หน้าจอเดิมเป็น React pages
- PDF ใบเสนอราคา client-side (ฟอนต์ไทย)
- รายงานสรุปยอดขาย (คำนวณในเบราว์เซอร์)

**Out of scope**
- คงโค้ด Express/Prisma/MySQL เดิมไว้ (deprecate ไม่ลบ เผื่ออ้างอิง — ยังรันแบบเดิมได้)
- Sync ข้ามเครื่อง/หลายผู้ใช้แบบ real-time — **ข้อมูลต่างคนต่างเครื่อง (ยืนยันแล้ว)**
- Login / auth / สิทธิ์ผู้ใช้
- รองรับ Firefox/Safari แบบเต็ม (ใช้ได้แต่ต้องพึ่ง IndexedDB + backup เอง)
- ย้ายข้อมูลจาก MySQL เดิม (เริ่มใหม่)

---

## 3. User stories

- ในฐานะ**เจ้าของกิจการ** อยากเปิดแอปผ่านลิงก์ GitHub Pages บน Chrome/Edge แล้วใช้งานได้ทันที ไม่ต้องติดตั้งอะไร
- ในฐานะ**ผู้ใช้** อยากให้ข้อมูลเก็บเป็นไฟล์บนเครื่องตัวเอง ล้าง cache แล้วไม่หาย
- ในฐานะ**ผู้ใช้** อยาก backup/ย้ายเครื่องได้ด้วยการ copy ไฟล์ หรือ Export/Import

---

## 4. Acceptance criteria

- [ ] เปิด `https://<user>.github.io/quotiva/` บน Chrome/Edge แล้วใช้งานได้ครบ ไม่มี backend
- [ ] เลือกไฟล์เก็บข้อมูลครั้งเดียว จากนั้นทุกการบันทึกเขียนลงไฟล์อัตโนมัติ
- [ ] ปิดแท็บ/รีสตาร์ตเบราว์เซอร์แล้วเปิดใหม่ → จำไฟล์เดิมได้ (persist handle) แค่ขอสิทธิ์อีกครั้ง
- [ ] ล้าง cache เบราว์เซอร์ → ข้อมูลไม่หาย (เพราะเป็นไฟล์บนดิสก์)
- [ ] ออกใบเสนอราคาได้เลขที่ถูกต้อง `QT-YYYYMM-0001` และ +1 ไม่ซ้ำ
- [ ] convert เป็นการขาย: ยอดชำระต้องเท่ายอดบิล ไม่งั้น error; สำเร็จแล้ว quotation = converted
- [ ] โหลด PDF ใบเสนอราคา **ภาษาไทยอ่านออก** layout เทียบเท่าเดิม
- [ ] Export → ได้ไฟล์ `.json`; Import ไฟล์นั้นกลับมาได้ข้อมูลเดิม
- [ ] refresh หน้าลึกไม่ 404 (HashRouter)
- [ ] push main → GitHub Actions build + deploy อัตโนมัติ
- [ ] test ผ่าน + coverage 95%+ (logic layer)

---

## 5. Architecture & technical design

```
Browser (React SPA จาก GitHub Pages, Chrome/Edge)
   │
   ├── In-memory store (สถานะทั้งหมด: entities + running seq)
   │
   └── Persistence
        ├── File System Access API  → quotiva-data.json บนดิสก์  (หลัก)
        │     • FileSystemFileHandle เก็บใน IndexedDB เพื่อจำข้ามเซสชัน
        │     • เขียนแบบ debounce ทุกครั้งที่ข้อมูลเปลี่ยน
        └── IndexedDB (fallback ถ้าเบราว์เซอร์ไม่รองรับ FS Access)
```

**Data model** (เทียบเท่า Prisma เดิม แต่เป็น TS types + arrays ใน JSON):
`company` (1), `appSettings` (1), `customers[]`, `products[]`, `paymentChannels[]`,
`quotations[]` (มี `items[]` ฝังใน), `sales[]` (มี `payments[]` ฝังใน)
- id: เลขเพิ่มอัตโนมัติต่อ entity (เก็บ counter ใน store)
- เงิน: เก็บเป็น number, คำนวณผ่าน `round2` กัน float (port เดิม)
- วันที่: เก็บเป็น ISO string

**Logic ที่ port มาตรง ๆ** (เป็น pure function อยู่แล้ว):
- `logic/vat.ts` ← `src/services/vat.ts` (calcTotals, round2)
- `logic/docNumber.ts` ← `src/services/docNumber.ts` (formatDocNumber)
- `logic/validators.ts` ← `src/lib/validators.ts` (zod schemas)

**Logic ที่เขียนใหม่ให้ทำงานบน store** (เดิมอยู่ใน route + $transaction):
- `createQuotation()` — คำนวณ totals, ออกเลข (seq+1), insert; **atomic โดยธรรมชาติ** (JS single-thread)
- `updateQuotation()` — คงเลขเดิม คำนวณใหม่ (ห้ามแก้ถ้า converted)
- `convertToSale()` — ตรวจ `paidTotal == grandTotal`, สร้าง sale+payments, ออกเลข SL, set converted
- `reports` — group ยอดขายตามวัน/ช่องทาง คำนวณในเบราว์เซอร์

**PDF**: `pdf/quotationPdf.ts` แปลง layout จาก `src/lib/pdf.ts` (HTML) → pdfmake docDefinition; ฝังฟอนต์ Sarabun เป็น vfs

**Routing**: `HashRouter`, `base:'/quotiva/'`

---

## 6. Storage / "DB" changes

- ไม่มี SQL แล้ว — ข้อมูลทั้งก้อนเป็น JSON object เดียว (`{ version, company, settings, customers, ... , seq }`)
- มี `version` ไว้รองรับ migration รูปแบบไฟล์ในอนาคต
- seed ครั้งแรกเมื่อไฟล์ว่าง: app_settings default, company placeholder, ช่องทาง เงินสด/เงินโอน (port จาก `prisma/seed.ts`)

---

## 7. UI/UX considerations

- 8 หน้า → React: dashboard, quotations(list/new-edit), master(company/settings/customers/products/payment-channels), reports
- Shell + sidebar เหมือนเดิม (port `renderShell`/NAV จาก `app.js`)
- แถบสถานะไฟล์: แสดงว่ากำลังเซฟที่ไฟล์ไหน + ปุ่ม "เลือกไฟล์" / "Export" / "Import"
- ครั้งแรกที่ยังไม่เลือกไฟล์ → หน้าต้อนรับให้เลือก/สร้างไฟล์เก็บข้อมูล
- คง toast, สถานะ loading/empty/error
- style: port `public/assets/css/style.css`

---

## 8. Security considerations

- ไม่มี backend/secret/key ใด ๆ ในระบบ — ความเสี่ยงต่ำ
- ข้อมูลอยู่บนเครื่องผู้ใช้เท่านั้น ไม่ส่งออกไปไหน (privacy ดี)
- ระวัง XSS ในการ render ค่าที่ผู้ใช้กรอก — React escape ให้อยู่แล้ว; PDF ใช้ pdfmake (ไม่ใช่ innerHTML) จึงปลอดภัยกว่าเดิม

---

## 9. Performance considerations

- ข้อมูลระดับ SME (พัน–หมื่นแถว) โหลดทั้งไฟล์เข้า memory ได้สบาย
- เขียนไฟล์แบบ debounce (เช่น 300ms) กันเขียนถี่
- pdfmake + ฟอนต์ (~ไม่กี่ร้อย KB) → lazy-load ตอนกดออก PDF เท่านั้น

---

## 10. Edge cases & error handling

- ผู้ใช้ยังไม่ให้สิทธิ์ไฟล์ / ถอนสิทธิ์ → แจ้งและขอสิทธิ์ใหม่ (`requestPermission`)
- ไฟล์ถูกแก้จากภายนอก/เสียหาย → validate schema ตอนโหลด, กัน crash
- convert ซ้ำ / ยอดชำระไม่ตรง → reject พร้อมข้อความ (คงกติกาเดิม)
- ยังไม่ตั้งชื่อบริษัท → ห้ามออก PDF
- เบราว์เซอร์ไม่รองรับ FS Access → สลับไป IndexedDB + เตือนให้ Export ประจำ
- ฟอนต์ยังโหลดไม่เสร็จตอนออก PDF → รอ vfs พร้อม

---

## 11. Testing strategy

- **Unit (Vitest)**: port test เดิม `vat.test.ts`, `docNumber.test.ts`; เพิ่ม test store logic (createQuotation/convertToSale/seed/import-export)
- **Component**: หน้า new quotation (คำนวณ real-time), convert dialog
- coverage 95%+ ที่ logic/store layer
- Manual: บน Chrome/Edge จริง — เลือกไฟล์, ปิดเปิดใหม่, ล้าง cache, ออก PDF ไทย

---

## 12. Dependencies

- ใหม่: `react`, `react-dom`, `react-router-dom`, `vite`, `@vitejs/plugin-react`, `pdfmake`, `zod` (มีอยู่), ฟอนต์ Sarabun (ttf → base64 vfs)
- อาจใช้: `idb` (wrapper IndexedDB สำหรับเก็บ file handle + fallback), `@types/pdfmake`
- เลิกใช้ (runtime): `express`, `@prisma/client`, `prisma`, `puppeteer`
- ไม่มีบริการภายนอกเลย ✅

---

## 13. Migration & rollback plan

- ทำในโฟลเดอร์ใหม่ `web/` แยกจาก backend เดิม (backend เดิมยังรันได้)
- Deploy: GitHub Actions build `web/` → Pages
- Rollback: ปิด Pages / revert; ข้อมูลผู้ใช้เป็นไฟล์ของเขาเอง ไม่กระทบ

---

## 14. Open questions

**ตอบแล้ว (2026-07-30):**
1. ✅ ไม่ต้อง sync/ทีมเดียว — **ข้อมูลต่างคนต่างเครื่อง**
2. ✅ เริ่มข้อมูลใหม่ (ไม่ย้าย MySQL)
3. ✅ ไม่ใช้บริการภายนอก — เก็บ **ไฟล์จริงบนดิสก์** (File System Access API)
4. ✅ เบราว์เซอร์หลัก: **Chrome/Edge**

**ยังเหลือ:**
5. Repo/ชื่อ: ยืนยันชื่อ repo = `quotiva` ไหม (มีผลกับ `base` ของ Vite)
6. เก็บเป็นไฟล์ `.json` ธรรมดา หรืออยากได้ไฟล์ `.sqlite` (DB จริง เปิดด้วยเครื่องมือ DB ได้ แต่ bundle ใหญ่ขึ้น) — เริ่มด้วย `.json` ก่อน

---

## 15. Todo list

- [x] scaffold `web/` (React+Vite+TS, pnpm, base:'/quotiva/', HashRouter)
- [x] storage layer: types + in-memory store + FS Access + IndexedDB fallback + handle persist
- [x] seed + Export/Import
- [x] port logic: vat / docNumber / validators (+ tests)
- [x] store logic: createQuotation / updateQuotation / convertToSale / reports (+ tests)
- [x] Shell + routing + หน้าต้อนรับเลือกไฟล์
- [x] pages: dashboard, master×5, quotations list/edit, reports
- [x] PDF client-side (pdfmake + Sarabun, lazy-loaded)
- [x] GitHub Actions → Pages
- [x] build ผ่าน + 42 tests + coverage 100% (logic layer) + verify Welcome เรนเดอร์บน Chromium

### เหลือให้ผู้ใช้ทำ / ทดสอบเอง (ต้องใช้ native dialog + repo จริง)
- [ ] ทดสอบ flow เต็มบน Chrome/Edge: สร้างไฟล์ → กรอกข้อมูล → ออก PDF ไทย → convert → ปิด/เปิดใหม่ (จำไฟล์) → ล้าง cache (ไม่หาย)
- [ ] สร้าง GitHub repo ชื่อ `quotiva` → push → เปิด Settings → Pages → Source = GitHub Actions
- [ ] (ถ้าชื่อ repo ไม่ใช่ quotiva) แก้ `base` ใน vite.config.ts
