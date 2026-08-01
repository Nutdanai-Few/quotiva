# Quotiva — ระบบใบเสนอราคาและบันทึกยอดขายรายวัน

> โปรแกรมสำหรับธุรกิจขนาดเล็กถึงกลาง ใช้ออกใบเสนอราคาที่มีชื่อบริษัทผู้ขายอย่างเป็นทางการ
> บันทึกยอดขายรายวัน แยกช่องทางรับเงิน (เงินสด/เงินโอน) และสรุปรายรับให้เห็นภาพรวมได้ทันที

เอกสารนี้เป็น **Specification (SPEC)** สำหรับการพัฒนา — สรุปขอบเขต, สถาปัตยกรรม, โครงสร้างฐานข้อมูล และ API
สำหรับรายละเอียด UX/persona/flow เต็ม ๆ ดูที่ [`2.UXPilot-quotation-daily-sales-report.md`](./2.UXPilot-quotation-daily-sales-report.md)

---

## 1. ภาพรวม (Overview)

**ปัญหาหลัก:** เจ้าของกิจการต้องพิมพ์ใบเสนอราคาใหม่ทุกครั้งใน Word/Excel ทำให้ชื่อบริษัท เลขที่เอกสาร และการคำนวณผิดพลาดบ่อย และตอนสิ้นวันต้องนั่งรวมยอดจากใบเสร็จกระดาษเพื่อแยกเงินสด/เงินโอนเอง

**เป้าหมาย:**
- ออกใบเสนอราคาที่มีชื่อบริษัท + คำนวณยอดรวม/VAT อัตโนมัติ ภายในไม่กี่นาที
- บันทึกยอดขายรายวันพร้อมระบุช่องทางรับเงิน (เงินสด/เงินโอน) ทันทีที่ปิดการขาย
- ดูสรุปรายรับรายวัน/ช่วงเวลา แยกตามช่องทางรับเงินในหน้าจอเดียว

**กลุ่มผู้ใช้:** เจ้าของร้านค้าขนาดเล็ก-กลาง และพนักงานขายหน้าร้าน

---

## 2. Tech Stack

| Layer | เทคโนโลยี | เหตุผล |
|---|---|---|
| **Front-end** | HTML5 + CSS3 + Vanilla JavaScript (ES Modules) | ตามข้อกำหนดโปรเจกต์ — เบา ไม่ต้อง build, responsive มือถือ/เดสก์ท็อป |
| **Back-end** | **Node.js + Express + TypeScript** | เสิร์ฟ static HTML + REST API ในตัวเดียว, ecosystem ครบ |
| **Database** | **MySQL 8.x** | ตามข้อกำหนดโปรเจกต์ |
| **ORM / Migration** | **Prisma** | จัดการ schema + migration แบบ type-safe (แทนการเขียน SQL manual) |
| **PDF** | **Puppeteer** (render HTML → PDF ขนาด A4) | ใช้ template HTML เดียวกับหน้าเว็บ คุมหน้าตาเอกสารได้ละเอียด |
| **Validation** | Zod | ตรวจ input ฝั่ง API |
| **Testing** | Vitest + Supertest | ทดสอบ unit + integration ตามข้อกำหนด (เป้า coverage 95%+) |

> **หมายเหตุ:** Front-end เป็น HTML ล้วน (ไม่ใช่ React) — ทุกหน้าเป็น static HTML + fetch เรียก REST API

---

## 3. ขอบเขต (Scope)

### ✅ อยู่ในขอบเขต (v1)
- ออก / แก้ไข / ส่งออก PDF ใบเสนอราคา (แสดงชื่อบริษัท ที่อยู่ เลขผู้เสียภาษี โลโก้)
- เพิ่มรายการสินค้า/บริการหลายบรรทัด + คำนวณยอดรวม, ส่วนลด, VAT อัตโนมัติ
- ออกเลขที่เอกสารอัตโนมัติแบบไม่ซ้ำ + วันที่ออก/วันหมดอายุ
- บันทึกการขายรายวัน + ระบุช่องทางรับเงิน (เงินสด/เงินโอน) รองรับ **แบ่งชำระหลายช่องทางในบิลเดียว**
- แปลงใบเสนอราคาที่ลูกค้าตกลง → รายการขาย (ไม่ต้องกรอกซ้ำ)
- หน้าสรุปยอดขายรายวัน/ช่วงเวลา แยกยอดเงินสด/เงินโอน + จำนวนบิล
- **หน้า Master:** จัดการลูกค้า, สินค้า/บริการ, ช่องทางรับเงิน, ข้อมูลบริษัท, ตั้งค่าระบบ

