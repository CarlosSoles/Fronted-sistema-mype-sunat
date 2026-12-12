import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import AccountingLedgerPage from '@/modules/accounting/pages/AccountingLedgerPage';
import { accountingApi } from '@/modules/accounting/services/accountingApi';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const montar = () => {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={cliente}>
      <MemoryRouter>
        <AccountingLedgerPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

/**
 * CP-CON-05-FE-01 · Libro Mayor.
 *
 * Comprueba la pantalla que muestra los movimientos de una cuenta con su saldo
 * acumulado. Sin cuenta elegida debe pedir una, no mostrar una tabla vacía.
 */
describe('CP-CON-05-FE-01 | Libro Mayor', () => {
  it('CP-CON-05-FE-01-01 | Escenario principal: pide elegir una cuenta', async () => {
    vi.spyOn(accountingApi, 'getAccounts').mockResolvedValue([
      { code: '101', name: 'Caja', element: 'Activo', nature: 'Deudora', parentCode: null, level: 3, isActive: true },
    ]);
    vi.spyOn(accountingApi, 'getAccountsWithMovements').mockResolvedValue([]);

    montar();

    expect(await screen.findByText('Libro Mayor')).toBeTruthy();
    expect(await screen.findByText(/Selecciona una cuenta/i)).toBeTruthy();
  });

  it('CP-CON-05-FE-01-02 | Escenario alternativo: muestra el selector de cuenta', async () => {
    vi.spyOn(accountingApi, 'getAccounts').mockResolvedValue([
      { code: '101', name: 'Caja', element: 'Activo', nature: 'Deudora', parentCode: null, level: 3, isActive: true },
      { code: '1041', name: 'Cuentas corrientes operativas', element: 'Activo', nature: 'Deudora', parentCode: '104', level: 4, isActive: true },
    ]);
    vi.spyOn(accountingApi, 'getAccountsWithMovements').mockResolvedValue([
      { code: '101', name: 'Caja', movements: 14 },
    ]);

    montar();

    expect(await screen.findByPlaceholderText(/Buscar cuenta por código o nombre/i)).toBeTruthy();
  });

  it('CP-CON-05-FE-01-03 | Escenario de error: la consulta falla y la pantalla sigue visible', async () => {
    vi.spyOn(accountingApi, 'getAccounts').mockRejectedValue(new Error('sin conexión'));
    vi.spyOn(accountingApi, 'getAccountsWithMovements').mockRejectedValue(new Error('sin conexión'));

    montar();

    expect(await screen.findByText('Libro Mayor')).toBeTruthy();
  });
});
