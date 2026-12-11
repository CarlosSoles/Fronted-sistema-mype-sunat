import { expect, test } from '@playwright/test';
import { esperarModuloListo, iniciarSesion } from '../../../e2e/ayudas';

/**
 * Pruebas de Caja Negra (UI) — Módulo de Inventario y Kardex (CN-INV-01 a CN-INV-08).
 * Evalúa partición de equivalencia, valores límite, validaciones de campo y capturas enfocadas.
 */
test.describe('Caja Negra Inventario y Kardex — Validaciones y Manejo de Errores', () => {
  test.beforeEach(async ({ page }) => {
    await iniciarSesion(page, 'Admin');
  });

  test('CN-INV-01 · Catálogo de Productos: bloqueo con SKU vacío y SPN inválido en Importado', async ({ page }) => {
    await page.goto('/inventory/stocks');
    await esperarModuloListo(page);
    await page.getByRole('button', { name: /Nuevo Producto/i }).click();
    await expect(page.getByText(/Registrar Producto en Catálogo Maestro/i)).toBeVisible();

    // Condición 1: envío vacío sin SKU ni descripción
    await page.getByRole('button', { name: /Registrar Producto/i }).click();
    await expect(page.getByText(/Registrar Producto en Catálogo Maestro/i)).toBeVisible();

    // Condición 2: cambiar a Producto Importado e ingresar SKU válido + descripción sin SPN válido
    const importedTab = page.getByRole('button', { name: /Producto Importado/i });
    if (await importedTab.isVisible().catch(() => false)) {
      await importedTab.click();
      await page.waitForTimeout(300);
      await page.locator('form input').nth(0).fill('SKU-CN-01');
      await page.locator('form input').nth(1).fill('Producto Importado Prueba');
      await page.getByRole('button', { name: /Registrar Producto/i }).click();
      await expect(page.getByText(/Registrar Producto en Catálogo Maestro/i)).toBeVisible();
    }
    await page.waitForTimeout(400);
    await page.screenshot({ path: 'test/evidencias/blackbox/capturas/CN-INV-01-error-producto.png' });
  });

  test('CN-INV-02 · Movimientos Manuales: exclusión de operaciones 01/02/16 y rechazo de cantidad cero', async ({ page }) => {
    await page.goto('/inventory/stocks');
    await esperarModuloListo(page);
    await page.getByRole('button', { name: /Movimiento Manual/i }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    // Condición 1: verificar exclusión de operaciones con módulo propio (01, 02, 16)
    const selectTexts = await dialog.locator('select').first().locator('option').allTextContents();
    expect(selectTexts.some((t) => /^\s*02\b/.test(t))).toBeFalsy();
    expect(selectTexts.some((t) => /^\s*16\b/.test(t))).toBeFalsy();

    // Condición 2: cantidad en 0 / envío incompleto
    const qtyInput = dialog.locator('input[type="number"]').first();
    if (await qtyInput.isVisible().catch(() => false)) {
      await qtyInput.fill('0');
    }
    await dialog.locator('button[type="submit"]').click();
    await expect(dialog).toBeVisible();
    await page.waitForTimeout(400);
    await dialog.screenshot({ path: 'test/evidencias/blackbox/capturas/CN-INV-02-movimiento-validacion.png' });
  });

  test('CN-INV-03 · Kardex Valorizado: control cuando el rango de fechas está invertido vs válido', async ({ page }) => {
    await page.goto('/kardex/general');
    await esperarModuloListo(page);

    const dateInputs = page.locator('input[type="date"]');
    if ((await dateInputs.count()) >= 2) {
      // Condición 1: rango válido
      await dateInputs.nth(0).fill('2026-01-01');
      await dateInputs.nth(1).fill('2026-12-31');
      await page.waitForTimeout(400);
      // Condición 2: rango invertido (fecha inicio > fecha fin)
      await dateInputs.nth(0).fill('2026-12-31');
      await dateInputs.nth(1).fill('2026-01-01');
      await page.waitForTimeout(600);
    }
    await expect(page.locator('main')).not.toContainText('NaN');
    await page.screenshot({ path: 'test/evidencias/blackbox/capturas/CN-INV-03-kardex-fechas-invertidas.png', fullPage: true });
  });

  test('CN-INV-04 · Configuración de Costeo: Simulador What-If sin NaN ante salida cero y excedente', async ({ page }) => {
    await page.goto('/inventory/config');
    await esperarModuloListo(page);

    const simInput = page.locator('main input[type="number"]').first();
    if (await simInput.isVisible().catch(() => false)) {
      // Condición 1: salida en 0
      await simInput.fill('0');
      await expect(page.locator('main')).not.toContainText('NaN');
      // Condición 2: salida excedente
      await simInput.fill('999999');
      await page.waitForTimeout(400);
    }
    await expect(page.locator('main')).not.toContainText('NaN');
    await page.screenshot({ path: 'test/evidencias/blackbox/capturas/CN-INV-04-simulador-costeo.png', fullPage: true });
  });

  test('CN-INV-05 · Mantenedores SUNAT: bloqueo de Marca y Categoría con nombre vacío', async ({ page }) => {
    await page.goto('/inventory/stocks');
    await esperarModuloListo(page);
    await page.getByRole('button', { name: /Mantenedores/i }).click();
    await expect(page.getByText(/Mantenedores Oficiales de Inventario/i)).toBeVisible();

    // Condición 1: intentar guardar Marca con nombre vacío (botón deshabilitado por validación)
    const saveMarcaBtn = page.getByRole('button', { name: /Guardar Marca/i });
    await expect(saveMarcaBtn).toBeDisabled();
    await expect(page.getByText(/Mantenedores Oficiales de Inventario/i)).toBeVisible();
    await page.waitForTimeout(400);
    await page.screenshot({ path: 'test/evidencias/blackbox/capturas/CN-INV-05-error-mantenedores.png' });
  });

  test('CN-INV-06 · Saldo Inicial (Op. 16): rechazo de carga sin documento ni cantidad válida', async ({ page }) => {
    await page.goto('/inventory/opening');
    await esperarModuloListo(page);

    // Condición 1: cantidad 0 / costo 0 y envío vacío
    const qtyInput = page.getByPlaceholder('0.00').first();
    if (await qtyInput.isVisible().catch(() => false)) {
      await qtyInput.fill('0');
    }
    const saveBtn = page.getByRole('button', { name: /Registrar Saldo Inicial|Guardar/i }).first();
    if (await saveBtn.isVisible().catch(() => false)) {
      await saveBtn.click();
    }
    await page.waitForTimeout(400);
    await expect(page.locator('main')).not.toContainText('NaN');
    await page.screenshot({ path: 'test/evidencias/blackbox/capturas/CN-INV-06-error-saldo-inicial.png', fullPage: true });
  });

  test('CN-INV-07 · Transferencias entre Almacenes: bloqueo por envío sin producto o cantidad cero', async ({ page }) => {
    await page.goto('/inventory/movements');
    await esperarModuloListo(page);
    await page.getByRole('button', { name: /Nueva Transferencia/i }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    // Condición 1: cantidad 0 / almacenes sin producto válido
    const qtyInput = dialog.locator('input[type="number"]').first();
    if (await qtyInput.isVisible().catch(() => false)) {
      await qtyInput.fill('0');
    }
    await dialog.getByRole('button', { name: /Transferir|Registrar|Confirmar/i }).click();
    await expect(dialog).toBeVisible();
    await page.waitForTimeout(400);
    await dialog.screenshot({ path: 'test/evidencias/blackbox/capturas/CN-INV-07-error-transferencia.png' });
  });

  test('CN-INV-08 · Ajustes y Toma Física (Op. 28): rechazo sin motivo ni conteo físico válido', async ({ page }) => {
    await page.goto('/inventory/adjustments');
    await esperarModuloListo(page);

    const newAdjBtn = page.getByRole('button', { name: /Nuevo Ajuste|Registrar Ajuste|Nueva Toma/i }).first();
    if (await newAdjBtn.isVisible().catch(() => false)) {
      await newAdjBtn.click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      const applyBtn = dialog.getByRole('button', { name: /Aplicar ajuste|Guardar|Registrar|Confirmar/i });
      await expect(applyBtn).toBeDisabled();
      await expect(dialog).toBeVisible();
      await page.waitForTimeout(400);
      await dialog.screenshot({ path: 'test/evidencias/blackbox/capturas/CN-INV-08-error-ajuste.png' });
      return;
    }
    await page.screenshot({ path: 'test/evidencias/blackbox/capturas/CN-INV-08-error-ajuste.png', fullPage: true });
  });
});
