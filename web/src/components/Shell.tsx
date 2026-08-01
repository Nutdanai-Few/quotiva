import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import { store, useStore } from '../db/store';
import { downloadBlob, useTheme, useToast } from './ui';

const MAIN_NAV = [
  { to: '/', icon: '📊', label: 'แดชบอร์ด', end: true },
  { to: '/quotations', icon: '📄', label: 'ใบเสนอราคา', end: false },
  { to: '/reports', icon: '💰', label: 'สรุปยอดขาย', end: false },
];

const MASTER_NAV = [
  { to: '/company', icon: '🏢', label: 'ข้อมูลบริษัท' },
  { to: '/settings', icon: '⚙️', label: 'ตั้งค่าระบบ' },
  { to: '/customers', icon: '👥', label: 'ลูกค้า' },
  { to: '/products', icon: '📦', label: 'สินค้า/บริการ' },
  { to: '/payment-channels', icon: '💳', label: 'ช่องทางรับเงิน' },
];

export function Shell() {
  const s = useStore();
  const toast = useToast();
  const { theme, toggle } = useTheme();
  const importRef = useRef<HTMLInputElement>(null);
  const location = useLocation();

  // master-data dropdown
  const [menuOpen, setMenuOpen] = useState(false);
  const groupRef = useRef<HTMLDivElement>(null);
  const masterActive = MASTER_NAV.some((m) => location.pathname.startsWith(m.to));

  useEffect(() => setMenuOpen(false), [location.pathname]);
  useEffect(() => {
    function onDown(e: MouseEvent) {
      if (groupRef.current && !groupRef.current.contains(e.target as Node)) setMenuOpen(false);
    }
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  function onExport() {
    try {
      const { blob, filename } = store.exportJson();
      downloadBlob(blob, filename);
      toast('ดาวน์โหลดไฟล์สำรองแล้ว');
    } catch (e) {
      toast((e as Error).message, true);
    }
  }
  async function onImport(file: File) {
    try {
      await store.importJson(await file.text());
      toast('นำเข้าข้อมูลสำเร็จ');
    } catch (e) {
      toast((e as Error).message, true);
    }
  }

  const saveState = s.error ? 'err' : s.saving ? 'saving' : '';
  const saveText = s.error ? s.error : s.saving ? 'กำลังบันทึก…' : s.savedAt ? 'บันทึกแล้ว' : 'พร้อม';

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-badge">Q</span>Quotiva
          </div>
          <nav className="topnav">
            {MAIN_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => (isActive ? 'active' : '')}
              >
                <span className="nav-ico">{item.icon}</span>
                <span>{item.label}</span>
              </NavLink>
            ))}
            <div className={'navgroup' + (menuOpen || masterActive ? ' open' : '')} ref={groupRef}>
              <button
                type="button"
                className="navgroup-btn"
                aria-haspopup="true"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((o) => !o)}
              >
                <span className="nav-ico">🗂️</span>
                <span>ข้อมูลหลัก</span>
                <span className="caret">▾</span>
              </button>
              {menuOpen && (
                <div className="navgroup-menu" role="menu">
                  {MASTER_NAV.map((m) => (
                    <NavLink
                      key={m.to}
                      to={m.to}
                      role="menuitem"
                      className={({ isActive }) => (isActive ? 'active' : '')}
                    >
                      <span className="nav-ico">{m.icon}</span>
                      <span>{m.label}</span>
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          </nav>

          <span className="spacer" />

          <span
            className={'save-chip ' + saveState}
            title={s.fileName ? `ไฟล์ข้อมูล: ${s.fileName}` : undefined}
          >
            <span className="dot" />
            {saveText}
          </span>

          <button
            className="icon-btn"
            onClick={toggle}
            title={theme === 'dark' ? 'สลับเป็นโหมดสว่าง' : 'สลับเป็นโหมดมืด'}
            aria-label="สลับโหมดสว่าง/มืด"
          >
            {theme === 'dark' ? '☀' : '☾'}
          </button>
          <button className="icon-btn" onClick={onExport} title="สำรองข้อมูล (Export)" aria-label="สำรองข้อมูล">
            ⬇
          </button>
          <button
            className="icon-btn"
            onClick={() => importRef.current?.click()}
            title="นำเข้าข้อมูล (Import)"
            aria-label="นำเข้าข้อมูล"
          >
            ⬆
          </button>
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImport(f);
              e.target.value = '';
            }}
          />
        </div>
      </header>

      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
