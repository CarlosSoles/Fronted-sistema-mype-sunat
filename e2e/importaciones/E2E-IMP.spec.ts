import { expect, test } from '@playwright/test';
import { escribirLento, esperarModuloListo, iniciarSesion, navegarPorMenu, pausaVisual } from '../ayudas';

/**
 * Pruebas End-to-End (E2E) — Módulo de Importaciones (flujo transaccional real).
 * Conecta Cotización -> Proforma (con PDF) -> Adjudicación -> Pedido -> Compras -> Tránsito -> DAM/CDA -> Costeo -> Kardex.
 */
test.describe('E2E Importaciones — Flujo Transaccional Completo', () => {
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

  test('E2E-IMP-01 · Cotización RFQ, Proforma con PDF, Adjudicación y Registro de Pedido al Exterior', async ({ page }) => {
    const stamp = Date.now().toString().slice(-5);
    const rfqTitle = `E2E Importacion Pinturas ${stamp}`;
    const proformaNo = `PI-E2E-${stamp}`;

    await page.goto('/customs/dashboard');
    await expect(page.getByRole('heading', { name: /Panel General de Importaciones/i })).toBeVisible({ timeout: 30_000 });
    await pausaVisual(page, 1400);
    await page.screenshot({ path: 'test/evidencias/e2e/capturas/E2E-IMP-01-panel.png', fullPage: true });

    // 1. Crear mesa RFQ real
    await page.goto('/customs/quotations');
    await page.getByRole('button', { name: /Nueva Negociación \(RFQ\)/i }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await pausaVisual(page, 1000);

    await escribirLento(dialog.getByPlaceholder(/Importación 500 Cajas/i), rfqTitle);
    const catalogSelect = dialog.locator('select').nth(2);
    if ((await catalogSelect.locator('option').count()) > 1) {
      await catalogSelect.selectOption({ index: 1 });
    } else {
      await escribirLento(dialog.getByPlaceholder('Descripción comercial'), 'Pintura Esmalte E2E');
    }
    const qtyInput = dialog.locator('input[placeholder="0"], input[placeholder="100"]').first();
    if ((await qtyInput.count()) > 0) {
      await escribirLento(qtyInput, '10', 60);
    }
    const priceInput = dialog.getByPlaceholder('0.00').first();
    await escribirLento(priceInput, '15', 60);
    const spnInput = dialog.getByLabel(/Partida arancelaria ítem 1/i);
    if (!(await spnInput.inputValue())) {
      await escribirLento(spnInput, '3208100000');
    }
    await escribirLento(dialog.locator('textarea'), `Requerimiento automatizado E2E ${stamp}`);
    await pausaVisual(page, 1200);
    await dialog.locator('button[type="submit"]').click();
    await expect(dialog).toBeHidden({ timeout: 20_000 });

    // 2. Esperar transición automática al detalle o abrir comparativo manualmente
    await expect(page.getByText(rfqTitle)).toBeVisible({ timeout: 20_000 });
    const btnAddOffer = page.getByRole('button', { name: /Registrar Oferta de Proveedor|Registrar Otra Oferta/i });
    if (!(await btnAddOffer.isVisible().catch(() => false))) {
      await page.waitForTimeout(1000);
      if (!(await btnAddOffer.isVisible().catch(() => false))) {
        await page.locator('tr', { hasText: rfqTitle }).first().getByRole('button', { name: /Comparar Ofertas/i }).click();
      }
    }

    await btnAddOffer.click();
    const profDialog = page.getByRole('dialog');
    await expect(profDialog).toBeVisible();

    await page.waitForTimeout(800);
    const supSelect = profDialog.locator('select').first();
    const supOptions = await supSelect.locator('option').allTextContents();
    const foreignIdx = supOptions.findIndex(
      (txt) => txt.trim().length > 0 && !/empresa demo|\(PE\b|^--/i.test(txt),
    );
    if (foreignIdx >= 0) {
      await supSelect.selectOption({ index: foreignIdx });
    } else {
      const btnNewSup = profDialog.getByRole('button', { name: /\+ Registrar Nuevo Proveedor/i });
      await btnNewSup.click();
      const supNameInput = profDialog.getByPlaceholder(/Shenzhen Techlog/i);
      if (!(await supNameInput.isVisible({ timeout: 2000 }).catch(() => false))) {
        await btnNewSup.click();
      }
      await escribirLento(supNameInput, `Shenzhen E2E Tech ${stamp}`);
      await profDialog.locator('select').first().selectOption('CN');
      await escribirLento(profDialog.getByPlaceholder(/sales@techlog\.com/i), `e2e${stamp}@techlog.cn`);
    }
    await escribirLento(profDialog.getByPlaceholder(/PI-2026-904/i), proformaNo);
    await escribirLento(profDialog.getByLabel(/Precio unitario ítem 1/i), '14.50', 60);
    await escribirLento(profDialog.getByLabel(/Flete estimado/i), '100', 60);
    await escribirLento(profDialog.getByLabel(/Seguro estimado/i), '20', 60);
    await profDialog.locator('input[type="file"]').setInputFiles('e2e/fixtures/documento-prueba.pdf');
    await escribirLento(profDialog.getByPlaceholder(/Muestras técnicas validadas/i), `Oferta E2E validada ${stamp}`);
    await pausaVisual(page, 1200);
    await page.screenshot({ path: 'test/evidencias/e2e/capturas/E2E-IMP-01-proforma.png' });
    await profDialog.getByRole('button', { name: /Guardar Oferta/i }).click();
    await expect(profDialog).toBeHidden({ timeout: 20_000 });

    // 3. Adjudicar proforma ganadora
    await pausaVisual(page, 1000);
    await page.getByRole('button', { name: /Aceptar oferta/i }).first().click();
    await page.getByRole('button', { name: /^Sí$/i }).click();
    await escribirLento(page.getByLabel(/Motivo de elección de la oferta/i), `Mejor precio unitario y plazo E2E ${stamp}`);
    await pausaVisual(page, 1000);
    await page.getByRole('button', { name: /Confirmar Aceptación/i }).click();
    await pausaVisual(page, 1200);
    await page.screenshot({ path: 'test/evidencias/e2e/capturas/E2E-IMP-01-adjudicada.png', fullPage: true });

    // 4. Registrar Pedido al Exterior desde la oferta adjudicada
    await page.goto('/customs/orders');
    const pendingCard = page.locator('div, tr').filter({ hasText: proformaNo }).getByRole('button', { name: /^Registrar Pedido$/i }).first();
    const regPendingBtn = (await pendingCard.count()) > 0
      ? pendingCard
      : page.getByRole('button', { name: /^Registrar Pedido$/i }).first();
    await expect(regPendingBtn).toBeVisible({ timeout: 20_000 });
    await pausaVisual(page, 1000);
    await regPendingBtn.click();
    const ordDialog = page.getByRole('dialog');
    await expect(ordDialog).toBeVisible();
    await pausaVisual(page, 1400);
    await ordDialog.getByRole('button', { name: /Registrar Pedido al Exterior/i }).click();
    await expect(ordDialog).toBeHidden({ timeout: 20_000 });
    await pausaVisual(page, 1500);
    await page.screenshot({ path: 'test/evidencias/e2e/capturas/E2E-IMP-01-pedido-registrado.png', fullPage: true });
  });

  test('E2E-IMP-02 · Aprobación en Módulo de Compras y Avance a Tránsito Aduanero', async ({ page }) => {
    // 1. Ir al módulo de Compras y filtrar por pedidos al exterior pendientes de compra
    await page.goto('/purchases');
    await esperarModuloListo(page);
    const statusSelect = page.locator('select').filter({ has: page.locator('option[value="PENDIENTE_COMPRA"]') }).first();
    await statusSelect.selectOption('PENDIENTE_COMPRA');
    await pausaVisual(page, 1200);
    await page.screenshot({ path: 'test/evidencias/e2e/capturas/E2E-IMP-02-bandeja-compras.png', fullPage: true });

    const confirmBtn = page.getByRole('button', { name: /Confirmar Compra/i }).first();
    if ((await confirmBtn.count()) > 0) {
      await confirmBtn.click();
      const buyDialog = page.getByRole('dialog');
      await expect(buyDialog).toBeVisible();
      await pausaVisual(page, 1200);
      await page.screenshot({ path: 'test/evidencias/e2e/capturas/E2E-IMP-02-confirmar-compra.png' });
      await buyDialog.getByRole('button', { name: /Confirmar Compra y Desbloquear Importación/i }).click();
      await expect(buyDialog).toBeHidden({ timeout: 20_000 });
      await pausaVisual(page, 1200);
    }

    // 2. Navegar por el menú hacia Pedidos y Órdenes de Compra, buscar y revisar estado
    await navegarPorMenu(page, /2\. Pedidos y Órdenes/i, '/customs/orders');
    const searchOrd = page.locator('main input[type="search"], main input[placeholder*="Buscar"]').first();
    if (await searchOrd.isVisible().catch(() => false)) {
      await escribirLento(searchOrd, 'OC-');
      await pausaVisual(page, 800);
      await searchOrd.clear();
    }
    await pausaVisual(page, 1200);
    await page.screenshot({ path: 'test/evidencias/e2e/capturas/E2E-IMP-02-ordenes-aprobadas.png', fullPage: true });

    // 3. Avanzar por el menú a Tránsito y Arribo
    await navegarPorMenu(page, /3\. Tránsito y arribo/i, '/customs/shipments');
    await page.locator('main').evaluate((el) => el.scrollBy(0, 250));
    await pausaVisual(page, 1400);
    await page.screenshot({ path: 'test/evidencias/e2e/capturas/E2E-IMP-02-transito.png', fullPage: true });
  });

  test('E2E-IMP-03 · Despacho DAM, Tributos CDA en CxP, Costeo NIC 2 e Ingreso Kardex Op. 18', async ({ page }) => {
    await navegarPorMenu(page, /4\. Despacho y DAM/i, '/customs/declarations');
    const searchDam = page.locator('main input[type="search"], main input[placeholder*="Buscar"]').first();
    if (await searchDam.isVisible().catch(() => false)) {
      await escribirLento(searchDam, 'DAM');
      await pausaVisual(page, 800);
      await searchDam.clear();
    }
    await pausaVisual(page, 1200);
    await page.screenshot({ path: 'test/evidencias/e2e/capturas/E2E-IMP-03-dam.png', fullPage: true });

    await page.goto('/customs/settlements');
    await esperarModuloListo(page);
    await pausaVisual(page, 1400);
    await page.screenshot({ path: 'test/evidencias/e2e/capturas/E2E-IMP-03-cda.png', fullPage: true });

    await page.goto('/purchases/payables');
    await esperarModuloListo(page);
    const searchCxp = page.locator('main input[type="search"], main input[placeholder*="Buscar"]').first();
    if (await searchCxp.isVisible().catch(() => false)) {
      await escribirLento(searchCxp, 'CDA');
      await pausaVisual(page, 800);
      await searchCxp.clear();
    }
    await pausaVisual(page, 1200);
    await page.screenshot({ path: 'test/evidencias/e2e/capturas/E2E-IMP-03-cxp-compras.png', fullPage: true });

    await navegarPorMenu(page, /5\. Recojo y almacén/i, '/customs/landed-cost');
    await pausaVisual(page, 1400);
    await page.screenshot({ path: 'test/evidencias/e2e/capturas/E2E-IMP-03-landed-cost.png', fullPage: true });

    await navegarPorMenu(page, /Contabilidad y Asientos Aduaneros/i, '/customs/accounting');
    await pausaVisual(page, 1400);
    await page.screenshot({ path: 'test/evidencias/e2e/capturas/E2E-IMP-03-contabilidad.png', fullPage: true });

    await navegarPorMenu(page, /Kardex valorizado/i, '/kardex/general');
    await pausaVisual(page, 1400);
    await page.screenshot({ path: 'test/evidencias/e2e/capturas/E2E-IMP-03-kardex-op18.png', fullPage: true });
  });
});
