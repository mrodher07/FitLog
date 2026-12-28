import path from 'node:path';
import { defineConfig } from 'vitest/config';

/** Aquí sólo se prueba lo que no necesita un móvil: datos, cálculos y colores. */
export default defineConfig({
  resolve: {
    alias: {
      '@comun': path.resolve(__dirname, '../src'),
      '@': path.resolve(__dirname, 'src'),
    },
  },
  test: { include: ['src/**/*.test.ts'] },
});
