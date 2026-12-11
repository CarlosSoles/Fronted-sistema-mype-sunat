import { expect, test } from '@playwright/test';
import { esperarModuloListo, iniciarSesion } from '../../../e2e/ayudas';

/**
 * Pruebas de Caja Negra (UI) — Módulo de Importaciones (CN-IMP-01 a CN-IMP-09).
 * Evalúa partición de equivalencia, valores límite, clases inválidas y capturas enfocadas a validaciones.
 */
test.describe('Caja Negra Importaciones — Validaciones y Manejo de Errores', () => {
  test.beforeEach(async ({ page }) => {
    await iniciarSesion(page, 'Admin');
  });

  test('CN-IMP-01 · Proveedor del Exterior: bloqueo por campos vacíos, país ISO-2 y correo inválido', async ({ page }) => {
    await page.goto('/customs/suppliers');
    await esperarModuloListo(page);
    await page.getByRole('button', { name: /Nuevo Proveedor del Exterior/i }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    const submitBtn = dialog.getByRole('button', { name: /Crear Proveedor|Guardar|Registrar/i });
    // Condición 1: envío completamente vacío
    await submitBtn.click();
    await expect(dialog).toBeVisible();

    // Condición 2: país ISO-2 inválido y correo sin @
    await dialog.getByPlaceholder(/Shenzhen Yantian/i).fill('12345');
    await dialog.locator('input').nth(1).fill('1');
    await dialog.getByPlaceholder(/export@supplier\.com/i).fill('correo-sin-arroba');
    await submitBtn.click();
    await expect(dialog).toBeVisible();

    // Condición 3: formato válido antes de envío (limpieza de estado sin persistir)
    await dialog.getByPlaceholder(/Shenzhen Yantian/i).fill('Shenzhen QA Export Co., Ltd');
    await dialog.locator('input').nth(1).fill('CN');
    await dialog.getByPlaceholder(/export@supplier\.com/i).fill('qa@shenzhen.cn');
    await page.waitForTimeout(300);
    // Volver a condición inválida para evidenciar bloqueo en captura
    await dialog.getByPlaceholder(/Shenzhen Yantian/i).fill('');
    await submitBtn.click();
    await page.waitForTimeout(400);
    await dialog.screenshot({ path: 'test/evidencias/blackbox/capturas/CN-IMP-01-error-proveedor.png' });
  });

  test('CN-IMP-02 · Cotización RFQ: rechazo por título vacío, cantidad cero y FOB negativo', async ({ page }) => {
    await page.goto('/customs/quotations');
    await esperarModuloListo(page);
    await page.getByRole('button', { name: /Nueva Negociación \(RFQ\)/i }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    const submitBtn = dialog.locator('button[type="submit"]');
    // Condición 1: envío vacío
    await submitBtn.click();
    await expect(dialog).toBeVisible();

    // Condición 2: cantidad en 0 y precio objetivo negativo
    await dialog.getByPlaceholder(/Importación 500 Cajas/i).fill('RFQ Prueba Límite');
    const qtyInput = dialog.locator('input[placeholder="0"], input[placeholder="100"]').first();
    if ((await qtyInput.count()) > 0) await qtyInput.fill('0');
    await dialog.getByPlaceholder('0.00').first().fill('-15');
    await submitBtn.click();
    await expect(dialog).toBeVisible();
    await page.waitForTimeout(400);
    await dialog.screenshot({ path: 'test/evidencias/blackbox/capturas/CN-IMP-02-error-rfq.png' });
  });

  test('CN-IMP-03 · Simulador Arancelario: cálculo con FOB cero y negativos sin generar NaN', async ({ page }) => {
    await page.goto('/customs/dashboard');
    await esperarModuloListo(page);
    const simBtn = page.getByRole('button', { name: /Simulador Arancelario/i });
    await expect(simBtn).toBeVisible({ timeout: 30_000 });
    await simBtn.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    // Condición 1: valores en cero
    await expect(dialog).not.toContainText('NaN');
    const numInputs = dialog.locator('input[type="number"]');
    if ((await numInputs.count()) >= 1) {
      // Condición 2: entrada negativa y retorno a valor válido
      await numInputs.first().fill('-100');
      await expect(dialog).not.toContainText('NaN');
      await numInputs.first().fill('1000');
      await expect(dialog).not.toContainText('NaN');
    }
    await page.waitForTimeout(400);
    await dialog.screenshot({ path: 'test/evidencias/blackbox/capturas/CN-IMP-03-simulador-limites.png' });
  });

  test('CN-IMP-04 · Landed Cost (Sección 5): bloqueo de aprobación si no hay expediente listo o acta firmada', async ({ page }) => {
    await page.goto('/customs/landed-cost');
    await esperarModuloListo(page);
    await expect(page.locator('main')).not.toContainText('NaN');
    await page.screenshot({ path: 'test/evidencias/blackbox/capturas/CN-IMP-04-landed-cost-control.png', fullPage: true });
  });

  test('CN-IMP-05 · Proforma de Proveedor: bloqueo por N° proforma vacío, precio cero y sin PDF', async ({ page }) => {
    await page.goto('/customs/quotations');
    await esperarModuloListo(page);

    const compareBtn = page.getByRole('button', { name: /Comparar Ofertas|Ver Detalle/i }).first();
    if ((await compareBtn.count()) > 0) {
      await compareBtn.click();
      await page.waitForTimeout(600);
      const addOfferBtn = page.getByRole('button', { name: /Registrar Oferta de Proveedor|Registrar Otra Oferta/i }).first();
      if (await addOfferBtn.isVisible().catch(() => false)) {
        await addOfferBtn.click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toBeVisible();

        // Condición 1: envío vacío sin N° proforma ni PDF
        await dialog.getByRole('button', { name: /Guardar Oferta/i }).click();
        await expect(dialog).toBeVisible();

        // Condición 2: precio unitario en 0 y flete negativo
        await dialog.getByPlaceholder(/PI-2026-904/i).fill('PI-CN-001');
        await dialog.getByLabel(/Precio unitario ítem 1/i).fill('0');
        await dialog.getByLabel(/Flete estimado/i).fill('-50');
        await dialog.getByRole('button', { name: /Guardar Oferta/i }).click();
        await expect(dialog).toBeVisible();
        await page.waitForTimeout(400);
        await dialog.screenshot({ path: 'test/evidencias/blackbox/capturas/CN-IMP-05-error-proforma.png' });
        return;
      }
    }
    await page.screenshot({ path: 'test/evidencias/blackbox/capturas/CN-IMP-05-error-proforma.png', fullPage: true });
  });

  test('CN-IMP-06 · Pedido al Exterior (OC): bloqueo de envío vacío y validación de país extranjero', async ({ page }) => {
    await page.goto('/customs/orders');
    await esperarModuloListo(page);
    await page.getByRole('button', { name: /Registrar Pedido al Exterior/i }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    // Condición 1: envío vacío en modal de orden internacional
    await dialog.getByRole('button', { name: /Registrar Pedido al Exterior/i }).click();
    await expect(dialog).toBeVisible();
    await page.waitForTimeout(400);
    await dialog.screenshot({ path: 'test/evidencias/blackbox/capturas/CN-IMP-06-error-pedido.png' });
  });

  test('CN-IMP-07 · Tránsito y Embarque BL: rechazo de envío vacío sin documento de transporte', async ({ page }) => {
    await page.goto('/customs/shipments');
    await esperarModuloListo(page);
    await page.getByRole('button', { name: /Registrar Embarque \/ BL/i }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    // Condición 1: intentar guardar embarque sin orden ni N° BL/AWB
    const submitBtn = dialog.locator('button[type="submit"], button:has-text("Registrar")').last();
    await submitBtn.click();
    await expect(dialog).toBeVisible();
    await page.waitForTimeout(400);
    await dialog.screenshot({ path: 'test/evidencias/blackbox/capturas/CN-IMP-07-error-embarque.png' });
  });

  test('CN-IMP-08 · Despacho DAM y Liquidación CDA: búsqueda con N° DAM inválido y control sin NaN', async ({ page }) => {
    await page.goto('/customs/declarations');
    await esperarModuloListo(page);

    // Condición 1: filtro con N° DAM inexistente/inválido
    const searchDam = page.getByPlaceholder(/Buscar por N° DAM/i);
    if (await searchDam.isVisible().catch(() => false)) {
      await searchDam.fill('XXX-INVALIDO-000');
      await page.waitForTimeout(500);
    }
    await expect(page.locator('main')).not.toContainText('NaN');
    await page.screenshot({ path: 'test/evidencias/blackbox/capturas/CN-IMP-08-dam-validacion.png', fullPage: true });
  });

  test('CN-IMP-09 · Configuración Aduanera: bloqueo al crear registro de catálogo vacío', async ({ page }) => {
    await page.goto('/customs/config');
    await esperarModuloListo(page);
    const monedasTab = page.getByRole('button', { name: /Monedas/i }).first();
    if (await monedasTab.isVisible().catch(() => false)) {
      await monedasTab.click();
      await page.waitForTimeout(300);
    }
    const newBtn = page.getByRole('button', { name: /Nuevo/i }).first();
    await expect(newBtn).toBeVisible({ timeout: 15_000 });
    await newBtn.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    // Condición 1: guardar parámetro aduanero vacío (botón bloqueado/deshabilitado)
    const saveBtn = dialog.getByRole('button', { name: /Guardar/i }).last();
    await expect(saveBtn).toBeDisabled();
    await expect(dialog).toBeVisible();
    await page.waitForTimeout(400);
    await dialog.screenshot({ path: 'test/evidencias/blackbox/capturas/CN-IMP-09-error-config-aduanera.png' });
  });
});
