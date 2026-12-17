import { expect, test } from '@playwright/test';
import { iniciarSesion } from './ayudas';

/**
 * Recorrido end-to-end del módulo de Contabilidad.
 *
 * Cada prueba deja video y capturas en docs/pruebas/videos: ese es el clip que
 * se presenta como evidencia.
 */
test.describe('Contabilidad — recorrido end-to-end', () => {
  test.beforeEach(async ({ page }) => {
    await iniciarSesion(page, 'Contador');
  });

  test('E2E-C1 · del libro diario al detalle del asiento', async ({ page }) => {
    await page.goto('/accounting');
    await expect(page.getByRole('heading', { name: 'Libro Diario' })).toBeVisible();

    const filas = page.locator('tbody tr');
    await expect(filas.first()).toBeVisible({ timeout: 30_000 });
    const total = await filas.count();
    expect(total).toBeGreaterThan(0);

    await page.screenshot({ path: 'docs/pruebas/videos/e2e-c1-diario.png' });

    await filas.first().click();
    await expect(page.getByText('Líneas del asiento')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('Asiento cuadrado')).toBeVisible();

    await page.screenshot({ path: 'docs/pruebas/videos/e2e-c1-detalle.png' });
  });

  test('E2E-C2 · consulta de los reportes del período', async ({ page }) => {
    await page.goto('/accounting/trial-balance');
    await expect(page.getByRole('heading', { name: 'Balance de Comprobación' })).toBeVisible();
    await expect(page.getByText('Balance inicial').first()).toBeVisible({ timeout: 30_000 });
    await page.screenshot({ path: 'docs/pruebas/videos/e2e-c2-balance.png' });

    await page.goto('/accounting/income-statement');
    await expect(page.getByRole('heading', { name: 'Estado de Resultados' })).toBeVisible();
    await expect(page.getByText('RESULTADO NETO DEL PERÍODO').first()).toBeVisible({ timeout: 30_000 });
    await page.screenshot({ path: 'docs/pruebas/videos/e2e-c2-resultados.png' });

    await page.goto('/accounting/balance-sheet');
    await expect(page.getByRole('heading', { name: 'Balance General' })).toBeVisible();
    await expect(page.getByText('TOTAL ACTIVO').first()).toBeVisible({ timeout: 30_000 });
    await page.screenshot({ path: 'docs/pruebas/videos/e2e-c2-balance-general.png' });
  });

  test('E2E-C3 · descarga del libro diario 5.1', async ({ page }) => {
    await page.goto('/accounting/ple');
    await expect(page.getByRole('heading', { name: /Libros Electrónicos/i })).toBeVisible();

    const descarga = page.waitForEvent('download', { timeout: 60_000 });
    await page.getByRole('button', { name: /Descargar Libro Diario 5.1/i }).click();
    const archivo = await descarga;

    expect(archivo.suggestedFilename()).toMatch(/^LE\d{11}\d{6}00050100\d{6}\.txt$/);
    await page.screenshot({ path: 'docs/pruebas/videos/e2e-c3-ple.png' });
  });

  test('E2E-C4 · el formulario de asiento solo ofrece cuentas imputables', async ({ page }) => {
    await page.goto('/accounting');
    await page.getByRole('button', { name: /Nuevo asiento/i }).click();
    await expect(page.getByText('Nuevo asiento contable')).toBeVisible();

    const buscador = page.getByPlaceholder(/Buscar cuenta imputable/i).first();
    await buscador.click();
    await buscador.fill('12');

    // La cuenta de mayor 12 no debe aparecer como opción.
    await expect(page.getByRole('option', { name: /^12\s/ })).toHaveCount(0);
    await page.screenshot({ path: 'docs/pruebas/videos/e2e-c4-cuentas.png' });
  });
});
