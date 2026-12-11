import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Utilidades compartidas por las pruebas end-to-end.
 *
 * El inicio de sesión usa el acceso rápido de la pantalla de login: rellena las
 * credenciales del rol y luego se pulsa «Iniciar Sesión». La primera llamada
 * puede tardar porque el servicio de la API se suspende por inactividad.
 */
export async function iniciarSesion(page: Page, rol: 'Contador' | 'Admin' = 'Contador') {
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'SYNC-SUNAT' })).toBeVisible();

  await page.getByRole('button', { name: rol, exact: true }).click();
  await page.getByRole('button', { name: /Iniciar Sesi/i }).click();

  await expect(page).not.toHaveURL(/\/login/, { timeout: 90_000 });
  await page.waitForTimeout(2_000);
}

/** Escribe texto carácter por carácter para que sea legible en el video E2E. */
export async function escribirLento(locator: Locator, texto: string, delay = 40) {
  await locator.click();
  await locator.clear();
  await locator.pressSequentially(texto, { delay });
}

/** Pausa breve para que el espectador pueda leer la pantalla o el resultado antes de avanzar. */
export async function pausaVisual(page: Page, ms = 1200) {
  await page.waitForTimeout(ms);
}

/** Espera a que desaparezcan las pantallas de carga ("Consultando accesos..." / "Cargando módulo...") y renderice contenido real. */
export async function esperarModuloListo(page: Page) {
  await expect(page.getByText(/Consultando accesos/i)).toBeHidden({ timeout: 45_000 });
  const loader = page.getByText(/Cargando módulo/i);
  if (await loader.isVisible().catch(() => false)) {
    const hiddenFast = await loader.waitFor({ state: 'hidden', timeout: 15_000 }).then(() => true).catch(() => false);
    if (!hiddenFast) {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.getByText(/Consultando accesos/i)).toBeHidden({ timeout: 45_000 });
    }
  }
  await expect(loader).toBeHidden({ timeout: 45_000 });
  await expect(page.locator('main h1, main h2, main h3, main table').first()).toBeVisible({ timeout: 45_000 });
  await page.waitForTimeout(800);
}

/** Navega haciendo clic en el menú lateral (para que se vea el recorrido en el video E2E) con respaldo a goto. */
export async function navegarPorMenu(page: Page, nombreLink: RegExp, rutaRespaldo: string) {
  const link = page.locator('aside, nav').getByRole('link', { name: nombreLink }).first();
  if (await link.isVisible().catch(() => false)) {
    await link.scrollIntoViewIfNeeded();
    await link.click();
  } else {
    await page.goto(rutaRespaldo);
  }
  await esperarModuloListo(page);
}
