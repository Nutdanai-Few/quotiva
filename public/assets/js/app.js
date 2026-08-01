// Shared helpers สำหรับทุกหน้า (vanilla JS)

export const api = {
  async req(method, url, body) {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json().catch(() => ({ success: false, error: { message: 'อ่านผลลัพธ์ไม่ได้' } }));
    if (!res.ok || !json.success) {
      throw new Error(json.error?.message || `ผิดพลาด (${res.status})`);
    }
    return json.data;
  },
  get(url) { return this.req('GET', url); },
  post(url, b) { return this.req('POST', url, b); },
  put(url, b) { return this.req('PUT', url, b); },
  del(url) { return this.req('DELETE', url); },
};

export const baht = (n) =>
  Number(n || 0).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const dateTh = (d) =>
  new Date(d).toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric' });

export function toast(msg, isError = false) {
  const el = document.createElement('div');
  el.className = 'toast' + (isError ? ' error' : '');
  el.textContent = msg;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 300); }, 2800);
}

export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'html') node.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else if (v != null) node.setAttribute(k, v);
  }
  for (const c of children) node.append(c?.nodeType ? c : document.createTextNode(c ?? ''));
  return node;
}

const NAV = [
  { group: '', items: [
    { href: '/', label: '📊 แดชบอร์ด' },
    { href: '/quotations/list.html', label: '📄 ใบเสนอราคา' },
    { href: '/reports/index.html', label: '💰 สรุปยอดขาย' },
  ]},
  { group: 'ข้อมูลหลัก (Master)', items: [
    { href: '/master/company.html', label: '🏢 ข้อมูลบริษัท' },
    { href: '/master/settings.html', label: '⚙️ ตั้งค่าระบบ' },
    { href: '/master/customers.html', label: '👥 ลูกค้า' },
    { href: '/master/products.html', label: '📦 สินค้า/บริการ' },
    { href: '/master/payment-channels.html', label: '💳 ช่องทางรับเงิน' },
  ]},
];

export function renderShell(activeHref) {
  const sidebar = el('nav', { class: 'sidebar' });
  sidebar.append(el('div', { class: 'brand' }, 'Quotiva'));
  for (const section of NAV) {
    if (section.group) sidebar.append(el('div', { class: 'group' }, section.group));
    for (const item of section.items) {
      const a = el('a', { href: item.href }, item.label);
      if (item.href === activeHref) a.classList.add('active');
      sidebar.append(a);
    }
  }
  const main = el('main', { class: 'main' });
  const app = el('div', { class: 'app' }, sidebar, main);
  document.body.prepend(app);
  return main;
}