### ❌ นอกขอบเขต (v1)
- ใบกำกับภาษีเต็มรูปแบบ / e-Tax Invoice ที่ยื่นสรรพากรอัตโนมัติ
- ระบบสต๊อก/คลังสินค้า และการตัดสต๊อกอัตโนมัติ
- เชื่อมต่อเครื่อง POS / ลิ้นชักเก็บเงินฮาร์ดแวร์
- ระบบบัญชีแยกประเภทและงบการเงิน
- ชำระเงินออนไลน์/ตัดบัตรผ่านระบบ (บันทึกช่องทางเท่านั้น)
- Multi-company / หลายสาขา (v1 เป็น single company)
- **ระบบ login / สิทธิ์ผู้ใช้ (v1 ไม่มี auth — ใช้งานภายในแบบ single user/เครื่องที่เชื่อถือได้)**

---

## 4. หน้าจอ (Pages / Screens)

### หน้าใช้งานหลัก
| หน้า | Path | รายละเอียด |
|---|---|---|
| แดชบอร์ดยอดขายวันนี้ | `/` | การ์ดยอดขายรวม แยกเงินสด/เงินโอน + จำนวนบิล + ปุ่มลัดสร้างใบเสนอราคา |
| ฟอร์มสร้างใบเสนอราคา | `/quotations/new` | เลือกลูกค้า, เพิ่มรายการสินค้า, คำนวณ VAT เรียลไทม์, ออกเลขเอกสารอัตโนมัติ |
| ตัวอย่าง/ส่งออกใบเสนอราคา | `/quotations/:id/preview` | ตัวอย่างเอกสาร A4 + หัวบริษัท → ส่งออก PDF / แชร์ |
| ปิดการขาย + เลือกช่องทางรับเงิน | `/quotations/:id/close` | แปลงเป็นการขาย + เลือกเงินสด/เงินโอน (รองรับแบ่งชำระ) |
| สรุปยอดขาย/ปิดยอดสิ้นวัน | `/reports/sales` | ยอดรวม แยกเงินสด/เงินโอน, ตัวกรองช่วงเวลา, ส่งออกไฟล์ |

### 🗂️ หน้า Master (ตามที่ร้องขอ)
| หน้า | Path | รายละเอียด |
|---|---|---|
| **ข้อมูลบริษัทตัวเอง** | `/master/company` | ชื่อบริษัท, ที่อยู่, เลขผู้เสียภาษี, เบอร์/อีเมล, อัปโหลดโลโก้ — แสดงบนหัวเอกสารทุกใบ |
| **ตั้งค่าระบบ** | `/master/settings` | อัตรา VAT + โหมดเริ่มต้น (**รวม VAT / แยก = ไม่คิด VAT**), รูปแบบเลขที่เอกสาร, อายุใบเสนอราคา, สกุลเงิน |
| **จัดการลูกค้า** | `/master/customers` | เพิ่ม/แก้ไข/ค้นหาลูกค้า (ชื่อ, ที่อยู่, ผู้ติดต่อ, เบอร์, เลขผู้เสียภาษี) |
| **จัดการสินค้า/บริการ** | `/master/products` | เพิ่ม/แก้ไขรายการ + ราคาต่อหน่วย + หน่วยนับ + มี/ไม่มี VAT |
| **ช่องทางรับเงิน** | `/master/payment-channels` | กำหนดช่องทาง (cash/transfer) + บัญชีปลายทาง |

---

## 5. โครงสร้างฐานข้อมูล (MySQL Schema)

