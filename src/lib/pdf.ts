import puppeteer from 'puppeteer';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs/promises';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, '../../public');

const MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
};

/**
 * แปลง imagePath (เช่น "/uploads/xxx.png") เป็น data URL แบบ base64
 * เพื่อฝังในหน้า PDF โดยตรง (puppeteer setContent ไม่มี base URL ให้ resolve path สัมพัทธ์)
 * คืน null เมื่อไม่มีรูป/ไฟล์หาย/ชนิดไม่รองรับ เพื่อไม่ให้ PDF ล้ม
 */
async function imagePathToDataUrl(imagePath?: string | null): Promise<string | null> {
  if (!imagePath || !imagePath.startsWith('/uploads/')) return null;
  const ext = path.extname(imagePath).toLowerCase();
  const mime = MIME_BY_EXT[ext];
  if (!mime) return null;
  // กัน path traversal: ต่อ path แล้วต้องยังอยู่ใต้ public/uploads
  const filePath = path.resolve(publicDir, '.' + imagePath);
  const uploadsDir = path.join(publicDir, 'uploads');
  if (!filePath.startsWith(uploadsDir)) return null;
  try {
    const buf = await fs.readFile(filePath);
    return `data:${mime};base64,${buf.toString('base64')}`;
  } catch {
    return null;
  }
}

const baht = (n: unknown) =>
  Number(n).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const dateTh = (d: Date | string) =>
  new Date(d).toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' });

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** สร้าง HTML ใบเสนอราคาขนาด A4 */
export function quotationHtml(q: any, company: any): string {
  const rows = q.items
    .map(
      (it: any, i: number) => `
      <tr>
        <td class="c">${i + 1}</td>
        <td>${esc(it.description)}${it.imageDataUrl ? `<div><img class="item-img" src="${it.imageDataUrl}"></div>` : ''}</td>
        <td class="r">${baht(it.quantity)}</td>
        <td class="c">${esc(it.unit)}</td>
        <td class="r">${baht(it.unitPrice)}</td>
        <td class="r">${baht(it.discount)}</td>
        <td class="r">${baht(it.lineTotal)}</td>
      </tr>`,
    )
    .join('');

  const vatRow =
    q.vatMode === 'included'
      ? `<tr><td>VAT ${baht(q.vatRate)}% (รวมในราคา)</td><td class="r">${baht(q.vatAmount)}</td></tr>`
      : `<tr><td>VAT</td><td class="r">ไม่คิด VAT</td></tr>`;

  return `<!doctype html><html lang="th"><head><meta charset="utf-8">
  <style>
    * { font-family: 'TH Sarabun New', 'Sarabun', sans-serif; box-sizing: border-box; }
    body { margin: 0; padding: 24px; color: #1a1a1a; font-size: 15px; }
    .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0d6efd; padding-bottom: 12px; }
    .company h1 { margin: 0 0 4px; font-size: 22px; }
    .company p { margin: 2px 0; font-size: 13px; color: #444; }
    .doc { text-align: right; }
    .doc h2 { margin: 0; color: #0d6efd; font-size: 24px; }
    .meta { margin: 16px 0; display: flex; justify-content: space-between; font-size: 14px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th, td { border: 1px solid #ddd; padding: 6px 8px; font-size: 14px; }
    th { background: #f1f5ff; text-align: left; }
    td.c { text-align: center; } td.r { text-align: right; }
    .totals { width: 300px; margin-left: auto; margin-top: 12px; }
    .totals td { border: none; padding: 4px 8px; }
    .grand { font-weight: bold; font-size: 18px; border-top: 2px solid #0d6efd !important; }
    .logo { max-height: 70px; max-width: 180px; }
    .item-img { max-height: 90px; max-width: 140px; margin-top: 6px; border: 1px solid #ddd; border-radius: 4px; }
  </style></head><body>
    <div class="head">
      <div class="company">
        ${company.logoPath ? `<img class="logo" src="${esc(company.logoPath)}">` : ''}
        <h1>${esc(company.name)}</h1>
        ${company.address ? `<p>${esc(company.address)}</p>` : ''}
        ${company.taxId ? `<p>เลขประจำตัวผู้เสียภาษี: ${esc(company.taxId)}</p>` : ''}
        ${company.phone ? `<p>โทร: ${esc(company.phone)}</p>` : ''}
      </div>
      <div class="doc">
        <h2>ใบเสนอราคา</h2>
        <p><strong>เลขที่:</strong> ${esc(q.quotationNo)}</p>
        <p><strong>วันที่:</strong> ${dateTh(q.issueDate)}</p>
        <p><strong>ใช้ได้ถึง:</strong> ${dateTh(q.expireDate)}</p>
      </div>
    </div>

    <div class="meta">
      <div><strong>ลูกค้า:</strong> ${esc(q.customer?.name ?? '-')}<br>
      ${q.customer?.address ? esc(q.customer.address) : ''}</div>
    </div>

    <table>
      <thead><tr>
        <th class="c">#</th><th>รายการ</th><th class="r">จำนวน</th>
        <th class="c">หน่วย</th><th class="r">ราคา/หน่วย</th><th class="r">ส่วนลด</th><th class="r">รวม</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>

    <table class="totals">
      <tr><td>ยอดรวม</td><td class="r">${baht(q.subtotal)}</td></tr>
      <tr><td>ส่วนลดรวม</td><td class="r">${baht(q.discountTotal)}</td></tr>
      ${vatRow}
      <tr class="grand"><td>ยอดสุทธิ</td><td class="r">${baht(q.grandTotal)}</td></tr>
    </table>

    ${q.note ? `<p style="margin-top:24px"><strong>หมายเหตุ:</strong> ${esc(q.note)}</p>` : ''}
  </body></html>`;
}

/** render HTML -> PDF (A4) ด้วย puppeteer */
export async function renderQuotationPdf(q: any, company: any): Promise<Buffer> {
  // แปลง imagePath ของแต่ละรายการเป็น data URL เพื่อฝังใน PDF
  const items = await Promise.all(
    (q.items ?? []).map(async (it: any) => ({
      ...it,
      imageDataUrl: await imagePathToDataUrl(it.imagePath),
    })),
  );
  const html = quotationHtml({ ...q, items }, company);
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle0' });
    const pdf = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: '12mm', bottom: '12mm', left: '12mm', right: '12mm' },
    });
    return Buffer.from(pdf);
  } finally {
    await browser.close();
  }
}
