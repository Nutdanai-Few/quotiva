import { useState } from 'react';
import { store, useData } from '../db/store';
import type { AppSettings, VatMode } from '../db/types';
import { useTheme, useToast } from '../components/ui';
import { Select } from '../components/Select';
import { ACCENTS, THEME_PREFS } from '../logic/appearance';

export function Settings() {
  const data = useData();
  const toast = useToast();
  const { themePref, setThemePref, accent, setAccent } = useTheme();
  const [f, setF] = useState<AppSettings>({ ...data.settings });

  function save() {
    if (!f.quotationPrefix.trim() || !f.quotationNoFormat.trim() || !f.currency.trim())
      return toast('กรุณากรอกข้อมูลให้ครบ', true);
    store.mutate((d) => {
      d.settings = {
        ...f,
        vatRate: Number(f.vatRate) || 0,
        quotationValidDays: Math.max(1, Math.trunc(Number(f.quotationValidDays) || 30)),
      };
    });
    toast('บันทึกการตั้งค่าแล้ว');
  }

  return (
    <>
      <h1 className="page-title">ตั้งค่าระบบ</h1>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>ธีมและการแสดงผล</h3>
        <label>สีหลักของระบบ</label>
        <div className="accent-picker">
          {ACCENTS.map((a) => (
            <button
              key={a.value}
              type="button"
              className={'accent-swatch' + (accent === a.value ? ' active' : '')}
              onClick={() => setAccent(a.value)}
              title={a.label}
              aria-label={'สีหลัก ' + a.label}
              aria-pressed={accent === a.value}
            >
              <span className="accent-dot" style={{ background: a.swatch }} />
              <span className="accent-name">{a.label}</span>
            </button>
          ))}
        </div>

        <label style={{ marginTop: 18 }}>โหมดการแสดงผล</label>
        <div className="segmented">
          {THEME_PREFS.map((p) => (
            <button
              key={p.value}
              type="button"
              className={'seg-btn' + (themePref === p.value ? ' active' : '')}
              onClick={() => setThemePref(p.value)}
              aria-pressed={themePref === p.value}
            >
              <span className="seg-ico">{p.icon}</span>
              <span>{p.label}</span>
            </button>
          ))}
        </div>
        <div className="muted" style={{ marginTop: 10 }}>
          เลือกแล้วมีผลกับทั้งระบบทันที และจดจำไว้ในเบราว์เซอร์นี้
        </div>
      </div>

      <div className="card">
        <label>โหมด VAT เริ่มต้น (เลือกได้อีกครั้งต่อใบ)</label>
        <Select
          value={f.vatMode}
          onChange={(v) => setF({ ...f, vatMode: v as VatMode })}
          options={[
            { value: 'none', label: 'แยก = ไม่คิด VAT' },
            { value: 'included', label: 'รวม VAT (ถอด VAT ออกมาแสดง)' },
          ]}
        />
        <label>อัตรา VAT (%) — มีผลเฉพาะโหมดรวม VAT</label>
        <input type="number" step="0.01" value={f.vatRate} onChange={(e) => setF({ ...f, vatRate: Number(e.target.value) })} />
        <label>คำนำหน้าเลขที่เอกสาร</label>
        <input value={f.quotationPrefix} onChange={(e) => setF({ ...f, quotationPrefix: e.target.value })} />
        <label>รูปแบบเลขที่เอกสาร</label>
        <input value={f.quotationNoFormat} onChange={(e) => setF({ ...f, quotationNoFormat: e.target.value })} />
        <div className="muted">token: {'{PREFIX} {YYYY} {MM} {YYYYMM} {SEQ4}'}</div>
        <label>สกุลเงิน</label>
        <input value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value })} />

        <h3 style={{ marginTop: 24 }}>เงื่อนไข & การลงนาม (ในเอกสาร PDF)</h3>
        <label>ระยะเวลาดำเนินการ</label>
        <input value={f.termLeadTime} onChange={(e) => setF({ ...f, termLeadTime: e.target.value })} />
        <label>กำหนดยืนราคา</label>
        <input value={f.termValidity} onChange={(e) => setF({ ...f, termValidity: e.target.value })} />
        <label>เงื่อนไขการชำระ</label>
        <input value={f.termPayment} onChange={(e) => setF({ ...f, termPayment: e.target.value })} />
        <label>ชื่อผู้เสนอราคา (แสดงใต้ช่องลงนาม)</label>
        <input value={f.preparedBy} onChange={(e) => setF({ ...f, preparedBy: e.target.value })} />
        <div>
          <button className="btn primary" style={{ marginTop: 16 }} onClick={save}>
            บันทึก
          </button>
        </div>
      </div>
    </>
  );
}
