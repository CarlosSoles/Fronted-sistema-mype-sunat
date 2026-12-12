import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import AccountingPeriodsPage from '@/modules/accounting/pages/AccountingPeriodsPage';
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
        <AccountingPeriodsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

const periodo = (mes: number, status: 'ABIERTO' | 'CERRADO') => ({
  period: `2026-${String(mes).padStart(2, '0')}`,
  year: 2026,
  month: mes,
  status,
  openedAt: '2026-11-09T00:00:00.000Z',
  closedAt: status === 'CERRADO' ? '2026-11-17T00:00:00.000Z' : null,
});

/**
 * CP-CON-10-FE-01 · Reapertura de un período.
 *
 * Comprueba la pantalla de períodos y el diálogo que exige un motivo antes de
 * reabrir un mes cerrado.
 */
describe('CP-CON-10-FE-01 | Reapertura de período', () => {
  it('CP-CON-10-FE-01-01 | Escenario principal: lista los períodos con su estado', async () => {
    vi.spyOn(accountingApi, 'getPeriods').mockResolvedValue([
      periodo(10, 'CERRADO'),
      periodo(11, 'ABIERTO'),
    ] as never);

    montar();

    expect(await screen.findByText('Períodos contables')).toBeTruthy();
    await waitFor(() => expect(screen.getAllByText('CERRADO').length).toBeGreaterThan(0));
    expect(screen.getAllByText('ABIERTO').length).toBeGreaterThan(0);
  });

  it('CP-CON-10-FE-01-02 | Escenario alternativo: el diálogo pide el motivo', async () => {
    vi.spyOn(accountingApi, 'getPeriods').mockResolvedValue([periodo(10, 'CERRADO')] as never);

    montar();

    const boton = await screen.findByRole('button', { name: /Reabrir/i });
    fireEvent.click(boton);

    expect(await screen.findByText(/Reabrir el período/i)).toBeTruthy();
    expect(screen.getByText(/Motivo de la reapertura/i)).toBeTruthy();
  });

  it('CP-CON-10-FE-01-03 | Escenario de error: sin motivo no se puede confirmar', async () => {
    vi.spyOn(accountingApi, 'getPeriods').mockResolvedValue([periodo(10, 'CERRADO')] as never);

    montar();

    fireEvent.click(await screen.findByRole('button', { name: /Reabrir/i }));

    const confirmar = await screen.findByRole('button', { name: /Reabrir período/i });
    expect((confirmar as HTMLButtonElement).disabled).toBe(true);
  });
});
