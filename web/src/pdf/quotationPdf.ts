// สร้าง PDF ใบเสนอราคาฝั่ง browser ด้วย pdfmake + ฟอนต์ไทย Sarabun
// ดีไซน์อ้างอิงเอกสารจริง: หัวโลโก้+บริษัท, แบดจ์ "ใบเสนอราคา", กล่องเลขที่/วันที่,
// ตารางกรอบเต็ม, บล็อกเงื่อนไข และช่องลงนามผู้เสนอราคา/ผู้อนุมัติ
import pdfMake from 'pdfmake/build/pdfmake';
import type { Column, Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces';
import type { Company, Customer, Quotation, QuotivaData } from '../db/types';
import { round2 } from '../logic/vat';

const BRAND = '#6d54d6'; // ม่วงหัวเอกสาร
const INK = '#1a1a1a';
const MUTED = '#555';
const LINE = '#333';
const HEAD_FILL = '#ececf3';
const MIN_ROWS = 8; // เติมแถวว่างให้ตารางเต็มหน้าเหมือนเอกสารอ้างอิง

const baht = (n: unknown) =>
  Number(n || 0).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// วันที่แบบสั้น พ.ศ. เช่น 29/7/2569
const dateShort = (d: string | Date) =>
  new Date(d).toLocaleDateString('th-TH', { day: 'numeric', month: 'numeric', year: 'numeric' });

function arrayBufferToBase64(buf: ArrayBuffer): string {
  let binary = '';
  const bytes = new Uint8Array(buf);
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

let fontsReady: Promise<void> | null = null;
async function ensureFonts(): Promise<void> {
  if (fontsReady) return fontsReady;
  fontsReady = (async () => {
    const base = import.meta.env.BASE_URL;
    const [reg, bold] = await Promise.all([
      fetch(`${base}fonts/Sarabun-Regular.ttf`).then((r) => r.arrayBuffer()),
      fetch(`${base}fonts/Sarabun-Bold.ttf`).then((r) => r.arrayBuffer()),
    ]);
    (pdfMake as unknown as { vfs: Record<string, string> }).vfs = {
      'Sarabun-Regular.ttf': arrayBufferToBase64(reg),
      'Sarabun-Bold.ttf': arrayBufferToBase64(bold),
    };
    pdfMake.fonts = {
      Sarabun: {
        normal: 'Sarabun-Regular.ttf',
        bold: 'Sarabun-Bold.ttf',
        italics: 'Sarabun-Regular.ttf',
        bolditalics: 'Sarabun-Bold.ttf',
      },
    };
  })();
  return fontsReady;
}

const CONTENT_WIDTH = 527; // A4 กว้าง 595 − ขอบซ้าย/ขวา 34*2

// ---- หัวเอกสาร: โลโก้+บริษัท (ซ้าย) / แบดจ์+กล่องเลขที่ (ขวา) ----
function header(q: Quotation, company: Company): Content {
  const left: Content[] = [
    ...(company.logoDataUrl
      ? [{ image: company.logoDataUrl, fit: [170, 60] as [number, number], margin: [0, 0, 0, 6] as [number, number, number, number] }]
      : []),
    { text: company.name, fontSize: 15, bold: true, color: INK },
    ...(company.nameEn ? [{ text: company.nameEn, fontSize: 11, bold: true, color: INK }] : []),
    ...(company.address ? [{ text: `ที่อยู่ : ${company.address}`, fontSize: 9.5, color: MUTED, margin: [0, 3, 0, 0] as [number, number, number, number] }] : []),
    ...(company.phone || company.email
      ? [{ text: [
          ...(company.phone ? [{ text: `โทร : ${company.phone}  `, fontSize: 9.5, color: MUTED }] : []),
          ...(company.email ? [{ text: `E-mail : ${company.email}`, fontSize: 9.5, color: MUTED }] : []),
        ] }]
      : []),
    ...(company.taxId ? [{ text: `เลขประจำตัวผู้เสียภาษี : ${company.taxId}`, fontSize: 9.5, color: MUTED }] : []),
  ];

  const infoBox: Content = {
    table: {
      widths: [42, '*'],
      body: [
        [{ text: 'วันที่', fontSize: 10, color: MUTED }, { text: dateShort(q.issueDate), fontSize: 10, alignment: 'right', bold: true }],
        [{ text: 'เลขที่', fontSize: 10, color: MUTED }, { text: q.quotationNo, fontSize: 10, alignment: 'right', bold: true }],
      ],
    },
    layout: {
      hLineWidth: (i: number) => (i === 1 ? 0.5 : 0),
      vLineWidth: () => 0,
      hLineColor: () => '#ccc',
      paddingLeft: () => 2,
      paddingRight: () => 2,
      paddingTop: () => 3,
      paddingBottom: () => 3,
    },
  };

  const right: Column = {
    width: 170,
    stack: [
      {
        table: { widths: ['*'], body: [[{ text: 'ใบเสนอราคา', color: '#fff', bold: true, fontSize: 16, alignment: 'center', margin: [0, 6, 0, 6] }]] },
        layout: { hLineWidth: () => 0, vLineWidth: () => 0, fillColor: () => BRAND },
      },
      {
        margin: [0, 10, 0, 0],
        table: { widths: ['*'], body: [[{ stack: [infoBox], margin: [4, 4, 4, 4] }]] },
        layout: { hLineWidth: () => 1, vLineWidth: () => 1, hLineColor: () => BRAND, vLineColor: () => BRAND },
      },
    ],
  };

  return { columns: [{ width: '*', stack: left }, right], columnGap: 16 };
}

// ---- บล็อกข้อมูลลูกค้า ----
function customerBlock(customer: Customer | undefined, fallbackName: string): Content {
  const name = customer?.name ?? fallbackName;
  const rows: Content[] = [{ text: [{ text: 'เรียน : ', bold: true }, { text: name, bold: true }], fontSize: 11 }];
  if (customer?.address) rows.push({ text: [{ text: 'ที่อยู่ : ', bold: true }, customer.address], fontSize: 10, color: MUTED, margin: [0, 2, 0, 0] });
  const line3: Content[] = [];
  if (customer?.phone) line3.push({ text: [{ text: 'โทร : ', bold: true }, customer.phone] });
  if (customer?.taxId) line3.push({ text: [{ text: '   เลขผู้เสียภาษี : ', bold: true }, customer.taxId] });
  if (line3.length) rows.push({ text: line3, fontSize: 10, color: MUTED, margin: [0, 2, 0, 0] });
  return { stack: rows, margin: [0, 14, 0, 12] };
}

// ---- ตารางรายการ + สรุปยอด ----
function itemsTable(q: Quotation): Content {
  const th = (t: string, align: 'left' | 'center' | 'right' = 'left') => ({ text: t, bold: true, fontSize: 10, alignment: align, fillColor: HEAD_FILL });

  // ช่องรายละเอียด: ข้อความ + รูปประกอบ (ถ้ามี) เรียงเป็น stack
  const descCell = (it: Quotation['items'][number]): TableCell =>
    it.imageDataUrl
      ? {
          stack: [
            { text: it.description, fontSize: 10 },
            { image: it.imageDataUrl, fit: [120, 90], margin: [0, 4, 0, 0] },
          ],
        }
      : { text: it.description, fontSize: 10 };

  const itemRows: TableCell[][] = q.items.map((it, i) => [
    { text: String(i + 1), alignment: 'center', fontSize: 10 },
    descCell(it),
    { text: baht(it.quantity), alignment: 'right', fontSize: 10 },
    { text: it.unit, alignment: 'center', fontSize: 10 },
    { text: baht(it.unitPrice), alignment: 'right', fontSize: 10 },
    { text: it.discount ? baht(it.discount) : '', alignment: 'right', fontSize: 10 },
    { text: baht(it.lineTotal), alignment: 'right', fontSize: 10 },
  ]);

  // เติมแถวว่างให้เต็มหน้า
  const pad = Math.max(0, MIN_ROWS - itemRows.length);
  for (let i = 0; i < pad; i++) {
    itemRows.push([
      { text: ' ', alignment: 'center', fontSize: 10 },
      { text: ' ', fontSize: 10 },
      { text: '', fontSize: 10 },
      { text: '', fontSize: 10 },
      { text: '', fontSize: 10 },
      { text: '', fontSize: 10 },
      { text: '', fontSize: 10 },
    ]);
  }

  const base = round2(q.grandTotal - q.vatAmount);
  const totalRow = (label: string, value: string, bold = false): TableCell[] => [
    { text: label, colSpan: 6, alignment: 'right', bold, fontSize: bold ? 12 : 10, margin: [0, 1, 0, 1] },
    {}, {}, {}, {}, {},
    { text: value, alignment: 'right', bold, fontSize: bold ? 12 : 10 },
  ];

  const totals: TableCell[][] = [totalRow('รวมเป็นเงิน', baht(q.subtotal))];
  if (q.discountTotal > 0) totals.push(totalRow('ส่วนลด', `−${baht(q.discountTotal)}`));
  if (q.vatMode === 'included') {
    totals.push(totalRow('มูลค่าก่อนภาษี', baht(base)));
    totals.push(totalRow(`ภาษีมูลค่าเพิ่ม ${baht(q.vatRate)}%`, baht(q.vatAmount)));
  }
  totals.push(totalRow('รวมเงินทั้งหมด', baht(q.grandTotal), true));

  return {
    margin: [0, 0, 0, 0],
    table: {
      headerRows: 1,
      widths: [18, '*', 48, 42, 62, 52, 68],
      body: [
        [th('#', 'center'), th('รายการ'), th('จำนวน', 'right'), th('หน่วย', 'center'), th('ราคา/หน่วย', 'right'), th('ส่วนลด', 'right'), th('จำนวนเงิน', 'right')],
        ...itemRows,
        ...totals,
      ],
    },
    layout: {
      hLineWidth: () => 0.5,
      vLineWidth: () => 0.5,
      hLineColor: () => LINE,
      vLineColor: () => LINE,
      paddingTop: () => 4,
      paddingBottom: () => 4,
      paddingLeft: () => 6,
      paddingRight: () => 6,
    },
  };
}

// ---- บล็อกเงื่อนไข ----
function conditions(q: Quotation, s: QuotivaData['settings']): Content {
  const row = (label: string, value: string): Content => ({
    columns: [
      { width: 120, text: `${label} :`, italics: true, bold: true, fontSize: 10 },
      { width: '*', text: value, italics: true, fontSize: 10 },
    ],
    margin: [0, 2, 0, 0],
  });
  const list: Content[] = [];
  if (q.note) list.push({ text: [{ text: 'เงื่อนไขการเสนอราคา : ', bold: true, italics: true }, { text: q.note, italics: true }], fontSize: 10, margin: [0, 0, 0, 4] });
  if (s.termLeadTime) list.push(row('ระยะเวลาดำเนินการ', s.termLeadTime));
  if (s.termValidity) list.push(row('กำหนดยืนราคา', s.termValidity));
  if (s.termPayment) list.push(row('เงื่อนไขการชำระ', s.termPayment));
  return { stack: list, margin: [0, 14, 0, 0] };
}

// ---- ช่องลงนาม ผู้เสนอราคา / ผู้อนุมัติ ----
function signatures(q: Quotation, company: Company, preparedBy: string): Content {
  const sigLine: Content = { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 180, y2: 0, lineWidth: 0.7, lineColor: '#888' }], margin: [0, 4, 0, 3] };
  const block = (role: string, opts: { withSignature?: boolean; name?: string } = {}): Column => ({
    width: '*',
    alignment: 'center',
    stack: [
      opts.withSignature && company.signatureDataUrl
        ? { image: company.signatureDataUrl, fit: [110, 42] as [number, number], alignment: 'center', margin: [0, 0, 0, 0] }
        : { text: ' ', margin: [0, 0, 0, 42] as [number, number, number, number] },
      sigLine,
      { text: role, bold: true, fontSize: 10 },
      ...(opts.name ? [{ text: `( ${opts.name} )`, fontSize: 9.5, color: MUTED }] : []),
      { text: `วันที่ ${dateShort(q.issueDate)}`, fontSize: 9.5, color: MUTED, margin: [0, 4, 0, 0] as [number, number, number, number] },
    ],
  });
  return {
    margin: [0, 26, 0, 0],
    columns: [
      block('ผู้เสนอราคา', { withSignature: true, name: preparedBy || undefined }),
      { width: 30, text: '' },
      block('ผู้อนุมัติ'),
    ],
  };
}

function buildDoc(q: Quotation, data: QuotivaData, customer: Customer | undefined, fallbackName: string): TDocumentDefinitions {
  return {
    pageSize: 'A4',
    pageMargins: [34, 30, 34, 34],
    defaultStyle: { font: 'Sarabun', fontSize: 11, color: INK },
    content: [
      header(q, data.company),
      { canvas: [{ type: 'line', x1: 0, y1: 8, x2: CONTENT_WIDTH, y2: 8, lineWidth: 1.5, lineColor: BRAND }], margin: [0, 4, 0, 0] },
      customerBlock(customer, fallbackName),
      itemsTable(q),
      conditions(q, data.settings),
      signatures(q, data.company, data.settings.preparedBy),
    ],
  };
}

async function create(q: Quotation, data: QuotivaData) {
  await ensureFonts();
  const customer = data.customers.find((c) => c.id === q.customerId);
  return pdfMake.createPdf(buildDoc(q, data, customer, customer?.name ?? '-'));
}

export async function openQuotationPdf(q: Quotation, data: QuotivaData) {
  (await create(q, data)).open();
}

export async function downloadQuotationPdf(q: Quotation, data: QuotivaData) {
  (await create(q, data)).download(`${q.quotationNo}.pdf`);
}
