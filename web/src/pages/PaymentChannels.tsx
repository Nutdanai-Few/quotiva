import { useState } from 'react';
import { store, useData } from '../db/store';
import { addPaymentChannel, deletePaymentChannel, DomainError } from '../db/operations';
import type { PaymentType } from '../db/types';
import { useToast } from '../components/ui';
import { Select } from '../components/Select';

export function PaymentChannels() {
  const data = useData();
  const toast = useToast();
  const [name, setName] = useState('');
  const [type, setType] = useState<PaymentType>('cash');
  const [bank, setBank] = useState('');
  const list = data.paymentChannels.filter((c) => c.isActive);

  function add() {
    if (!name.trim()) return toast('กรุณากรอกชื่อช่องทาง', true);
    store.mutate((d) =>
      addPaymentChannel(d, {
        name: name.trim(),
        type,
        bankAccount: bank || null,
        sortOrder: (d.paymentChannels.at(-1)?.sortOrder ?? 0) + 1,
      }),
    );
    setName('');
    setBank('');
    toast('เพิ่มช่องทางแล้ว');
  }

  function remove(id: number, n: string) {
    if (!confirm(`ลบช่องทาง "${n}"?`)) return;
    try {
      store.mutate((d) => deletePaymentChannel(d, id));
      toast('ลบแล้ว');
    } catch (e) {
      toast(e instanceof DomainError ? e.message : 'ลบไม่สำเร็จ', true);
    }
  }

  return (
    <>
      <h1 className="page-title">ช่องทางรับเงิน</h1>
      <div className="card">
        <h3>เพิ่มช่องทางใหม่</h3>
        <div className="row">
          <input placeholder="ชื่อช่องทาง *" value={name} onChange={(e) => setName(e.target.value)} />
          <Select
            value={type}
            onChange={(v) => setType(v as PaymentType)}
            options={[
              { value: 'cash', label: 'เงินสด' },
              { value: 'transfer', label: 'เงินโอน' },
            ]}
          />
          <input placeholder="บัญชีปลายทาง (เฉพาะเงินโอน)" value={bank} onChange={(e) => setBank(e.target.value)} />
        </div>
        <button className="btn primary" style={{ marginTop: 12 }} onClick={add}>
          + เพิ่มช่องทาง
        </button>
      </div>
      <div className="card">
        <h3>ช่องทางรับเงิน ({list.length})</h3>
        <table>
          <thead>
            <tr>
              <th>ชื่อ</th>
              <th>ประเภท</th>
              <th>บัญชี</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.map((c) => (
              <tr key={c.id}>
                <td>{c.name}</td>
                <td>
                  <span className={'badge ' + c.type}>{c.type === 'cash' ? 'เงินสด' : 'เงินโอน'}</span>
                </td>
                <td>{c.bankAccount ?? '-'}</td>
                <td className="actions">
                  <button className="btn danger" onClick={() => remove(c.id, c.name)}>
                    ลบ
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
