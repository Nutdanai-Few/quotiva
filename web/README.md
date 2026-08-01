# Quotiva Web (Static + Local File)

เวอร์ชัน client-only ของ Quotiva — React + Vite, เก็บข้อมูลเป็น **ไฟล์จริงบนดิสก์** (File System Access API)
ไม่มี backend, ไม่มีฐานข้อมูลภายนอก, deploy บน **GitHub Pages** ได้ฟรีตลอด

## รันแบบ Dev

```bash
cd web
pnpm install
pnpm dev            # เปิด http://localhost:5173/quotiva/
```

เปิดด้วย **Chrome หรือ Edge** (ต้องรองรับ File System Access API เพื่อเซฟไฟล์ลงดิสก์)
เบราว์เซอร์อื่นจะ fallback ไปเก็บใน IndexedDB + ต้องกด Export สำรองเอง

## Test

```bash
pnpm test           # 42 tests (logic + store operations)
pnpm test:coverage  # coverage 100% ที่ชั้น logic/domain
```

## Build + Deploy

```bash
pnpm build          # typecheck + สร้าง static ที่ web/dist
```

Deploy อัตโนมัติผ่าน GitHub Actions (`.github/workflows/deploy.yml`):
push ขึ้น `main` → build → เผยแพร่ที่ `https://<user>.github.io/quotiva/`

> ก่อน deploy ครั้งแรก: ที่ repo → **Settings → Pages → Source = GitHub Actions**
> ถ้าชื่อ repo ไม่ใช่ `quotiva` ต้องแก้ `base` ใน `vite.config.ts` ให้ตรง

## โครงสร้าง

```
web/src/
  logic/        VAT, ออกเลขเอกสาร, zod validators (pure, มี test)
  db/
    types.ts        โครงสร้างข้อมูลทั้งหมด
    seed.ts         ข้อมูลเริ่มต้น
    operations.ts   domain logic: createQuotation / convertToSale / reports (มี test)
    serialize.ts    อ่าน/เขียน JSON (มี test)
    persistence.ts  File System Access API + IndexedDB fallback
    idbHandle.ts    จำ file handle ข้ามเซสชัน
    store.ts        React store + auto-save (debounce)
  components/   Shell (sidebar + แถบไฟล์), ui (toast/format)
  pages/        Dashboard, Quotation (list/edit), Reports, Master ×5, Welcome
  pdf/          quotationPdf.ts — pdfmake + ฟอนต์ไทย Sarabun (lazy-loaded)
public/fonts/   Sarabun-Regular/Bold.ttf (ฝังใน PDF)
```

## ข้อมูลของผู้ใช้

- เก็บเป็นไฟล์ `.json` ที่ผู้ใช้เลือกเอง — ล้าง cache เบราว์เซอร์แล้วไม่หาย
- แนะนำเก็บไว้ในโฟลเดอร์ OneDrive/Google Drive เพื่อ backup + ใช้ข้ามเครื่อง
- ปุ่ม Export/Import (.json) บนแถบด้านบนไว้สำรอง/ย้ายเครื่อง
