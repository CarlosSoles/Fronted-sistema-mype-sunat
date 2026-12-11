import { defineConfig, devices } from '@playwright/test';

/**
 * Configuración de Playwright para pruebas de Caja Negra (UI).
 * Se ejecuta contra el entorno local (o PLAYWRIGHT_BASE_URL) generando
 * capturas automáticas por escenario, logs y reporte JSON separado de E2E.
 */
export default defineConfig({
  testDir: './test/blackbox',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [
    ['list'],
    ['json', { outputFile: 'test/evidencias/blackbox/json/playwright-results.json' }],
  ],
  outputDir: 'test/evidencias/blackbox/ejecuciones',
  use: {
    baseURL:
      (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.PLAYWRIGHT_BASE_URL ||
      'http://localhost:5173',
    video: 'off',
    screenshot: 'on',
    trace: 'retain-on-failure',
    viewport: { width: 1440, height: 900 },
    launchOptions: { slowMo: 150 },
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
