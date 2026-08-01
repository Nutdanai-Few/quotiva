# ฟีเจอร์: เปลี่ยนธีมสีของระบบ (Theme color customization)

## Feature specification
เพิ่มความสามารถให้ผู้ใช้เปลี่ยน "ธีมสี" ของระบบได้จากหน้า **ตั้งค่าระบบ** ประกอบด้วย
1. **สีหลัก (accent)** — เลือกจากชุดสำเร็จรูป 6 สี: ม่วง (ค่าเริ่มต้น), น้ำเงิน, เขียว, ส้ม, ชมพู, เทา
2. **โหมดการแสดงผล** — สว่าง / มืด / ตามระบบ (OS)

ค่าที่เลือกถูกจดจำต่อเครื่อง (localStorage) และ apply ผ่าน `<html data-theme data-accent>` โดยสีทุกจุดของ UI อ้างอิง CSS variable `--brand*` อยู่แล้ว จึงเปลี่ยนทั้งระบบทันที

## Scope & out of scope
**In scope**
- เลือกสีหลักจาก preset + เลือกโหมด light/dark/system ในหน้าตั้งค่า
- ปุ่มสลับ light/dark เดิมที่ topbar + หน้า Welcome ยัง sync กับค่าในหน้าตั้งค่า
- จดจำค่าใน localStorage + กัน flash ตอนโหลด (inline script ใน index.html)

**Out of scope**
- Color picker กำหนดสี HEX เอง (เลือกใช้ preset ตามที่ผู้ใช้ยืนยัน)
- สีในไฟล์ PDF (เอกสารคงสีแบรนด์เดิม ไม่ผูกกับ accent ของ UI)
- ซิงก์ค่าข้ามเครื่องผ่านไฟล์ข้อมูล (ธีมเป็น preference ต่ออุปกรณ์)

## User stories
- ในฐานะผู้ใช้ ฉันอยากเลือกสีหลักของระบบ เพื่อให้เข้ากับแบรนด์/ความชอบของฉัน
- ในฐานะผู้ใช้ ฉันอยากตั้งให้ธีมตามโหมดสว่าง/มืดของเครื่องอัตโนมัติ

## Acceptance criteria
- [ ] หน้าตั้งค่ามีการ์ด "ธีมและการแสดงผล" ให้เลือกสีหลัก (6 สี) และโหมด (3 แบบ)
- [ ] เลือกแล้วสีทั้งระบบเปลี่ยนทันที ไม่ต้องรีเฟรช
- [ ] รีเฟรชแล้วค่าเดิมยังอยู่ (ไม่มี flash สีเก่า)
- [ ] โหมด "ตามระบบ" เปลี่ยนตาม OS แบบ live เมื่อสลับ theme ของ OS
- [ ] ปุ่ม ☀/☾ ที่ topbar และหน้า Welcome ยังทำงานและ sync กับค่าในหน้าตั้งค่า
- [ ] ค่าที่เพี้ยน/ไม่รู้จักใน localStorage fallback เป็น purple + system

## Architecture & technical design
- `src/logic/appearance.ts` (pure, มี test): types `Theme|ThemePref|Accent`, ลิสต์ `ACCENTS`/`THEME_PREFS`, คีย์ localStorage, `parseThemePref` / `parseAccent` / `resolveTheme`
- `src/components/ui.tsx`: `ThemeProvider` (context) ถือ state `themePref`+`accent`, ฟัง `matchMedia` สำหรับโหมด system, เขียน `data-theme`/`data-accent` ลง `<html>` + localStorage; hook `useTheme()` คืน `{ theme, themePref, setThemePref, toggle, accent, setAccent }`
- `src/App.tsx`: ครอบ `<ThemeProvider>` รอบทั้งแอป (ทั้ง Welcome และ Shell ใช้ state เดียวกัน)
- `src/styles.css`: seed `--brand`/`--brand-rgb`/`--brand-strong` ต่อ accent แล้ว derive เฉด hover/soft/grad ด้วย `color-mix`; ring/shadow/selection ใช้ `rgba(var(--brand-rgb), …)`
- `index.html`: inline script เพิ่มการตั้ง `data-accent` ก่อน render

## UI/UX considerations
- สีหลัก: แถว swatch วงกลม 6 อัน มี active ring + ชื่อไทยใต้สี
- โหมด: ปุ่มแบบ segmented 3 ตัว (สว่าง/มืด/ตามระบบ) มีไอคอน
- เปลี่ยนค่ามีผลทันที (ไม่มีปุ่มบันทึกแยก) และมี transition นุ่ม (มีอยู่แล้วใน body)

## Security considerations
ไม่มีข้อมูลอ่อนไหว — เก็บเฉพาะ preference (ค่าคงที่จาก enum) ใน localStorage และ validate ตอนอ่าน

## Testing strategy
- Unit (vitest, อยู่ในชั้น `src/logic/**` ที่คุม coverage): `parseThemePref`, `parseAccent`, `resolveTheme`, ความถูกต้องของลิสต์ `ACCENTS`
- Manual/E2E: เปลี่ยนสี+โหมดในหน้าตั้งค่า, รีเฟรช, ทดสอบ system mode, sync กับปุ่ม topbar

## Dependencies
ไม่มี package ใหม่ (ใช้ `color-mix()` ของ CSS + matchMedia)

## Migration & rollback plan
ค่าเดิมใน `quotiva-theme` ('light'/'dark') ยัง valid เป็น ThemePref; ผู้ใช้เดิมไม่กระทบ. Rollback = revert ไฟล์ (ไม่มี migration ข้อมูล)

## Open questions
- (ปิดแล้ว) เลือก preset ไม่ใช่ color picker — ยืนยันโดยผู้ใช้

## Todo list
- [x] logic module + tests
- [x] ThemeProvider + useTheme (ui.tsx)
- [x] wrap App
- [x] การ์ดธีมในหน้า Settings
- [x] CSS accent tokens + UI styles
- [x] index.html inline accent
- [x] build + tests ผ่าน (74 tests) + ยืนยันด้วย Playwright (สลับ accent/mode + กัน flash ตอนโหลด)
</content>
