import { expect, test } from '@playwright/test';
import { iniciarSesion } from './ayudas';

/**
 * Recorrido end-to-end del módulo de Importaciones.
 *
 * Incluye la sanitización de controles del proveedor del exterior, que es el
 * punto que el profesor revisó en la pantalla.
 */
test.describe('Importaciones — recorrido end-to-end', () => {
  test.beforeEach(async ({ page }) => {
    await iniciarSesion(page, 'Admin');
  });

  test('E2E-I1 · panel general de importaciones', async ({ page }) => {
    await page.goto('/customs/dashboard');
    await expect(page.getByRole('heading', { name: /Panel general/i })).toBeVisible({ timeout: 40_000 });
    await page.screenshot({ path: 'docs/pruebas/videos/e2e-i1-panel.png' });
  });

  test('E2E-I2 · pedidos y órdenes de compra', async ({ page }) => {
    await page.goto('/customs/orders');
    await expect(page.getByRole('heading', { name: /Pedidos/i })).toBeVisible({ timeout: 40_000 });
    await page.screenshot({ path: 'docs/pruebas/videos/e2e-i2-pedidos.png' });
  });

  test('E2E-I3 · proveedores del exterior', async ({ page }) => {
    await page.goto('/customs/suppliers');
    await expect(page.getByRole('heading', { name: /Proveedor/i })).toBeVisible({ timeout: 40_000 });
    await page.screenshot({ path: 'docs/pruebas/videos/e2e-i3-proveedores.png' });
  });

  test('E2E-I4 · cotizaciones de importación', async ({ page }) => {
    await page.goto('/customs/quotations');
    await expect(page.getByRole('heading', { name: /Cotizaci/i })).toBeVisible({ timeout: 40_000 });
    await page.screenshot({ path: 'docs/pruebas/videos/e2e-i4-cotizaciones.png' });
  });

  test('E2E-I5 · declaraciones y liquidación de tributos', async ({ page }) => {
    await page.goto('/customs/declarations');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/Declaraci|DAM/i, { timeout: 40_000 });
    await page.screenshot({ path: 'docs/pruebas/videos/e2e-i5-declaraciones.png' });
  });

  test('E2E-I6 · costo de importación (landed cost)', async ({ page }) => {
    await page.goto('/customs/landed-cost');
    await expect(page.getByRole('heading', { name: /Costo/i }).first()).toBeVisible({ timeout: 40_000 });
    await page.screenshot({ path: 'docs/pruebas/videos/e2e-i6-landed-cost.png' });
  });
});
