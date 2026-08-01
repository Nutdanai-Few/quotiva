import { useState } from 'react';
import { store, useData } from '../db/store';
import { addProduct, deleteProduct } from '../db/operations';
import { baht, useToast } from '../components/ui';

export function Products() {
  const data = useData();
  const toast = useToast();
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('หน่วย');
  const [price, setPrice] = useState('');
  const list = data.products.filter((p) => p.isActive);

  function add() {
    if (!name.trim()) return toast('กรุณากรอกชื่อรายการ', true);
    store.mutate((d) =>
      addProduct(d, {
        name: name.trim(),
        unit: unit || 'หน่วย',
        unitPrice: Number(price) || 0,
        vatApplicable: true,
        isActive: true,
      }),
    );
    setName('');
    setPrice('');
    setUnit('หน่วย');
    toast('เพิ่มรายการแล้ว');
  }

  function remove(id: number, n: string) {
    if (!confirm(`ลบ "${n}"?`)) return;
    store.mutate((d) => deleteProduct(d, id));
    toast('ลบแล้ว');
  }

  return (
    <>
      <h1 className="page-title">จัดการสินค้า/บริการ</h1>
      <div className="card">
        <h3>เพิ่มรายการใหม่</h3>
        <div className="row">
          <input placeholder="ชื่อสินค้า/บริการ *" value={name} onChange={(e) => setName(e.target.value)} />
          <input placeholder="หน่วยนับ (เช่น ชิ้น)" value={unit} onChange={(e) => setUnit(e.target.value)} />
          <input type="number" step="0.01" placeholder="ราคาต่อหน่วย" value={price} onChange={(e) => setPrice(e.target.value)} />
        </div>
        <button className="btn primary" style={{ marginTop: 12 }} onClick={add}>
          + เพิ่มรายการ
        </button>
      </div>
      <div className="card">
        <h3>รายการสินค้า/บริการ ({list.length})</h3>
        {list.length === 0 ? (
          <div className="empty">ยังไม่มีรายการ</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>ชื่อ</th>
                <th>หน่วย</th>
                <th className="r">ราคา/หน่วย</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id}>
                  <td>{p.name}</td>
                  <td>{p.unit}</td>
                  <td className="r">{baht(p.unitPrice)}</td>
                  <td className="actions">
                    <button className="btn danger" onClick={() => remove(p.id, p.name)}>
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
