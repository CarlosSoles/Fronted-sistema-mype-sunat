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
  timeout: 120_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [
    ['list'],
    ['json', { outputFile: 'docs/pruebas/logs/e2e.json' }],
  ],
  /**
   * Las grabaciones y trazas van a una carpeta ignorada por git: la evidencia
   * curada (videos con nombre E2E-C*, GIF y capturas) vive en `videos/`, y
   * Playwright vacía `outputDir` al iniciar cada corrida.
   */
  outputDir: 'docs/pruebas/ejecuciones',
  use: {
    baseURL: 'https://syncsunat.tech',
    video: 'on',
    screenshot: 'on',
    trace: 'retain-on-failure',
    viewport: { width: 1440, height: 900 },
    launchOptions: { slowMo: 250 },
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
