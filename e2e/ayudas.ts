import { expect, type Page } from '@playwright/test';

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