> Schema เริ่มต้นที่เสนอ — ปรับได้ตอน implement จริง ผ่าน Prisma migration
> เงินทุกช่องใช้ `DECIMAL(12,2)` เพื่อความแม่นยำ (ห้ามใช้ FLOAT กับเงิน)

```
company               ← ข้อมูลผู้ขาย (single row ใน v1)
  id, name, tax_id, address, phone, email, logo_path, timestamps

app_settings          ← ตั้งค่าระบบ (single row)
  id, vat_rate, vat_mode(included|none) ← ค่า default ของเอกสารใหม่,
  quotation_prefix, quotation_no_format, quotation_running_seq,
  quotation_valid_days, currency, timestamps

customer              ← ลูกค้า
  id, name, tax_id, address, contact_name, phone, email, note,
  is_active, timestamps

product               ← สินค้า/บริการ
  id, name, unit, unit_price(DECIMAL), vat_applicable(bool),
  is_active, timestamps

payment_channel       ← ช่องทางรับเงิน
  id, name, type(cash|transfer), bank_account, is_active, sort_order, timestamps

quotation             ← ใบเสนอราคา (header)
  id, quotation_no(UNIQUE), customer_id(FK), issue_date, expire_date,
  status(draft|sent|accepted|rejected|expired|converted),
  vat_mode(included|none) ← เลือกได้ต่อใบ: รวม VAT (ถอด VAT แสดง) หรือ แยก=ไม่คิด VAT,
  vat_rate ← เก็บอัตราที่ใช้จริง ณ ตอนออกเอกสาร (มีผลเฉพาะ mode=included),
  subtotal, discount_total, vat_amount, grand_total, note, timestamps

quotation_item        ← บรรทัดรายการในใบเสนอราคา
  id, quotation_id(FK), product_id(FK null), description, unit,
  quantity, unit_price, discount, line_total, vat_applicable, sort_order

sale                  ← รายการขาย (header)
  id, sale_no(UNIQUE), quotation_id(FK null), customer_id(FK null),
  sale_date, subtotal, discount_total, vat_amount, grand_total, note, timestamps

sale_payment          ← การชำระเงินต่อบิล (รองรับแบ่งชำระหลายช่องทาง)
  id, sale_id(FK), payment_channel_id(FK), amount(DECIMAL), timestamps
```

**ความสัมพันธ์ (Relationships)**
- `quotation` 1 ─ N `quotation_item`
- `quotation` N ─ 1 `customer`
- `sale` N ─ 1 `quotation` (nullable — สร้างการขายตรงได้โดยไม่มีใบเสนอราคา)
- `sale` 1 ─ N `sale_payment` — บิลหนึ่งจ่ายได้หลายช่องทาง (เช่น สดบางส่วน โอนบางส่วน)
- `sale_payment` N ─ 1 `payment_channel` — ตัวจัดกลุ่มยอดเงินสด/เงินโอนในหน้าสรุป
- **Daily Summary** = query รวมยอด `sale` + `sale_payment` ตามช่วงเวลา จัดกลุ่มตาม `payment_channel.type` (ไม่ต้องมีตารางแยก)

---

## 6. API Contract (ย่อ)

Base URL: `/api`

| Method | Endpoint | หน้าที่ |
|---|---|---|
| GET/PUT | `/company` | อ่าน/แก้ไขข้อมูลบริษัท |
| GET/PUT | `/settings` | อ่าน/แก้ไขตั้งค่าระบบ |
| GET/POST | `/customers` · `PUT/DELETE /customers/:id` | จัดการลูกค้า |
| GET/POST | `/products` · `PUT/DELETE /products/:id` | จัดการสินค้า |
| GET/POST | `/payment-channels` · `PUT/DELETE /payment-channels/:id` | จัดการช่องทางรับเงิน |
| GET/POST | `/quotations` · `GET/PUT/DELETE /quotations/:id` | จัดการใบเสนอราคา |
| GET | `/quotations/:id/pdf` | สร้าง/ดาวน์โหลด PDF |
| POST | `/quotations/:id/convert` | แปลงใบเสนอราคา → การขาย |
| GET/POST | `/sales` · `GET /sales/:id` | จัดการรายการขาย |
| GET | `/reports/daily?date=YYYY-MM-DD` | สรุปยอดรายวัน (แยกเงินสด/เงินโอน) |
| GET | `/reports/sales?from=&to=&channelType=` | สรุปช่วงเวลา + ตัวกรอง |
| GET | `/reports/export?from=&to=&format=pdf\|excel` | ส่งออกไฟล์ |

