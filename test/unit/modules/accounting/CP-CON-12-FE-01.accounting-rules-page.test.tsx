import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import AccountingRulesPage from '@/modules/accounting/pages/AccountingRulesPage';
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
        <AccountingRulesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

// La pantalla usa `process_code-id` como clave de fila, así que el id es obligatorio.
const regla = (id: string, orden: number, lado: 'DEBE' | 'HABER', cuenta: string, base: string) => ({
  id,
  process_code: 'COMPRA',
  document_type: '*',
  line_order: orden,
  account_code: cuenta,
  side: lado,
  base_calculation: base,
  description: `Línea ${orden}`,
});

/**
 * CP-CON-12-FE-01 · Reglas de contabilización.
 *
 * Comprueba que la pantalla agrupa las reglas por proceso e indica si la receta
 * cuadra con el importe de ejemplo.
 */
describe('CP-CON-12-FE-01 | Reglas de contabilización', () => {
  it('CP-CON-12-FE-01-01 | Escenario principal: un proceso cuadrado muestra su marca', async () => {
    vi.spyOn(accountingApi, 'getRules').mockResolvedValue([
      regla('r1', 1, 'DEBE', '60111', 'BASE_SIN_IGV'),
      regla('r2', 2, 'DEBE', '40111', 'IGV'),
      regla('r3', 3, 'HABER', '42121', 'TOTAL_CON_IGV'),
    ] as never);
    vi.spyOn(accountingApi, 'getAccounts').mockResolvedValue([]);

    montar();

    expect(await screen.findByText('Reglas de contabilización')).toBeTruthy();
    expect(await screen.findByText(/Cuadra/i)).toBeTruthy();
  });

  it('CP-CON-12-FE-01-02 | Escenario alternativo: lista las líneas del proceso', async () => {
    vi.spyOn(accountingApi, 'getRules').mockResolvedValue([
      regla('r1', 1, 'DEBE', '60111', 'BASE_SIN_IGV'),
      regla('r2', 2, 'DEBE', '40111', 'IGV'),
      regla('r3', 3, 'HABER', '42121', 'TOTAL_CON_IGV'),
    ] as never);
    vi.spyOn(accountingApi, 'getAccounts').mockResolvedValue([]);

    montar();

    expect(await screen.findByText('60111')).toBeTruthy();
    expect(await screen.findByText('42121')).toBeTruthy();
  });

  it('CP-CON-12-FE-01-03 | Escenario de error: sin reglas no rompe la pantalla', async () => {
    vi.spyOn(accountingApi, 'getRules').mockResolvedValue([] as never);
    vi.spyOn(accountingApi, 'getAccounts').mockResolvedValue([]);

    montar();

    expect(await screen.findByText('Reglas de contabilización')).toBeTruthy();
  });
});
