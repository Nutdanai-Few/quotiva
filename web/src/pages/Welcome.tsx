import { useState } from 'react';
import { store, useStore } from '../db/store';
import { useTheme, useToast } from '../components/ui';

export function Welcome() {
  const s = useStore();
  const toast = useToast();
  const { theme, toggle } = useTheme();
  const [busy, setBusy] = useState(false);
  const canUseFile = store.supportsFile();

  const themeToggle = (
    <button
      className="icon-btn welcome-theme"
      onClick={toggle}
      title={theme === 'dark' ? 'สลับเป็นโหมดสว่าง' : 'สลับเป็นโหมดมืด'}
      aria-label="สลับโหมดสว่าง/มืด"
    >
      {theme === 'dark' ? '☀' : '☾'}
    </button>
  );

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      const msg = (e as Error).message;
      // ผู้ใช้กด cancel picker จะได้ AbortError — ไม่ต้องเด้ง error
      if (!/abort/i.test(msg)) toast(msg || 'เกิดข้อผิดพลาด', true);
    } finally {
      setBusy(false);
    }
  }

  if (s.status === 'needs-permission') {
    return (
      <div className="welcome">
        {themeToggle}
        <div className="logo">Quotiva</div>
        <div className="card">
          <h2>ยืนยันสิทธิ์เข้าถึงไฟล์ข้อมูล</h2>
          <p className="muted">
            พบไฟล์ข้อมูลเดิม (<strong>{s.fileName}</strong>) — กดปุ่มด้านล่างเพื่ออนุญาตให้แอปอ่าน/เขียนไฟล์นี้ต่อ
          </p>
          <button className="btn primary big" disabled={busy} onClick={() => run(() => store.resume())}>
            อนุญาตและเปิดข้อมูล
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="welcome">
      {themeToggle}
      <div className="logo">Quotiva</div>
      <p className="muted">ระบบใบเสนอราคาและบันทึกยอดขาย — ข้อมูลเก็บเป็นไฟล์บนเครื่องคุณเอง</p>
      <div className="card">
        <h2>เริ่มต้นใช้งาน</h2>
        {canUseFile ? (
          <>
            <p className="muted">
              เลือกที่เก็บไฟล์ข้อมูล (เช่น <code>quotiva-data.json</code>) ครั้งเดียว
              จากนั้นทุกการเปลี่ยนแปลงจะถูกบันทึกลงไฟล์นั้นอัตโนมัติ
              <br />
              แนะนำ: เก็บไว้ในโฟลเดอร์ OneDrive/Google Drive เพื่อสำรองขึ้นคลาวด์
            </p>
            <div className="choices">
              <button className="btn primary big" disabled={busy} onClick={() => run(() => store.createNew())}>
                ＋ สร้างไฟล์ข้อมูลใหม่
              </button>
              <button className="btn big" disabled={busy} onClick={() => run(() => store.openExisting())}>
                📂 เปิดไฟล์ที่มีอยู่
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="err">
              เบราว์เซอร์นี้ไม่รองรับการเซฟไฟล์ลงดิสก์ (แนะนำ Chrome หรือ Edge)
              — จะเก็บข้อมูลไว้ในเบราว์เซอร์แทน อย่าลืมกด “สำรอง (Export)” เป็นระยะ
            </p>
            <button className="btn primary big" disabled={busy} onClick={() => run(() => store.useFallback())}>
              เริ่มใช้งาน (เก็บในเบราว์เซอร์)
            </button>
          </>
        )}
        {s.error && <p className="err">{s.error}</p>}
      </div>
    </div>
  );
}
