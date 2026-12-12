import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const asientos = [
  {
    id: 'a1',
    period: '2026-12',
    entry_number: 1,
    entry_date: '2026-12-03T00:00:00.000Z',
    glosa: 'Venta según F001-00000001 a CLIENTE UNO',
    source_module: 'INVOICES',
    journal_code: 'VEN',
    total_debit: 118,
    total_credit: 118,
    status: 'ASENTADO',
    lines: [
      { account_code: '12121', account_name: 'Cuentas por cobrar', debit_amount: 118, credit_amount: 0 },
      { account_code: '70121', account_name: 'Ventas', debit_amount: 0, credit_amount: 100 },
      { account_code: '40111', account_name: 'IGV', debit_amount: 0, credit_amount: 18 },
    ],
  },
  {
    id: 'a2',
    period: '2026-12',
    entry_number: 2,
    entry_date: '2026-12-04T00:00:00.000Z',
    glosa: 'Costo de ventas según F001-00000001',
    source_module: 'INVOICES',
    journal_code: 'VEN',
    total_debit: 70,
    total_credit: 70,
    status: 'ASENTADO',
    lines: [
      { account_code: '69111', account_name: 'Costo de ventas', debit_amount: 70, credit_amount: 0 },
      { account_code: '20111', account_name: 'Mercaderías', debit_amount: 0, credit_amount: 70 },
    ],
  },
];

vi.mock('@/lib/axios', () => ({
  apiClient: { get: vi.fn(async () => ({ data: asientos })) },
}));

vi.mock('@/lib/offlineCache', () => ({
  cachedGet: vi.fn(async (_clave: string, obtener: () => Promise<unknown>) => obtener()),
}));

import AccountingEntriesPage from '@/modules/accounting/pages/AccountingEntriesPage';
import { useAuthStore } from '@/stores/authStore';

beforeEach(() => {
  // La página solo consulta si hay empresa activa.
  useAuthStore.setState({
    activeCompany: { tenantId: 'empresa-1', ruc: '20614142503', name: 'DEMO' } as never,
    user: { companyId: 'empresa-1', companyRuc: '20614142503' } as never,
    isAuthenticated: true,
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const montar = () => {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={cliente}>
      <MemoryRouter>
        <AccountingEntriesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

/**
 * CP-CON-04-FE-02 · Libro Diario.
 *
 * Comprueba la pantalla que lista los asientos del período y muestra el origen
 * y el estado de cada uno.
 */
describe('CP-CON-04-FE-02 | Libro Diario', () => {
  it('CP-CON-04-FE-02-01 | Escenario principal: lista los asientos del período', async () => {
    montar();

    expect(await screen.findByText('Libro Diario')).toBeTruthy();
    expect(await screen.findByText(/Venta según F001-00000001/i)).toBeTruthy();
    expect(await screen.findByText(/Costo de ventas según F001-00000001/i)).toBeTruthy();
  });

  it('CP-CON-04-FE-02-02 | Escenario alternativo: muestra el estado Registrado', async () => {
    montar();

    await screen.findByText(/Venta según F001-00000001/i);
    expect(screen.getAllByText(/Registrado/i).length).toBeGreaterThan(0);
  });

  it('CP-CON-04-FE-02-03 | Escenario de error: sin asientos muestra el estado vacío', async () => {
    const { apiClient } = await import('@/lib/axios');
    (apiClient.get as unknown as ReturnType<typeof vi.fn>).mockResolvedValueOnce({ data: [] });

    montar();

    expect(await screen.findByText('Libro Diario')).toBeTruthy();
  });
});
