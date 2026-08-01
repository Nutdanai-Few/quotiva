import { describe, it, expect } from 'vitest';
import { quotationHtml } from './pdf.js';

const company = {
  name: 'บริษัท มุก จำกัด',
  taxId: '0105561000000',
  address: 'กรุงเทพฯ',
  phone: '021234567',
  logoPath: null,
};

const baseQuotation = {
  quotationNo: 'QT-202607-0001',
  issueDate: '2026-07-30',
  expireDate: '2026-08-29',
  customer: { name: 'ลูกค้าทดสอบ', address: 'เชียงใหม่' },
  subtotal: 200,
  discountTotal: 0,
  vatAmount: 0,
  grandTotal: 200,
  note: null,
  items: [
    { description: 'สินค้า A', unit: 'ชิ้น', quantity: 2, unitPrice: 100, discount: 0, lineTotal: 200 },
  ],
};

describe('quotationHtml', () => {
  it('มีชื่อบริษัทและเลขที่เอกสารในเอกสาร', () => {
    const html = quotationHtml({ ...baseQuotation, vatMode: 'none', vatRate: 7 }, company);
    expect(html).toContain('บริษัท มุก จำกัด');
    expect(html).toContain('QT-202607-0001');
    expect(html).toContain('สินค้า A');
  });

  it('โหมด none แสดง "ไม่คิด VAT"', () => {
    const html = quotationHtml({ ...baseQuotation, vatMode: 'none', vatRate: 7 }, company);
    expect(html).toContain('ไม่คิด VAT');
  });

  it('โหมด included แสดงบรรทัด VAT พร้อมอัตรา', () => {
    const html = quotationHtml(
      { ...baseQuotation, vatMode: 'included', vatRate: 7, vatAmount: 13.08 },
      company,
    );
    expect(html).toContain('รวมในราคา');
  });

  it('แสดง <img> เมื่อรายการมี imageDataUrl', () => {
    const dataUrl = 'data:image/png;base64,iVBORw0KGgo=';
    const html = quotationHtml(
      {
        ...baseQuotation,
        vatMode: 'none',
        vatRate: 7,
        items: [{ ...baseQuotation.items[0], imageDataUrl: dataUrl }],
      },
      company,
    );
    expect(html).toContain('<img class="item-img"');
    expect(html).toContain(dataUrl);
  });

  it('ไม่มีแท็ก <img> ในบรรทัดเมื่อรายการไม่มีรูป', () => {
    const html = quotationHtml({ ...baseQuotation, vatMode: 'none', vatRate: 7 }, company);
    expect(html).not.toContain('<img class="item-img"');
  });

  it('escape อักขระ HTML กัน XSS', () => {
    const html = quotationHtml(
      { ...baseQuotation, vatMode: 'none', vatRate: 7, customer: { name: '<script>x</script>' } },
      company,
    );
    expect(html).not.toContain('<script>x</script>');
    expect(html).toContain('&lt;script&gt;');
  });
});
