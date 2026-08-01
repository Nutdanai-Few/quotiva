import { useState } from 'react';
import { store, useData } from '../db/store';
import { addCustomer, deleteCustomer, DomainError } from '../db/operations';
import { useToast } from '../components/ui';

const blank = { name: '', contactName: '', phone: '', taxId: '', address: '' };

export function Customers() {
  const data = useData();
  const toast = useToast();
  const [f, setF] = useState(blank);
  const list = data.customers.filter((c) => c.isActive);

  function add() {
    if (!f.name.trim()) return toast('กรุณากรอกชื่อลูกค้า', true);
    store.mutate((d) =>
      addCustomer(d, {
        name: f.name.trim(),
        contactName: f.contactName || null,
        phone: f.phone || null,
        taxId: f.taxId || null,
        address: f.address || null,
        email: null,
        note: null,
        isActive: true,
      }),
    );
    setF(blank);
    toast('เพิ่มลูกค้าแล้ว');
  }

  function remove(id: number, name: string) {
    if (!confirm(`ลบลูกค้า "${name}"?`)) return;
    try {
      store.mutate((d) => deleteCustomer(d, id));
      toast('ลบแล้ว');
    } catch (e) {
      toast(e instanceof DomainError ? e.message : 'ลบไม่สำเร็จ', true);
    }
  }

  return (
    <>
      <h1 className="page-title">จัดการลูกค้า</h1>
      <div className="card">
        <h3>เพิ่มลูกค้าใหม่</h3>
        <div className="row">
          <input placeholder="ชื่อลูกค้า/บริษัท *" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <input placeholder="ผู้ติดต่อ" value={f.contactName} onChange={(e) => setF({ ...f, contactName: e.target.value })} />
          <input placeholder="เบอร์โทร" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
        </div>
        <div className="row">
          <input placeholder="เลขผู้เสียภาษี" value={f.taxId} onChange={(e) => setF({ ...f, taxId: e.target.value })} />
          <input placeholder="ที่อยู่" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} />
        </div>
        <button className="btn primary" style={{ marginTop: 12 }} onClick={add}>
          + เพิ่มลูกค้า
        </button>
      </div>
      <div className="card">
        <h3>รายชื่อลูกค้า ({list.length})</h3>
        {list.length === 0 ? (
          <div className="empty">ยังไม่มีลูกค้า</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>ชื่อ</th>
                <th>ผู้ติดต่อ</th>
                <th>เบอร์</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id}>
                  <td>{c.name}</td>
                  <td>{c.contactName ?? '-'}</td>
                  <td>{c.phone ?? '-'}</td>
                  <td className="actions">
                    <button className="btn danger" onClick={() => remove(c.id, c.name)}>
                      ลบ
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
