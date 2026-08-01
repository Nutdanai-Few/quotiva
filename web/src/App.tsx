import { useEffect } from 'react';
import { HashRouter, Route, Routes } from 'react-router-dom';
import { store, useStore } from './db/store';
import { ThemeProvider, ToastProvider } from './components/ui';
import { Shell } from './components/Shell';
import { Welcome } from './pages/Welcome';
import { Dashboard } from './pages/Dashboard';
import { Customers } from './pages/Customers';
import { Products } from './pages/Products';
import { PaymentChannels } from './pages/PaymentChannels';
import { Company } from './pages/Company';
import { Settings } from './pages/Settings';
import { QuotationList } from './pages/QuotationList';
import { QuotationEdit } from './pages/QuotationEdit';
import { Reports } from './pages/Reports';

export function App() {
  const s = useStore();
  useEffect(() => {
    void store.init();
  }, []);

  let body: React.ReactNode;
  if (s.status === 'loading') {
    body = <div className="welcome"><div className="logo">Quotiva</div><p className="muted">กำลังโหลด…</p></div>;
  } else if (s.status !== 'ready') {
    body = <Welcome />;
  } else {
    body = (
      <HashRouter>
        <Routes>
          <Route element={<Shell />}>
            <Route index element={<Dashboard />} />
            <Route path="quotations" element={<QuotationList />} />
            <Route path="quotations/new" element={<QuotationEdit />} />
            <Route path="quotations/:id" element={<QuotationEdit />} />
            <Route path="reports" element={<Reports />} />
            <Route path="company" element={<Company />} />
            <Route path="settings" element={<Settings />} />
            <Route path="customers" element={<Customers />} />
            <Route path="products" element={<Products />} />
            <Route path="payment-channels" element={<PaymentChannels />} />
            <Route path="*" element={<Dashboard />} />
          </Route>
        </Routes>
      </HashRouter>
    );
  }

  return (
    <ThemeProvider>
      <ToastProvider>{body}</ToastProvider>
    </ThemeProvider>
  );
}
