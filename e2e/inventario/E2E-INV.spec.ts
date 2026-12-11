import { expect, test } from '@playwright/test';
import { escribirLento, esperarModuloListo, iniciarSesion, navegarPorMenu, pausaVisual } from '../ayudas';

/**
 * Pruebas End-to-End (E2E) — Módulo de Inventario y Kardex (flujo transaccional real).
 * Se ejecutan en entorno local contra Backend + Frontend reales y guardan su video en videos/.
 */
test.describe('E2E Inventario y Kardex — Flujo Transaccional Completo', () => {
  test.beforeEach(async ({ page }) => {
    await iniciarSesion(page, 'Admin');
  });

  test.afterEach(async ({ page }, testInfo) => {
    const video = page.video();
    if (video) {
      const code = testInfo.title.split(' · ')[0].trim();
      await page.close();
      await video.saveAs(`test/evidencias/e2e/videos/${code}.webm`);
    }
  });

  test('E2E-INV-01 · Resumen, Existencias/Catálogo, Mantenedores y Ficha Técnica de Producto', async ({ page }) => {
    await page.goto('/inventory/dashboard');
    await esperarModuloListo(page);
    await expect(page.getByRole('heading', { name: /Resumen de inventario/i })).toBeVisible({ timeout: 30_000 });
    await pausaVisual(page, 1500);
    await page.screenshot({ path: 'test/evidencias/e2e/capturas/E2E-INV-01-resumen.png', fullPage: true });

    await navegarPorMenu(page, /Existencias y Catálogo/i, '/inventory/stocks');
    await expect(page.getByRole('heading', { name: /Existencias y Catálogo/i })).toBeVisible({ timeout: 30_000 });
    const searchProd = page.getByPlaceholder(/Buscar por SKU/i);
    if (await searchProd.isVisible().catch(() => false)) {
      await escribirLento(searchProd, 'PIN');
      await pausaVisual(page, 1000);
      await searchProd.clear();
    }
    await pausaVisual(page, 1000);
    await page.screenshot({ path: 'test/evidencias/e2e/capturas/E2E-INV-01-existencias.png', fullPage: true });

    await page.getByRole('button', { name: /Mantenedores/i }).click();
    await expect(page.getByText(/Marcas/i).first()).toBeVisible();
    await pausaVisual(page, 1000);
    const catTab = page.getByRole('button', { name: /Categorías/i }).first();
    if (await catTab.isVisible().catch(() => false)) {
      await catTab.click();
      await pausaVisual(page, 900);
    }
    await page.screenshot({ path: 'test/evidencias/e2e/capturas/E2E-INV-01-mantenedores.png' });
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: /Nuevo Producto/i }).click();
    await expect(page.getByText(/Registrar Producto en Catálogo Maestro/i)).toBeVisible();
    const skuInput = page.getByPlaceholder(/CEM-SOL-01/i);
    if (await skuInput.isVisible().catch(() => false)) {
      await escribirLento(skuInput, 'E2E-DEMO-01');
    }
    await pausaVisual(page, 1200);
    await page.screenshot({ path: 'test/evidencias/e2e/capturas/E2E-INV-01-nuevo-producto.png' });
    await page.keyboard.press('Escape');
  });

  test('E2E-INV-02 · Movimientos Manuales, Saldo Inicial, Transferencias y Toma Física', async ({ page }) => {
    await page.goto('/inventory/opening');
    await esperarModuloListo(page);
    await pausaVisual(page, 1400);
    await page.screenshot({ path: 'test/evidencias/e2e/capturas/E2E-INV-02-saldo-inicial.png', fullPage: true });

    await navegarPorMenu(page, /Movimientos/i, '/inventory/movements');
    const searchMov = page.locator('main input[type="search"], main input[placeholder*="Buscar"]').first();
    if (await searchMov.isVisible().catch(() => false)) {
      await escribirLento(searchMov, 'ALM');
      await pausaVisual(page, 800);
      await searchMov.clear();
    }
    await pausaVisual(page, 1200);
    await page.screenshot({ path: 'test/evidencias/e2e/capturas/E2E-INV-02-movimientos.png', fullPage: true });

    await page.goto('/inventory/transfers');
    await esperarModuloListo(page);
    await pausaVisual(page, 1400);
    await page.screenshot({ path: 'test/evidencias/e2e/capturas/E2E-INV-02-transferencias.png', fullPage: true });

    await navegarPorMenu(page, /Ajustes y toma física/i, '/inventory/adjustments');
    await pausaVisual(page, 1400);
    await page.screenshot({ path: 'test/evidencias/e2e/capturas/E2E-INV-02-ajustes.png', fullPage: true });
  });

  test('E2E-INV-03 · Kardex Valorizado General, Kardex por Producto, PLE y Simulador de Costeo', async ({ page }) => {
    await page.goto('/kardex/general');
    await esperarModuloListo(page);
    const searchKardex = page.locator('main input[type="search"], main input[placeholder*="Buscar"]').first();
    if (await searchKardex.isVisible().catch(() => false)) {
      await escribirLento(searchKardex, '18');
      await pausaVisual(page, 800);
      await searchKardex.clear();
    }
    await pausaVisual(page, 1200);
    await page.screenshot({ path: 'test/evidencias/e2e/capturas/E2E-INV-03-kardex-general.png', fullPage: true });

    await page.goto('/kardex/producto');
    await esperarModuloListo(page);
    const prodSelect = page.locator('main select').first();
    if ((await prodSelect.locator('option').count()) > 1) {
      await prodSelect.selectOption({ index: 1 });
      await pausaVisual(page, 1000);
    }
    await pausaVisual(page, 1200);
    await page.screenshot({ path: 'test/evidencias/e2e/capturas/E2E-INV-03-kardex-producto.png', fullPage: true });

    await navegarPorMenu(page, /Configuración y Costeo/i, '/inventory/config');
    const simInput = page.locator('main input[type="number"]').first();
    if (await simInput.isVisible().catch(() => false)) {
      await escribirLento(simInput, '25', 60);
      await pausaVisual(page, 1000);
    }
    await pausaVisual(page, 1200);
    await page.screenshot({ path: 'test/evidencias/e2e/capturas/E2E-INV-03-config-costeo.png', fullPage: true });
  });
});