**รูปแบบ response มาตรฐาน**
```json
{ "success": true, "data": {}, "error": null }
```
Error codes: `400` validation, `404` not found, `409` เลขเอกสารซ้ำ, `500` server

---

## 7. โครงสร้างโปรเจกต์ (เสนอ)

```
Quotiva/
├── README.md                  ← ไฟล์นี้
├── package.json
├── tsconfig.json
├── prisma/
│   ├── schema.prisma          ← นิยาม schema + migration
│   └── seed.ts                ← seed ช่องทาง "เงินสด"/"เงินโอน" เริ่มต้น
├── src/                       ← Back-end (Express + TS)
│   ├── server.ts
│   ├── routes/                ← company, settings, customers, products,
│   │                            payment-channels, quotations, sales, reports
│   ├── services/              ← business logic (คำนวณ VAT, ออกเลขเอกสาร, สรุปยอด)
│   ├── lib/                    ← prisma client, pdf (puppeteer), validators (zod)
│   └── __tests__/
├── public/                    ← Front-end (HTML/CSS/JS)
│   ├── index.html             ← แดชบอร์ด
│   ├── quotations/ · reports/ · master/
│   ├── assets/css · assets/js
│   └── templates/quotation-a4.html   ← template สำหรับ render PDF
└── documents/                 ← เอกสาร feature เพิ่มเติม
```

---

## 8. เริ่มต้นใช้งาน (Getting Started)

โปรเจกต์นี้ใช้ **MySQL instance เฉพาะของตัวเอง** (แยกจาก MySQL อื่นในเครื่อง)
รันเป็น process ธรรมดา (ไม่ใช่ Windows service) ที่ **port 3307** โดยเก็บ data ไว้ที่ `.mysql/data`

```bash
# 1) ติดตั้ง dependencies
pnpm install
pnpm exec prisma generate

# 2) .env ถูกตั้งค่าให้แล้ว:
#    DATABASE_URL="mysql://root:quotiva_dev@localhost:3307/quotiva"

# 3) สตาร์ตฐานข้อมูล (เปิดค้างไว้ในอีก terminal หนึ่ง)
pnpm db:start       # หยุดด้วย pnpm db:stop

# 4) รัน migration + seed (ครั้งแรกครั้งเดียว)
pnpm prisma migrate dev
pnpm prisma:seed

# 5) รัน dev server
pnpm dev            # เปิด http://localhost:3000
```

> **ก่อนออก PDF:** ติดตั้ง Chromium ให้ Puppeteer ครั้งแรกด้วย `pnpm exec puppeteer browsers install chrome`
>
> **สร้าง instance ใหม่บนเครื่องอื่น:** ดูขั้นตอน initialize data dir ที่ `scripts/start-db.ps1` — หรือชี้ `DATABASE_URL` ไป MySQL ที่มีอยู่ก็ได้

### 8.1 ทำให้ DB รันถาวร (แนะนำ — Windows Service)

`pnpm db:start` เหมาะกับตอน dev แต่ต้องเปิดค้างเอง ถ้าอยากให้ MySQL **รันเองทุกครั้งที่เปิดเครื่อง ไม่ต้องสตาร์ทเอง** (เหมาะกับ deploy) ให้ติดตั้งเป็น Windows Service — ทำ**ครั้งเดียว** ด้วยสิทธิ์ Administrator:

```powershell
# 1) เปิด PowerShell แบบ Run as Administrator
# 2) รัน (ครั้งเดียว)
cd D:\Project\Mook\Quotiva
pnpm db:install-service
```

หลังจากนี้ service ชื่อ `Quotiva-MySQL` จะสตาร์ทเองตอนบูตเครื่องตลอดไป (StartupType = Automatic)
ตรวจสถานะ: `Get-Service Quotiva-MySQL` · ถอนออก: `pnpm db:uninstall-service` (ข้อมูลไม่หาย)

