import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Outlet } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '@/routes/appRoutes';
import { permissionsApi } from '@/modules/auth/services/permissionsApi';
import { useAuthStore } from '@/stores/authStore';
import { serverSnapshot } from '../../../fixtures/permissionsServer';

vi.mock('@/components/layout/AppLayout', () => ({
  AppLayout: () => (
    <div data-testid="layout-stub">
      <Outlet />
    </div>
  ),
}));
vi.mock('@/modules/invoices/pages/InvoiceSettingsPage', () => ({
  default: () => <h1>Configuración del Emisor M1</h1>,
}));
vi.mock('@/modules/invoices/pages/InvoicePricesPage', () => ({
  default: () => <h1>Configuración de Precios M1</h1>,
}));

function renderAppRoute(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[path]}>
          <AppRoutes />
        </MemoryRouter>
      </QueryClientProvider>,
    ),
  };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  useAuthStore.getState().logout();
});

describe('Configuración global M1 · protección de rutas por URL', () => {
  it.each([
    ['/invoices/configuracion', 'OPERADOR_FACTURACION'],
    ['/invoices/configuracion', 'CONTADOR'],
    ['/invoices/configuracion', 'AUDITOR'],
    ['/invoices/configuracion/precios', 'OPERADOR_FACTURACION'],
    ['/invoices/configuracion/precios', 'CONTADOR'],
  ] as const)(
    'deniega %s por URL directa a %s incluso si el snapshot de menús incluyera la ruta',
    async (path, role) => {
      const base = serverSnapshot();
      vi.spyOn(permissionsApi, 'mine').mockResolvedValue({
        ...base,
        role: { code: role, name: role, isSystem: true },
        menus: [
          ...base.menus,
          {
            code: 'MENU_INVOICES_CONFIGURACION',
            moduleCode: 'M1',
            path: '/invoices/configuracion',
            parentCode: null,
            reservedAdmin: true,
            canView: true,
          },
          {
            code: 'MENU_INVOICES_CONFIGURACION_PRECIOS',
            moduleCode: 'M1',
            path: '/invoices/configuracion/precios',
            parentCode: 'MENU_INVOICES_CONFIGURACION',
            reservedAdmin: true,
            canView: true,
          },
        ],
      });
      useAuthStore.getState().setSession('token', {
        id: 'actor',
        email: 'actor@example.invalid',
        role,
        fullName: role,
      });

      const { client } = renderAppRoute(path);
      expect(await screen.findByText('Módulo Restringido')).toBeTruthy();
      expect(screen.getByText(/Código 403/i)).toBeTruthy();
      expect(screen.queryByText('Configuración del Emisor M1')).toBeNull();
      expect(screen.queryByText('Configuración de Precios M1')).toBeNull();
      client.clear();
    },
  );

  it.each([
    ['/invoices/configuracion', 'ADMIN', 'Configuración del Emisor M1'],
    ['/invoices/configuracion', 'ADMINISTRADOR', 'Configuración del Emisor M1'],
    ['/invoices/configuracion/precios', 'ADMIN', 'Configuración de Precios M1'],
    ['/invoices/configuracion/precios', 'ADMINISTRADOR', 'Configuración de Precios M1'],
  ] as const)(
    'permite %s por URL directa a %s',
    async (path, role, heading) => {
      const base = serverSnapshot();
      vi.spyOn(permissionsApi, 'mine').mockResolvedValue({
        ...base,
        role: { code: role, name: role, isSystem: true },
      });
      useAuthStore.getState().setSession('token', {
        id: 'admin',
        email: 'admin@example.invalid',
        role,
        fullName: 'Administrador General',
      });

      const { client } = renderAppRoute(path);
      expect(await screen.findByRole('heading', { name: heading })).toBeTruthy();
      expect(screen.queryByText('Módulo Restringido')).toBeNull();
      client.clear();
    },
  );
});
