import { useMemo, useState } from 'react';
import { store, useData } from '../db/store';
import {
  addManualEntry,
  cashReconciliation,
  dailySalesSeries,
  deleteManualEntry,
  DomainError,
  getDailyOpening,
  salesExcel,
  setDailyOpening,
  summarizeSales,
  topCustomers,
} from '../db/operations';
import type { PaymentType } from '../db/types';
import { baht, dateTh, dateThLong, downloadBlob, initial, isoDate as iso, useToast } from '../components/ui';
import { Select } from '../components/Select';

type Preset = 'today' | '7d' | 'month' | 'custom';

function presetRange(p: Preset, from: string, to: string): { from: string; to: string } {
  const now = new Date();
  if (p === 'today') return { from: iso(now), to: iso(now) };
  if (p === '7d') {
    const s = new Date(now);
    s.setDate(s.getDate() - 6);
    return { from: iso(s), to: iso(now) };
  }
  if (p === 'month') {
    return { from: iso(new Date(now.getFullYear(), now.getMonth(), 1)), to: iso(now) };
  }
  return { from, to };
}

export function Reports() {
  const data = useData();
  const toast = useToast();
  const today = iso(new Date());
  const [preset, setPreset] = useState<Preset>('month');
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);

  const range = useMemo(() => presetRange(preset, from, to), [preset, from, to]);
  // หมายเหตุ: store mutate ข้อมูลแบบ in-place (อ้างอิง object เดิม) แล้ว bump rev
  // จึงคำนวณสดทุก render — ถ้าใช้ useMemo([data]) จะไม่ recompute เมื่อข้อมูลเปลี่ยน
  const s = summarizeSales(data, range.from, range.to);
  const series = dailySalesSeries(data, range.from, range.to);
  const top = topCustomers(data, range.from, range.to, 8);
  const custName = new Map(data.customers.map((c) => [c.id, c.name]));

  const manualInRange = [...data.manualEntries]
    .filter((m) => m.date >= range.from && m.date <= range.to)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);

  const avg = s.billCount > 0 ? s.grandTotal / s.billCount : 0;
  const split = s.cash + s.transfer;
  const cashPct = split > 0 ? Math.round((s.cash / split) * 100) : 0;
  const transferPct = split > 0 ? 100 - cashPct : 0;
  const maxDay = Math.max(1, ...series.map((d) => d.total));
  const maxCust = Math.max(1, ...top.map((c) => c.total));

  function exportExcel() {
    const html = salesExcel(data, range.from, range.to);
    downloadBlob(
      new Blob(['﻿' + html], { type: 'application/vnd.ms-excel;charset=utf-8' }),
      `sales-${range.from}_${range.to}.xls`,
    );
    toast('ส่งออก Excel แล้ว');
  }

  const presets: { key: Preset; label: string }[] = [
    { key: 'today', label: 'วันนี้' },
    { key: '7d', label: '7 วัน' },
    { key: 'month', label: 'เดือนนี้' },
    { key: 'custom', label: 'กำหนดเอง' },
  ];

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title" style={{ marginBottom: 0 }}>
            สรุปยอดขาย
          </h1>
          <p className="page-sub">
            {dateThLong(range.from)} – {dateThLong(range.to)} · {s.billCount} บิล
          </p>
        </div>
        <div className="chips">
          {presets.map((p) => (
            <button
              key={p.key}
              className={'chip ' + (preset === p.key ? 'active' : '')}
              onClick={() => setPreset(p.key)}
            >
              {p.label}
            </button>
          ))}
          <button className="btn" onClick={exportExcel}>
            ⬇ ส่งออก Excel
          </button>
        </div>
      </div>

      {preset === 'custom' && (
        <div className="card" style={{ display: 'flex', gap: 14, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div className="field" style={{ margin: 0 }}>
            <label>ตั้งแต่</label>
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="field" style={{ margin: 0 }}>
            <label>ถึง</label>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
      )}

      <div className="summary-grid">
        <div className="kpi hero">
          <div className="label">ยอดขายรวม</div>
          <div className="value">{baht(s.grandTotal).replace('.00', '')}</div>
          <div className="sub">
            บาท
            {(s.manualIncome > 0 || s.manualExpense > 0) &&
              ` · รวมรายรับ ${baht(s.manualIncome).replace('.00', '')} / รายจ่าย ${baht(s.manualExpense).replace('.00', '')}`}
          </div>
        </div>
        <div className="kpi">
          <div className="label">เงินสด</div>
          <div className="value">{baht(s.cash).replace('.00', '')}</div>
          <div className="meter cash">
            <span style={{ width: `${cashPct}%` }} />
          </div>
          <div className="sub">{cashPct}% ของยอดรวม</div>
        </div>
        <div className="kpi">
          <div className="label">เงินโอน</div>
          <div className="value">{baht(s.transfer).replace('.00', '')}</div>
          <div className="meter transfer">
            <span style={{ width: `${transferPct}%` }} />
          </div>
          <div className="sub">{transferPct}% ของยอดรวม</div>
        </div>
        <div className="kpi">
          <div className="label">เฉลี่ยต่อบิล</div>
          <div className="value">{baht(avg).replace('.00', '')}</div>
          <div className="sub">บาท / บิล</div>
        </div>
      </div>

      <CashCard today={today} />

      <ManualEntryCard defaultDate={range.to <= today ? range.to : today} entries={manualInRange} />

      <div className="card">
        <div className="card-head">
          <h3>ยอดขายรายวัน</h3>
          <span className="spacer" />
          <span className="legend" style={{ fontSize: 14.5 }}>
            <span>
              <i style={{ background: 'var(--cash)' }} />เงินสด
            </span>
            <span>
              <i style={{ background: 'var(--transfer)' }} />เงินโอน
            </span>
          </span>
        </div>
        {series.length === 0 ? (
          <div className="empty">ไม่มีรายการขายในช่วงที่เลือก</div>
        ) : (
          <>
            <div className="barchart">
              {series.map((d) => (
                <div className="bar" key={d.date} title={`${dateTh(d.date)} · ${baht(d.total)}`}>
                  <div className="seg-transfer" style={{ height: `${(Math.max(0, d.transfer) / maxDay) * 100}%` }} />
                  <div className="seg-cash" style={{ height: `${(Math.max(0, d.cash) / maxDay) * 100}%` }} />
                </div>
              ))}
            </div>
            <div className="axis">
              <span>{dateTh(series[0].date)}</span>
              {series.length > 2 && <span>{dateTh(series[Math.floor(series.length / 2)].date)}</span>}
              <span>{dateTh(series[series.length - 1].date)}</span>
            </div>
          </>
        )}
      </div>

      <div className="card">
        <h3>ลูกค้าที่ซื้อมากที่สุด</h3>
        {top.length === 0 ? (
          <div className="empty">ยังไม่มีข้อมูลลูกค้าในช่วงนี้</div>
        ) : (
          <div className="rowlist">
            {top.map((c) => {
              const name = c.customerId != null ? (custName.get(c.customerId) ?? '-') : 'ไม่ระบุลูกค้า';
              return (
                <div className="rowitem" key={String(c.customerId)}>
                  <span className="avatar">{initial(name)}</span>
                  <div className="grow">
                    <div className="t1">{name}</div>
                    <div className="t2">
                      {c.billCount} บิล · ล่าสุด {dateTh(c.lastDate)}
                    </div>
                  </div>
                  <div className="trackbar" style={{ width: 200, flexShrink: 0 }}>
                    <span style={{ width: `${(c.total / maxCust) * 100}%` }} />
                  </div>
                  <div className="amt">{baht(c.total)}</div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}

// ---- การ์ดกระทบยอดเงินสดรายวัน ----
function CashCard({ today }: { today: string }) {
  const data = useData();
  const [date, setDate] = useState(today);
  const rec = cashReconciliation(data, date);
  const [opening, setOpening] = useState<string>(String(getDailyOpening(data, today) || ''));

  // เปลี่ยนวัน -> โหลดเงินตั้งต้นของวันนั้น
  function onDate(d: string) {
    setDate(d);
    setOpening(String(getDailyOpening(data, d) || ''));
  }
  function saveOpening(v: string) {
    setOpening(v);
    store.mutate((dd) => setDailyOpening(dd, date, Number(v) || 0));
  }

  const line = (label: string, value: number, sign: '+' | '−' | '' = '') => (
    <div className="s-line">
      <span>
        {sign && <b style={{ marginRight: 6 }}>{sign}</b>}
        {label}
      </span>
      <span>{baht(value)}</span>
    </div>
  );

  return (
    <div className="card">
      <div className="card-head">
        <h3>กระทบยอดเงินสดรายวัน</h3>
        <span className="spacer" />
        <input type="date" value={date} onChange={(e) => onDate(e.target.value)} style={{ width: 180 }} />
      </div>
      <div className="row" style={{ alignItems: 'flex-end', marginBottom: 6 }}>
        <div className="field" style={{ margin: 0, maxWidth: 240 }}>
          <label>เงินสดตั้งต้นของวัน</label>
          <input
            type="number"
            step="0.01"
            value={opening}
            placeholder="0.00"
            onChange={(e) => saveOpening(e.target.value)}
          />
        </div>
      </div>
      <div className="summary-card" style={{ maxWidth: 420 }}>
        {line('เงินตั้งต้น', rec.opening)}
        {line('ขายเงินสด', rec.cashSales, '+')}
        {line('รายรับสด', rec.cashIncome, '+')}
        {line('รายจ่ายสด', rec.cashExpense, '−')}
        <div className="s-line" style={{ borderTop: '1px solid var(--border)', marginTop: 8, paddingTop: 8, fontWeight: 700 }}>
          <span>เงินสดคงเหลือปลายวัน</span>
          <span>{baht(rec.ending)}</span>
        </div>
      </div>
    </div>
  );
}

// ---- การ์ดรายรับ/รายจ่ายเพิ่มเติม ----
function ManualEntryCard({
  defaultDate,
  entries,
}: {
  defaultDate: string;
  entries: import('../db/types').ManualEntry[];
}) {
  const toast = useToast();
  const [date, setDate] = useState(defaultDate);
  const [kind, setKind] = useState<'income' | 'expense'>('income');
  const [channelType, setChannelType] = useState<PaymentType>('cash');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');

  function add() {
    try {
      store.mutate((d) =>
        addManualEntry(d, { date, kind, channelType, amount: Number(amount) || 0, note }),
      );
      setAmount('');
      setNote('');
      toast('บันทึกรายการแล้ว');
    } catch (e) {
      toast(e instanceof DomainError ? e.message : 'บันทึกไม่สำเร็จ', true);
    }
  }
  function remove(id: number) {
    store.mutate((d) => deleteManualEntry(d, id));
    toast('ลบรายการแล้ว');
  }

  return (
    <div className="card">
      <h3>รายรับ/รายจ่ายเพิ่มเติม (รวมเข้ายอดขาย)</h3>
      <div className="row" style={{ flexWrap: 'wrap', alignItems: 'flex-end', gap: 10 }}>
        <div className="field" style={{ margin: 0, maxWidth: 160 }}>
          <label>วันที่</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="field" style={{ margin: 0, maxWidth: 130 }}>
          <label>ประเภท</label>
          <Select
            value={kind}
            onChange={(v) => setKind(v as 'income' | 'expense')}
            options={[
              { value: 'income', label: 'รายรับ' },
              { value: 'expense', label: 'รายจ่าย' },
            ]}
          />
        </div>
        <div className="field" style={{ margin: 0, maxWidth: 130 }}>
          <label>ช่องทาง</label>
          <Select
            value={channelType}
            onChange={(v) => setChannelType(v as PaymentType)}
            options={[
              { value: 'cash', label: 'เงินสด' },
              { value: 'transfer', label: 'เงินโอน' },
            ]}
          />
        </div>
        <div className="field" style={{ margin: 0, maxWidth: 140 }}>
          <label>จำนวนเงิน</label>
          <input type="number" step="0.01" value={amount} placeholder="0.00" onChange={(e) => setAmount(e.target.value)} />
        </div>
        <div className="field" style={{ margin: 0, flex: 1, minWidth: 160 }}>
          <label>หมายเหตุ</label>
          <input value={note} placeholder="เช่น ค่าน้ำมัน, ดอกเบี้ย" onChange={(e) => setNote(e.target.value)} />
        </div>
        <button className="btn primary" style={{ height: 48 }} onClick={add}>
          + เพิ่ม
        </button>
      </div>

      {entries.length === 0 ? (
        <div className="empty" style={{ marginTop: 14 }}>ยังไม่มีรายการในช่วงนี้</div>
      ) : (
        <div className="rowlist" style={{ marginTop: 14 }}>
          {entries.map((m) => (
            <div className="rowitem" key={m.id}>
              <span className={'chan ' + m.channelType}>{m.channelType === 'cash' ? 'สด' : 'โอน'}</span>
              <div className="grow">
                <div className="t1">{m.note || (m.kind === 'income' ? 'รายรับ' : 'รายจ่าย')}</div>
                <div className="t2">{dateTh(m.date)}</div>
              </div>
              <div className="amt" style={{ color: m.kind === 'income' ? 'var(--cash-fg)' : 'var(--danger-fg)' }}>
                {m.kind === 'income' ? '+' : '−'}
                {baht(m.amount)}
              </div>
              <button className="btn-x" onClick={() => remove(m.id)}>
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
