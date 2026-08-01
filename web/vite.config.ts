/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base ต้องตรงกับชื่อ repo บน GitHub Pages: https://<user>.github.io/quotiva/
export default defineConfig({
  base: '/quotiva/',
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    coverage: {
      provider: 'v8',
      // เฉพาะชั้น logic/domain ที่เป็น pure — ส่วน browser (FS Access/IndexedDB/React) ทดสอบด้วย manual/E2E
      include: [
        'src/logic/**',
        'src/db/operations.ts',
        'src/db/seed.ts',
        'src/db/serialize.ts',
      ],
      exclude: ['**/*.test.ts'],
      thresholds: { lines: 95, functions: 95, branches: 85, statements: 95 },
    },
  },
});
