import express from 'express';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { errorHandler, fail } from './lib/http.js';
import { companyRouter } from './routes/company.js';
import { settingsRouter } from './routes/settings.js';
import { customersRouter } from './routes/customers.js';
import { productsRouter } from './routes/products.js';
import { paymentChannelsRouter } from './routes/paymentChannels.js';
import { quotationsRouter } from './routes/quotations.js';
import { salesRouter } from './routes/sales.js';
import { reportsRouter } from './routes/reports.js';
import { uploadsRouter } from './routes/uploads.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // REST API
  app.use('/api/company', companyRouter);
  app.use('/api/settings', settingsRouter);
  app.use('/api/customers', customersRouter);
  app.use('/api/products', productsRouter);
  app.use('/api/payment-channels', paymentChannelsRouter);
  app.use('/api/quotations', quotationsRouter);
  app.use('/api/sales', salesRouter);
  app.use('/api/reports', reportsRouter);
  app.use('/api/uploads', uploadsRouter);

  app.get('/api/health', (_req, res) => res.json({ success: true, data: 'ok' }));

  // เสิร์ฟ static front-end
  const publicDir = path.resolve(__dirname, '../public');
  app.use(express.static(publicDir));

  // 404 สำหรับ API ที่ไม่มี
  app.use('/api', (_req, res) => fail(res, 404, 'ไม่พบ endpoint'));

  app.use(errorHandler);
  return app;
}