> ทั้งสองแบบใช้ data dir และ port เดียวกัน (`.mysql/data`, 3307) — `.env` ไม่ต้องแก้

**ลำดับการตั้งค่าครั้งแรก (Setup sequence)**
1. กรอกข้อมูลบริษัทผู้ขาย + อัปโหลดโลโก้ (`/master/company`)
2. ตั้งค่า VAT, รูปแบบเลขเอกสาร, อายุใบเสนอราคา, สกุลเงิน (`/master/settings`)
3. กำหนดช่องทางรับเงิน — อย่างน้อยเงินสด 1 + เงินโอน 1 (`/master/payment-channels`)
4. เพิ่มสินค้า/บริการที่ขายบ่อย (`/master/products`)
5. เพิ่มลูกค้าประจำ หรือให้พนักงานเพิ่มตอนออกใบเสนอราคาครั้งแรก (`/master/customers`)

---

## 9. ข้อควรระวังด้านคุณภาพ (จาก UX Review)

- 🔴 **ป้องกันเลือกช่องทางรับเงินผิด** — ต้องมีขั้นยืนยันก่อนบันทึก และไม่ตั้ง default ที่เสี่ยง (ยอดเงินสดต้องตรงลิ้นชัก 100%)
- 🔴 **ปุ่มในตาราง/เลือกช่องทางต้องใหญ่พอ** — target ≥ 44×44px (WCAG 2.5.5) โดยเฉพาะบนมือถือ และแยกปุ่มลบออกจากปุ่มแก้ไข
- 🟠 **อย่าสื่อด้วยสีอย่างเดียว** — เงินสด/เงินโอนต้องมี label ข้อความกำกับ + contrast เพียงพอ (WCAG 1.4.1/1.4.3) สำหรับผู้ใช้สูงวัย/ตาบอดสี
- ตรวจข้อมูลบริษัทก่อนออก PDF เสมอ — ห้ามสร้างเอกสารหัวว่าง

---

## 10. Open Questions (ต้องเคลียร์ก่อน/ระหว่างพัฒนา)

- [x] ~~VAT คิดแบบไหน?~~ → **2 โหมด เลือกได้ต่อใบ: (1) รวม VAT = ถอด VAT ออกมาแสดง, (2) แยก = ไม่คิด/ไม่คำนวณ VAT เลย**
- [x] ~~ต้องมีระบบ login/สิทธิ์ผู้ใช้ใน v1 หรือไม่?~~ → **ไม่มีใน v1**
- [ ] รองรับหลายบริษัท/หลายสาขาในอนาคตหรือไม่?
- [ ] เงินโอนต้องแนบสลิป/หลักฐานการโอนกับรายการขายหรือไม่?

---

## 11. Todo (ติดตามความคืบหน้า)

- [x] ตั้งโครง project (Express + TS + Prisma + pnpm)
- [x] นิยาม `schema.prisma` + seed ช่องทางรับเงิน (เงินสด/เงินโอน)
- [x] Master: company, settings, customers, products, payment-channels (API + หน้า HTML)
- [x] ใบเสนอราคา: ฟอร์ม + คำนวณ VAT เรียลไทม์ + ออกเลขเอกสารอัตโนมัติ
- [x] ส่งออก PDF (Puppeteer + template A4)
- [x] ปิดการขาย + แบ่งชำระหลายช่องทาง (split payment)
- [x] แดชบอร์ด + หน้าสรุปยอด + ตัวกรองช่วงเวลา + ส่งออก CSV
- [x] เทสต์ service (VAT/doc-number/pdf-html) + API validation — ผ่าน 18/18
- [ ] **ยังเหลือ:** รัน `prisma migrate dev` กับ MySQL จริง (ต้องมี DB ก่อน)
- [ ] **ยังเหลือ:** เทสต์ route ที่แตะ DB (ต้องมี test database) เพื่อดัน coverage ให้ถึง 95%
- [ ] **ยังเหลือ:** ติดตั้ง Chromium ให้ Puppeteer (`pnpm exec puppeteer browsers install chrome`) ก่อนใช้ออก PDF
```
