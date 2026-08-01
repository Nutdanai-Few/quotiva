import { useState } from 'react';
import { store, useData } from '../db/store';
import type { Company as CompanyType } from '../db/types';
import { useToast } from '../components/ui';

export function Company() {
  const data = useData();
  const toast = useToast();
  const [f, setF] = useState<CompanyType>({ ...data.company });

  function upd<K extends keyof CompanyType>(key: K, value: string) {
    setF((prev) => ({ ...prev, [key]: value || null }));
  }

  function save() {
    if (!f.name?.trim()) return toast('ต้องระบุชื่อบริษัท', true);
    store.mutate((d) => {
      d.company = { ...f, name: f.name.trim() };
    });
    toast('บันทึกข้อมูลบริษัทแล้ว');
  }

  function readImage(file: File, key: 'logoDataUrl' | 'signatureDataUrl') {
    const reader = new FileReader();
    reader.onload = () => setF((prev) => ({ ...prev, [key]: reader.result as string }));
    reader.readAsDataURL(file);
  }

  return (
    <>
      <h1 className="page-title">ข้อมูลบริษัท (ผู้ขาย)</h1>
      <div className="card">
        <label>ชื่อบริษัท *</label>
        <input value={f.name ?? ''} onChange={(e) => upd('name', e.target.value)} />
        <label>ชื่อบริษัท (ภาษาอังกฤษ)</label>
        <input value={f.nameEn ?? ''} onChange={(e) => upd('nameEn', e.target.value)} />
        <label>เลขประจำตัวผู้เสียภาษี</label>
        <input value={f.taxId ?? ''} onChange={(e) => upd('taxId', e.target.value)} />
        <label>ที่อยู่</label>
        <textarea rows={2} value={f.address ?? ''} onChange={(e) => upd('address', e.target.value)} />
        <div className="row">
          <div>
            <label>เบอร์โทร</label>
            <input value={f.phone ?? ''} onChange={(e) => upd('phone', e.target.value)} />
          </div>
          <div>
            <label>อีเมล</label>
            <input value={f.email ?? ''} onChange={(e) => upd('email', e.target.value)} />
          </div>
        </div>
        <label>โลโก้ (ไม่บังคับ)</label>
        <input type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && readImage(e.target.files[0], 'logoDataUrl')} />
        {f.logoDataUrl && (
          <div style={{ marginTop: 8 }}>
            <img src={f.logoDataUrl} alt="โลโก้" style={{ maxHeight: 70, maxWidth: 180 }} />
            <button className="btn" style={{ marginLeft: 12 }} onClick={() => setF((p) => ({ ...p, logoDataUrl: null }))}>
              ลบโลโก้
            </button>
          </div>
        )}
        <label>ลายเซ็นผู้เสนอราคา (ไม่บังคับ — แสดงในช่องลงนาม PDF)</label>
        <input type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && readImage(e.target.files[0], 'signatureDataUrl')} />
        {f.signatureDataUrl && (
          <div style={{ marginTop: 8 }}>
            <img src={f.signatureDataUrl} alt="ลายเซ็น" style={{ maxHeight: 60, maxWidth: 160 }} />
            <button className="btn" style={{ marginLeft: 12 }} onClick={() => setF((p) => ({ ...p, signatureDataUrl: null }))}>
              ลบลายเซ็น
            </button>
          </div>
        )}
        <div>
          <button className="btn primary" style={{ marginTop: 16 }} onClick={save}>
            บันทึก
          </button>
        </div>
      </div>
    </>
  );
}
