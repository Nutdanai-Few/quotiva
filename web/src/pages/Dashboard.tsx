import { Link } from 'react-router-dom';
import { useData } from '../db/store';
import { summarizeSales } from '../db/operations';
import { baht, ChannelBadges, dateThLong, greeting, initial, isoDate, timeTh } from '../components/ui';

export function Dashboard() {
  const data = useData();
  const now = new Date();
  const today = isoDate(now);
  const s = summarizeSales(data, today, today);
  const custName = new Map(data.customers.map((c) => [c.id, c.name]));
  const chan = new Map(data.paymentChannels.map((c) => [c.id, { name: c.name, type: c.type }]));

  const split = s.cash + s.transfer;
  const cashPct = split > 0 ? Math.round((s.cash / split) * 100) : 0;
  const transferPct = split > 0 ? 100 - cashPct : 0;
  const cashTurn = split > 0 ? s.cash / split : 0;

  const bills = [...s.sales].sort((a, b) => b.saleDate.localeCompare(a.saleDate));

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title" style={{ marginBottom: 0 }}>
            {greeting(now)} 👋
          </h1>
          <p className="page-sub">
            วันนี้ {dateThLong(now)} · ขายไปแล้ว {s.billCount} บิล
          </p>
        </div>
        <Link className="btn primary big" to="/quotations/new">
          + สร้างใบเสนอราคา
        </Link>
      </div>

      <div className="summary-grid">
        <div className="kpi hero">
          <div className="label">ยอดขายรวมวันนี้</div>
          <div className="value">{baht(s.grandTotal)}</div>
          <div className="sub">บาท · {s.billCount} บิล</div>
        </div>
        <div className="kpi cash">
          <div className="label">
            <span className="ico">฿</span>เงินสด
          </div>
          <div className="value">{baht(s.cash)}</div>
          <div className="meter cash">
            <span style={{ width: `${cashPct}%` }} />
          </div>
          <div className="sub">คิดเป็น {cashPct}% ของยอดวันนี้</div>
        </div>
        <div className="kpi transfer">
          <div className="label">
            <span className="ico">⇄</span>เงินโอน
          </div>
          <div className="value">{baht(s.transfer)}</div>
          <div className="meter transfer">
            <span style={{ width: `${transferPct}%` }} />
          </div>
          <div className="sub">คิดเป็น {transferPct}% ของยอดวันนี้</div>
        </div>
      </div>

      <div className="dash-cols">
        <div className="card">
          <h3>สัดส่วนช่องทางรับเงิน</h3>
          <div className="donut-wrap">
            <div
              className="donut"
              style={{
                background: `conic-gradient(var(--cash) 0turn ${cashTurn}turn, var(--transfer) ${cashTurn}turn 1turn)`,
              }}
            >
              <div className="donut-hole">
                <div>
                  <div className="n1">{s.billCount} บิล</div>
                  <div className="n2">{baht(s.grandTotal).replace('.00', '')}</div>
                </div>
              </div>
            </div>
            <div className="legend">
              <span>
                <i style={{ background: 'var(--cash)' }} />เงินสด {cashPct}%
              </span>
              <span>
                <i style={{ background: 'var(--transfer)' }} />เงินโอน {transferPct}%
              </span>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <h3>บิลวันนี้</h3>
            <span className="spacer" />
            <Link to="/reports">ดูทั้งหมด</Link>
          </div>
          {bills.length === 0 ? (
            <div className="empty">วันนี้ยังไม่มีรายการขาย — เริ่มด้วยการสร้างใบเสนอราคา</div>
          ) : (
            <div className="rowlist">
              {bills.map((sale) => {
                const name = sale.customerId != null ? (custName.get(sale.customerId) ?? '-') : '-';
                return (
                  <div className="rowitem" key={sale.id}>
                    <span className="avatar">{initial(name)}</span>
                    <div className="grow">
                      <div className="t1">{name}</div>
                      <div className="t2 mono">
                        {sale.saleNo} · {timeTh(sale.saleDate)}
                      </div>
                    </div>
                    <ChannelBadges payments={sale.payments} chan={chan} short={sale.payments.length > 1} />
                    <div className="amt">{baht(sale.grandTotal)}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
