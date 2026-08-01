import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { store, useData } from '../db/store';
import { convertToSale, deleteQuotation, DomainError } from '../db/operations';
import type { Quotation } from '../db/types';
import { baht, dateTh, useToast } from '../components/ui';
import { Select } from '../components/Select';

const STATUS_TH: Record<string, string> = {
  draft: 'ร่าง',
  sent: 'ส่งแล้ว',
  accepted: 'ตกลง',
  rejected: 'ปฏิเสธ',
  expired: 'หมดอายุ',
  converted: 'ขายแล้ว',
};

type FilterKey = 'all' | 'open' | 'converted';
const OPEN_STATUSES = ['draft', 'sent', 'accepted'];

export function QuotationList() {
  const data = useData();
  const toast = useToast();
  const navigate = useNavigate();
  const [convertTarget, setConvertTarget] = useState<Quotation | null>(null);
  const [filter, setFilter] = useState<FilterKey>('all');

  const custName = new Map(data.customers.map((c) => [c.id, c.name]));
  const all = useMemo(() => [...data.quotations].sort((a, b) => b.id - a.id), [data.quotations]);

  const counts = useMemo(
    () => ({
      all: all.length,
      open: all.filter((q) => OPEN_STATUSES.includes(q.status)).length,
      converted: all.filter((q) => q.status === 'converted').length,
    }),
    [all],
  );

  const list = all.filter((q) => {
    if (filter === 'open') return OPEN_STATUSES.includes(q.status);
    if (filter === 'converted') return q.status === 'converted';
    return true;
  });

  async function pdf(q: Quotation) {
    try {
      const { openQuotationPdf } = await import('../pdf/quotationPdf'); // lazy: โหลด pdfmake เฉพาะตอนใช้
      await openQuotationPdf(q, data);
    } catch (e) {
      toast(`ออก PDF ไม่สำเร็จ: ${(e as Error).message}`, true);
    }
  }

  function remove(q: Quotation) {
    if (!confirm(`ลบใบเสนอราคา ${q.quotationNo}?`)) return;
    store.mutate((d) => deleteQuotation(d, q.id));
    toast('ลบแล้ว');
  }

  const chips: { key: FilterKey; label: string; cls?: string }[] = [
    { key: 'all', label: `ทั้งหมด ${counts.all}` },
    { key: 'open', label: `กำลังดำเนินการ ${counts.open}` },
    { key: 'converted', label: `ปิดการขายแล้ว ${counts.converted}` },
  ];

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">ใบเสนอราคา</h1>
        <Link className="btn primary" to="/quotations/new">
          + สร้างใหม่
        </Link>
      </div>

      <div className="chips" style={{ marginBottom: 22 }}>
        {chips.map((c) => (
          <button
            key={c.key}
            className={'chip ' + (filter === c.key ? 'active' : c.cls ?? '')}
            onClick={() => setFilter(c.key)}
          >
            {c.label}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="card">
          <div className="empty">{all.length === 0 ? 'ยังไม่มีใบเสนอราคา' : 'ไม่มีใบเสนอราคาในหมวดนี้'}</div>
        </div>
      ) : (
        <div className="qgrid">
          {list.map((q) => {
            const converted = q.status === 'converted';
            return (
              <div className="qcard" key={q.id}>
                <div className="qhead">
                  <span className="qno mono">{q.quotationNo}</span>
                  <span className="spacer" />
                  <span className={'badge ' + q.status}>{STATUS_TH[q.status] ?? q.status}</span>
                </div>
                <div className="qname">{custName.get(q.customerId) ?? '-'}</div>
                <div className="qmeta">ออก {dateTh(q.issueDate)}</div>
                <div className="qamt">
                  {baht(q.grandTotal)} <small>บาท</small>
                </div>
                <div className="qactions">
                  {!converted && (
                    <button className="btn primary block" onClick={() => setConvertTarget(q)}>
                      ปิดการขาย
                    </button>
                  )}
                  <div className="qactions-row">
                    {!converted && (
                      <button className="btn" onClick={() => navigate(`/quotations/${q.id}`)}>
                        แก้ไข
                      </button>
                    )}
                    <button className="btn" onClick={() => pdf(q)}>
                      PDF
                    </button>
                    {!converted && (
                      <button className="btn danger" onClick={() => remove(q)}>
                        ลบ
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {convertTarget && (
        <ConvertModal
          quotation={convertTarget}
          onClose={() => setConvertTarget(null)}
          onDone={(saleNo) => {
            setConvertTarget(null);
            toast(`ปิดการขายสำเร็จ: ${saleNo}`);
          }}
        />
      )}
    </>
  );
}

function ConvertModal({
  quotation,
  onClose,
  onDone,
}: {
  quotation: Quotation;
  onClose: () => void;
  onDone: (saleNo: string) => void;
}) {
  const data = useData();
  const toast = useToast();
  const channels = data.paymentChannels.filter((c) => c.isActive);
  const grand = quotation.grandTotal;
  const [rows, setRows] = useState<{ channelId: number; amount: string }[]>([
    { channelId: channels[0]?.id ?? 0, amount: String(grand) },
  ]);

  const total = rows.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const match = Math.abs(total - grand) < 0.005;

  function confirmConvert() {
    try {
      const sale = store.mutate((d) =>
        convertToSale(d, quotation.id, {
          payments: rows.map((r) => ({ paymentChannelId: r.channelId, amount: Number(r.amount) || 0 })),
        }),
      );
      onDone(sale.saleNo);
    } catch (e) {
      toast(e instanceof DomainError ? e.message : 'ปิดการขายไม่สำเร็จ', true);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>ปิดการขาย {quotation.quotationNo}</h3>
        <p className="muted">ยอดที่ต้องชำระ {baht(grand)} ฿ — เลือกช่องทาง (แบ่งจ่ายได้)</p>
        {rows.map((r, i) => (
          <div className="row" style={{ marginBottom: 10 }} key={i}>
            <Select
              value={String(r.channelId)}
              onChange={(v) => {
                const n = Number(v);
                setRows((rs) => rs.map((x, j) => (j === i ? { ...x, channelId: n } : x)));
              }}
              options={channels.map((c) => ({
                value: String(c.id),
                label: c.name,
                hint: c.type === 'cash' ? 'เงินสด' : 'เงินโอน',
              }))}
            />
            <input
              type="number"
              step="0.01"
              value={r.amount}
              onChange={(e) => {
                const v = e.target.value;
                setRows((rs) => rs.map((x, j) => (j === i ? { ...x, amount: v } : x)));
              }}
            />
            {rows.length > 1 && (
              <button className="btn-x" style={{ flex: '0 0 auto' }} onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}>
                ✕
              </button>
            )}
          </div>
        ))}
        <button
          className="btn"
          style={{ margin: '4px 0 8px' }}
          onClick={() => setRows((rs) => [...rs, { channelId: channels[0]?.id ?? 0, amount: '' }])}
        >
          + เพิ่มช่องทาง
        </button>
        <div style={{ fontWeight: 700, margin: '8px 0', color: match ? 'var(--cash-fg)' : 'var(--danger-fg)' }}>
          ชำระรวม {baht(total)} / {baht(grand)} ฿
        </div>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 12 }}>
          <button className="btn" onClick={onClose}>
            ยกเลิก
          </button>
          <button className="btn primary" disabled={!match} onClick={confirmConvert}>
            ยืนยันการขาย
          </button>
        </div>
      </div>
    </div>
  );
}
