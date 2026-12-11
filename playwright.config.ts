import { defineConfig, devices } from '@playwright/test';

/**
 * Configuración de las pruebas end-to-end.
 *
 * El profesor pidió que el recorrido quede grabado y que la ejecución sea
 * reproducible: por eso se graba video de cada prueba y se guardan capturas en
 * cada paso. Se ejecuta contra la aplicación publicada.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 180_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [
    ['list'],
    ['json', { outputFile: 'test/evidencias/e2e/json/playwright-results.json' }],
  ],
  /**
   * Las grabaciones y trazas temporales van a `ejecuciones/`, mientras que las
   * evidencias finales E2E (videos, capturas, logs y JSON) se guardan en
   * `test/evidencias/e2e/`.
   */
  outputDir: 'test/evidencias/e2e/ejecuciones',
  use: {
    baseURL:
      (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.PLAYWRIGHT_BASE_URL ||
      'http://localhost:5173',
    video: 'on',
    screenshot: 'on',
    trace: 'retain-on-failure',
    viewport: { width: 1440, height: 900 },
    launchOptions: { slowMo: 900 },
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
