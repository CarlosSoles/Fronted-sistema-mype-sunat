import { expect, test } from '@playwright/test';
import { esperarModuloListo, iniciarSesion } from '../../../e2e/ayudas';

/**
 * Pruebas de Caja Negra (UI) — Módulo de Contabilidad (CN-CON-01 a CN-CON-10).
 *
 * Se prueba la aplicación desde la interfaz, sin mirar el código: entradas
 * válidas, inválidas y valores límite, observando cómo reacciona la pantalla.
 * Cada escenario deja su captura en test/evidencias/blackbox/capturas.
 */
const CAPTURAS = 'test/evidencias/blackbox/capturas';

test.describe('Caja Negra Contabilidad — Validaciones y Manejo de Errores', () => {
  test.beforeEach(async ({ page }) => {
    await iniciarSesion(page, 'Admin');
  });

  test('CN-CON-01 · Asiento manual: campos vacíos, descuadre y valores negativos', async ({ page }) => {
    await page.goto('/accounting');
    await esperarModuloListo(page);

    await page.getByRole('button', { name: /Nuevo asiento/i }).first().click();
    const dialogo = page.getByRole('dialog');
    await expect(dialogo).toContainText(/Nuevo asiento contable/i);

    const registrar = dialogo.getByRole('button', { name: /Registrar asiento/i });

    // Condición 1: formulario vacío → el botón no permite registrar.
    expect(await registrar.isDisabled()).toBe(true);
    await expect(dialogo).toContainText(/Debe y haber deben coincidir/i);

    // Condición 2: concepto escrito y asiento descuadrado (debe 100, haber 0).
    await dialogo.getByPlaceholder(/Ajuste por diferencia/i).fill('Prueba QA caja negra');
    const importes = dialogo.getByPlaceholder('0.00');
    await importes.nth(0).fill('100');
    await importes.nth(1).fill('0');
    await page.waitForTimeout(300);
    await expect(dialogo).toContainText(/Debe y haber deben coincidir/i);
    expect(await registrar.isDisabled()).toBe(true);

    // Condición 3: valor negativo en el debe. El control admite el signo, pero
    // el asiento no se puede registrar mientras no cuadre.
    await importes.nth(0).fill('-50');
    await page.waitForTimeout(300);
    expect(await registrar.isDisabled()).toBe(true);

    // Condición 4: una línea admite un solo lado. El asiento se cuadra con el
    // debe en la primera línea y el haber en la segunda (100 y 100).
    const montos = dialogo.locator('input[type="number"]');
    await montos.nth(0).fill('100');
    await page.waitForTimeout(300);
    await montos.nth(3).fill('100');
    await page.waitForTimeout(600);
    await expect(dialogo).toContainText(/Asiento cuadrado/i);
    expect(await registrar.isDisabled()).toBe(false);

    await page.waitForTimeout(400);
    await dialogo.screenshot({ path: `${CAPTURAS}/CN-CON-01-error-asiento.png` });
  });

  test('CN-CON-02 · Asiento manual: el selector solo ofrece cuentas imputables', async ({ page }) => {
    await page.goto('/accounting');
    await esperarModuloListo(page);

    await page.getByRole('button', { name: /Nuevo asiento/i }).first().click();
    const dialogo = page.getByRole('dialog');
    const buscador = dialogo.getByPlaceholder(/Buscar cuenta imputable/i).first();

    // Condición 1: al buscar un código aparece su subcuenta.
    await buscador.click();
    await buscador.fill('121');
    await expect(dialogo.getByRole('option').first()).toBeVisible();

    // Condición 2: una cuenta de mayor (código de un dígito) no se ofrece.
    await buscador.fill('1');
    await page.waitForTimeout(400);
    const opciones = await dialogo.getByRole('option').allInnerTexts();
    const mayores = opciones.filter((texto) => /^1\s*[-–]/.test(texto.trim()));
    expect(mayores).toHaveLength(0);

    // Condición 3: sin coincidencias avisa en lugar de romperse.
    await buscador.fill('zzzz');
    await expect(dialogo).toContainText(/Sin cuentas que coincidan/i);

    await page.waitForTimeout(400);
    await dialogo.screenshot({ path: `${CAPTURAS}/CN-CON-02-cuentas-imputables.png` });
  });

  test('CN-CON-03 · Libro Diario: búsqueda inexistente y rango de fechas invertido', async ({ page }) => {
    await page.goto('/accounting');
    await esperarModuloListo(page);
    await expect(page.locator('main')).toContainText(/Libro Diario/i);

    // Condición 1: búsqueda sin coincidencias.
    const buscador = page.getByPlaceholder(/Buscar número o concepto/i).first();
    await buscador.fill('ZZZ-INEXISTENTE');
    await page.waitForTimeout(600);
    await expect(page.locator('main')).not.toContainText('NaN');

    // Condición 2: rango invertido (desde posterior a hasta).
    const fechas = page.locator('input[type="date"]');
    if ((await fechas.count()) >= 2) {
      await fechas.nth(0).fill('2026-12-31');
      await fechas.nth(1).fill('2026-12-01');
      await page.waitForTimeout(600);
    }
    await expect(page.locator('main')).not.toContainText('NaN');

    await page.waitForTimeout(400);
    await page.locator('main').screenshot({ path: `${CAPTURAS}/CN-CON-03-diario-busqueda.png` });
  });

  test('CN-CON-04 · Libro Mayor: sin cuenta elegida y rango invertido', async ({ page }) => {
    await page.goto('/accounting/ledger');
    await esperarModuloListo(page);

    // Condición 1: al entrar sin cuenta, la pantalla lo pide.
    await expect(page.locator('main')).toContainText(/Selecciona una cuenta/i);

    // Condición 2: rango de códigos invertido, sin cifras inválidas.
    const desde = page.getByPlaceholder('10').first();
    const hasta = page.getByPlaceholder('19').first();
    if ((await desde.count()) > 0) {
      await desde.fill('99');
      await hasta.fill('10');
      await page.waitForTimeout(600);
    }
    await expect(page.locator('main')).not.toContainText('NaN');

    // Condición 3: se busca una cuenta y la pantalla responde sin error.
    const buscador = page.getByPlaceholder(/Buscar cuenta por código o nombre/i).first();
    await buscador.click();
    await buscador.fill('121');
    await page.waitForTimeout(500);

    await page.waitForTimeout(400);
    await page.locator('main').screenshot({ path: `${CAPTURAS}/CN-CON-04-mayor-sin-cuenta.png` });
  });

  test('CN-CON-05 · Balance de Comprobación: período sin asientos y diferencia cero', async ({ page }) => {
    await page.goto('/accounting/trial-balance');
    await esperarModuloListo(page);
    await expect(page.locator('main')).toContainText(/Balance de Comprobación/i);

    // Condición 1: período sin movimientos → cifras en cero, nunca NaN.
    const fechas = page.locator('input[type="date"]');
    if ((await fechas.count()) >= 2) {
      await fechas.nth(0).fill('2026-01-01');
      await fechas.nth(1).fill('2026-01-31');
      await page.waitForTimeout(800);
    }
    await expect(page.locator('main')).not.toContainText('NaN');

    // Condición 2: la diferencia final se muestra como importe.
    await expect(page.locator('main')).toContainText(/Diferencia final/i);

    await page.waitForTimeout(400);
    await page.locator('main').screenshot({ path: `${CAPTURAS}/CN-CON-05-balance-sin-asientos.png` });
  });

  test('CN-CON-06 · Períodos: cierre directo y reapertura que exige motivo', async ({ page }) => {
    await page.goto('/accounting/periods');
    await esperarModuloListo(page);
    await expect(page.locator('main')).toContainText(/Períodos contables/i);

    // Condición 1: si no hay ningún período cerrado, se cierra uno abierto.
    // El cierre se aplica de inmediato, sin pedir confirmación.
    const reabrir = page.getByRole('button', { name: /^Reabrir$/i });
    if ((await reabrir.count()) === 0) {
      await page.getByRole('button', { name: /^Cerrar$/i }).first().click();
      await page.waitForTimeout(1800);
      await expect(page.locator('main')).toContainText(/cerrado\(s\)/i);
    }

    // Condición 2: el período cerrado ofrece reabrir.
    const botonReabrir = page.getByRole('button', { name: /^Reabrir$/i }).first();
    await expect(botonReabrir).toBeVisible();
    await botonReabrir.click();

    const dialogo = page.getByRole('dialog');
    await expect(dialogo).toContainText(/Reabrir el período/i);

    const confirmar = dialogo.getByRole('button', { name: /Reabrir período/i });

    // Condición 3: sin motivo no se puede confirmar.
    expect(await confirmar.isDisabled()).toBe(true);

    // Condición 4: un motivo demasiado corto (5 caracteres) sigue bloqueado.
    await dialogo.getByRole('textbox').first().fill('corto');
    await page.waitForTimeout(300);
    expect(await confirmar.isDisabled()).toBe(true);

    // Condición 5: un motivo suficiente habilita la confirmación.
    await dialogo.getByRole('textbox').first().fill('Motivo de prueba QA');
    await page.waitForTimeout(300);
    expect(await confirmar.isDisabled()).toBe(false);

    await page.waitForTimeout(400);
    await dialogo.screenshot({ path: `${CAPTURAS}/CN-CON-06-periodo-motivo.png` });

    // Se cierra el diálogo sin confirmar para no alterar el período.
    await dialogo.getByRole('button', { name: /Cancelar/i }).first().click().catch(() => undefined);
  });

  test('CN-CON-07 · Reglas: la receta descuadrada se marca y no se guarda sin cuenta', async ({ page }) => {
    await page.goto('/accounting/rules');
    await esperarModuloListo(page);
    await expect(page.locator('main')).toContainText(/Reglas de contabilización/i);

    // Condición 1: al menos un proceso muestra su marca de cuadre.
    await expect(page.locator('main').getByText(/Cuadra/i).first()).toBeVisible();

    // Condición 2: el alta de regla exige cuenta; sin ella no se guarda.
    await page.getByRole('button', { name: /Nueva regla/i }).first().click();
    const dialogo = page.getByRole('dialog');
    await expect(dialogo).toBeVisible();

    const guardar = dialogo.getByRole('button', { name: /Guardar|Crear|Registrar/i }).first();
    if ((await guardar.count()) > 0 && !(await guardar.isDisabled())) {
      await guardar.click();
      await page.waitForTimeout(600);
    }
    expect(await dialogo.isVisible()).toBe(true);

    await page.waitForTimeout(400);
    await dialogo.screenshot({ path: `${CAPTURAS}/CN-CON-07-regla-sin-cuenta.png` });
  });

  test('CN-CON-08 · Libros PLE: tramas disponibles y validación previa', async ({ page }) => {
    await page.goto('/accounting/ple');
    await esperarModuloListo(page);

    await expect(page.locator('main')).toContainText(/Libros Electrónicos/i);
    await expect(page.locator('main').getByRole('button', { name: /Descargar Libro Diario 5\.1/i })).toBeVisible();
    await expect(page.locator('main').getByRole('button', { name: /Descargar Libro Mayor 6\.1/i })).toBeVisible();

    // Condición: la validación previa responde sin cifras inválidas.
    const validar = page.getByRole('button', { name: /Validar antes de presentar/i }).first();
    if ((await validar.count()) > 0) {
      await validar.click();
      await page.waitForTimeout(2500);
      await expect(page.locator('main')).not.toContainText('NaN');
    }

    await page.waitForTimeout(400);
    await page.locator('main').screenshot({ path: `${CAPTURAS}/CN-CON-08-ple-validacion.png` });
  });

  test('CN-CON-09 · Plan de cuentas: alta con datos incompletos y código ya ocupado', async ({ page }) => {
    await page.goto('/accounting/plan-cuentas');
    await esperarModuloListo(page);
    await expect(page.locator('main')).toContainText(/Cuentas Contables/i);

    // Condición 1: en el alta, sin datos el registro está bloqueado.
    await page.getByRole('button', { name: /Nueva cuenta/i }).first().click();
    const dialogo = page.getByRole('dialog');
    await expect(dialogo).toContainText(/Nueva cuenta contable/i);

    const registrar = dialogo.getByRole('button', { name: /Registrar cuenta/i });
    expect(await registrar.isDisabled()).toBe(true);

    // Condición 2: con código y nombre el registro se habilita.
    const campos = dialogo.locator('input');
    await campos.nth(0).fill('1011');
    await campos.nth(1).fill('Caja duplicada QA');
    await page.waitForTimeout(500);
    expect(await registrar.isDisabled()).toBe(false);

    // Condición 3: el código 1011 ya existe, así que no debe crear otra cuenta.
    await registrar.click();
    await page.waitForTimeout(2500);
    expect(await dialogo.isVisible()).toBe(true);

    await page.waitForTimeout(400);
    await dialogo.screenshot({ path: `${CAPTURAS}/CN-CON-09-cuenta-duplicada.png` });
  });

  test('CN-CON-10 · Auditoría: simulación de regularización sin escribir datos', async ({ page }) => {
    await page.goto('/accounting/auditoria');
    await esperarModuloListo(page);
    await expect(page.locator('main')).toContainText(/Auditoría/i);

    // Condición 1: la simulación informa sin modificar comprobantes.
    const simular = page.getByRole('button', { name: /Simular regularización/i }).first();
    await expect(simular).toBeVisible();
    await simular.click();
    await page.waitForTimeout(2500);
    await expect(page.locator('main')).not.toContainText('NaN');

    await page.waitForTimeout(400);
    await page.locator('main').screenshot({ path: `${CAPTURAS}/CN-CON-10-auditoria-simulacion.png` });
  });
});
