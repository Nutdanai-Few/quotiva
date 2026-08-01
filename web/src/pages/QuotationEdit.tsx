import { useMemo, useState, type ClipboardEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { store, useData } from '../db/store';
import { createQuotation, updateQuotation, DomainError, type LineItemInput } from '../db/operations';
import { calcTotals, round2, type VatMode } from '../logic/vat';
import { baht, dateTh, useToast } from '../components/ui';
import { Select } from '../components/Select';

interface RowState {
  productId: number | null;
  description: string;
  unit: string;
  quantity: string;
  unitPrice: string;
  discount: string;
  imageDataUrl: string | null;
}

const emptyRow = (): RowState => ({ productId: null, description: '', unit: 'หน่วย', quantity: '1', unitPrice: '0', discount: '0', imageDataUrl: null });

export function QuotationEdit() {
  const data = useData();
  const toast = useToast();
  const navigate = useNavigate();
  const { id } = useParams();
  const editing = id ? data.quotations.find((q) => q.id === Number(id)) : undefined;

  const customers = data.customers.filter((c) => c.isActive);
  const products = data.products.filter((p) => p.isActive);

  const [customerId, setCustomerId] = useState<number | ''>(editing?.customerId ?? '');
  const [vatMode, setVatMode] = useState<VatMode>(editing?.vatMode ?? data.settings.vatMode);
  const [vatRate, setVatRate] = useState<string>(String(editing?.vatRate ?? data.settings.vatRate));
  const [rows, setRows] = useState<RowState[]>(
    editing
      ? editing.items.map((it) => ({
          productId: it.productId,
          description: it.description,
          unit: it.unit,
          quantity: String(it.quantity),
          unitPrice: String(it.unitPrice),
          discount: String(it.discount),
          imageDataUrl: it.imageDataUrl ?? null,
        }))
      : [emptyRow()],
  );

  const totals = useMemo(
    () =>
      calcTotals(
        rows.map((r) => ({ quantity: Number(r.quantity) || 0, unitPrice: Number(r.unitPrice) || 0, discount: Number(r.discount) || 0 })),
        vatMode,
        Number(vatRate) || 0,
      ),
    [rows, vatMode, vatRate],
  );

  const issueDate = editing ? editing.issueDate : new Date().toISOString();
  const selectedCustomer = customerId ? customers.find((c) => c.id === customerId) : undefined;
  const base = round2(totals.grandTotal - totals.vatAmount);

  function setRow(i: number, patch: Partial<RowState>) {
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  }
  function onDesc(i: number, value: string) {
    const p = products.find((x) => x.name === value);
    if (p) setRow(i, { description: value, productId: p.id, unitPrice: String(p.unitPrice), unit: p.unit });
    else setRow(i, { description: value, productId: null });
  }

  // อ่านไฟล์รูปเป็น data URL แล้วเก็บในแถวนั้น (ใช้ทั้งเลือกไฟล์และวาง/paste)
  function readRowImage(i: number, file: File | null | undefined) {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => setRow(i, { imageDataUrl: reader.result as string });
    reader.readAsDataURL(file);
  }
  // วางรูปที่คัดลอกมาขณะโฟกัสอยู่ในช่องรายละเอียดของแถวนี้
  function onDescPaste(i: number, e: ClipboardEvent<HTMLInputElement>) {
    const item = Array.from(e.clipboardData.items).find((it) => it.type.startsWith('image/'));
    if (item) {
      e.preventDefault();
      readRowImage(i, item.getAsFile());
    }
  }

  function save() {
    if (!customerId) return toast('กรุณาเลือกลูกค้า', true);
    const items: LineItemInput[] = rows
      .filter((r) => r.description.trim())
      .map((r) => ({
        productId: r.productId,
        description: r.description.trim(),
        unit: r.unit || 'หน่วย',
        quantity: Number(r.quantity) || 0,
        unitPrice: Number(r.unitPrice) || 0,
        discount: Number(r.discount) || 0,
        imageDataUrl: r.imageDataUrl,
      }));
    if (items.length === 0) return toast('ต้องมีอย่างน้อย 1 รายการ', true);

    try {
      const input = { customerId: Number(customerId), vatMode, vatRate: Number(vatRate) || 0, items };
      const q = store.mutate((d) => (editing ? updateQuotation(d, editing.id, input) : createQuotation(d, input)));
      toast(`บันทึกแล้ว: ${q.quotationNo}`);
      navigate('/quotations');
    } catch (e) {
      toast(e instanceof DomainError ? e.message : 'บันทึกไม่สำเร็จ', true);
    }
  }

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">{editing ? `แก้ไขใบเสนอราคา ${editing.quotationNo}` : 'ใบเสนอราคาใหม่'}</h1>
        {editing && <span className="save-chip mono" style={{ background: 'var(--brand-soft)', color: 'var(--brand)' }}>{editing.quotationNo}</span>}
      </div>

      <datalist id="product-list">
        {products.map((p) => (
          <option key={p.id} value={p.name} />
        ))}
      </datalist>

      <div className="edit-cols">
        <div className="edit-main">
          {/* 1 · ลูกค้า */}
          <div className="card">
            <h3>1 · ลูกค้า</h3>
            <div className="row">
              <div className="field" style={{ margin: 0, flex: 2 }}>
                <label>เลือกลูกค้า *</label>
                <Select
                  value={customerId === '' ? '' : String(customerId)}
                  onChange={(v) => setCustomerId(v ? Number(v) : '')}
                  placeholder="— เลือกลูกค้า —"
                  options={customers.map((c) => ({ value: String(c.id), label: c.name }))}
                />
              </div>
              <div className="field" style={{ margin: 0 }}>
                <label>วันที่ออก</label>
                <div className="cell" style={{ height: 52, border: '1.5px solid var(--border)', borderRadius: 'var(--radius-sm)', background: 'var(--input-bg)', display: 'flex', alignItems: 'center', padding: '0 16px' }}>
                  {dateTh(issueDate)}
                </div>
              </div>
            </div>
            {selectedCustomer && (selectedCustomer.taxId || selectedCustomer.address) && (
              <div className="muted" style={{ marginTop: 12 }}>
                {selectedCustomer.taxId ? `เลขผู้เสียภาษี ${selectedCustomer.taxId}` : ''}
                {selectedCustomer.taxId && selectedCustomer.address ? ' · ' : ''}
                {selectedCustomer.address ?? ''}
              </div>
            )}
          </div>

          {/* 2 · รายการ */}
          <div className="card">
            <div className="card-head">
              <h3>2 · รายการสินค้า/บริการ</h3>
              <span className="spacer" />
              <button className="btn" style={{ height: 44 }} onClick={() => setRows((rs) => [...rs, emptyRow()])}>
                + เพิ่มรายการ
              </button>
            </div>
            <div className="li-head">
              <span>รายละเอียด</span>
              <span className="c">จำนวน</span>
              <span className="r">ราคา/หน่วย</span>
              <span className="r">ส่วนลด</span>
              <span className="r">รวม</span>
              <span />
            </div>
            {rows.map((r, i) => (
              <div className="li-row" key={i}>
                <div className="li-desc">
                  <input list="product-list" placeholder="พิมพ์ชื่อ หรือวางรูป (Ctrl+V)" value={r.description} onChange={(e) => onDesc(i, e.target.value)} onPaste={(e) => onDescPaste(i, e)} />
                  <div className="li-img">
                    {r.imageDataUrl ? (
                      <>
                        <img src={r.imageDataUrl} alt="รูปประกอบรายการ" />
                        <label className="li-img-btn">
                          เปลี่ยนรูป
                          <input type="file" accept="image/*" hidden onChange={(e) => { readRowImage(i, e.target.files?.[0]); e.target.value = ''; }} />
                        </label>
                        <button type="button" className="li-img-btn danger" onClick={() => setRow(i, { imageDataUrl: null })}>
                          ลบรูป
                        </button>
                      </>
                    ) : (
                      <label className="li-img-btn">
                        🖼️ แนบรูป
                        <input type="file" accept="image/*" hidden onChange={(e) => { readRowImage(i, e.target.files?.[0]); e.target.value = ''; }} />
                      </label>
                    )}
                  </div>
                </div>
                <input className="tac" type="number" step="0.01" value={r.quantity} onChange={(e) => setRow(i, { quantity: e.target.value })} />
                <input className="tar" type="number" step="0.01" value={r.unitPrice} onChange={(e) => setRow(i, { unitPrice: e.target.value })} />
                <input className="tar" type="number" step="0.01" value={r.discount} onChange={(e) => setRow(i, { discount: e.target.value })} />
                <div className="celltotal">{baht(totals.lineTotals[i])}</div>
                <button className="btn-x" onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((_, j) => j !== i) : rs))}>
                  ✕
                </button>
              </div>
            ))}
          </div>

          {/* 3 · VAT */}
          <div className="card">
            <h3>3 · ภาษีมูลค่าเพิ่ม</h3>
            <div className="choice-grid">
              <div
                className={'choice' + (vatMode === 'included' ? ' selected' : '')}
                onClick={() => setVatMode('included')}
                role="button"
              >
                <div className="c-title">รวม VAT {vatRate}% ในราคา</div>
                <div className="c-desc">ระบบถอด VAT ออกมาแสดงในเอกสาร</div>
                {vatMode === 'included' && (
                  <div className="field" style={{ margin: '12px 0 0' }} onClick={(e) => e.stopPropagation()}>
                    <label>อัตรา VAT (%)</label>
                    <input type="number" step="0.01" value={vatRate} onChange={(e) => setVatRate(e.target.value)} />
                  </div>
                )}
              </div>
              <div
                className={'choice' + (vatMode === 'none' ? ' selected' : '')}
                onClick={() => setVatMode('none')}
                role="button"
              >
                <div className="c-title">ไม่คิด VAT</div>
                <div className="c-desc">ใช้ราคาตามที่กรอกทั้งหมด</div>
              </div>
            </div>
          </div>
        </div>

        {/* summary sidebar */}
        <div className="summary-side">
          <div className="summary-card">
            <div className="s-label">ยอดสุทธิ</div>
            <div className="s-total">{baht(totals.grandTotal)}</div>
            <div className="s-line">
              <span>รวมก่อนส่วนลด</span>
              <span>{baht(totals.subtotal)}</span>
            </div>
            <div className="s-line">
              <span>ส่วนลด</span>
              <span>−{baht(totals.discountTotal)}</span>
            </div>
            {vatMode === 'included' ? (
              <>
                <div className="s-line">
                  <span>มูลค่าก่อน VAT</span>
                  <span>{baht(base)}</span>
                </div>
                <div className="s-line">
                  <span>VAT {vatRate}% (ถอดจากราคา)</span>
                  <span>{baht(totals.vatAmount)}</span>
                </div>
              </>
            ) : (
              <div className="s-line">
                <span>VAT</span>
                <span>ไม่คิด VAT</span>
              </div>
            )}
          </div>
          <button className="btn primary big block" onClick={save}>
            {editing ? 'บันทึกการแก้ไข' : 'บันทึกใบเสนอราคา'}
          </button>
          <button className="btn block" onClick={() => navigate('/quotations')}>
            ยกเลิก
          </button>
          <div className="note-card">
            ตรวจชื่อบริษัทและเลขผู้เสียภาษีที่หน้า “ข้อมูลบริษัท” ก่อนออก PDF เพื่อไม่ให้หัวเอกสารว่าง
          </div>
        </div>
      </div>
    </>
  );
}
