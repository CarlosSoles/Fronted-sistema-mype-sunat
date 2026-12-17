import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ManualEntryModal from '@/modules/accounting/components/ManualEntryModal';
import { accountingApi } from '@/modules/accounting/services/accountingApi';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const montar = (open = true) => {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={cliente}>
      <ManualEntryModal
        open={open}
        period="2026-11"
        onClose={() => undefined}
        onSaved={() => undefined}
        proximoNumero={() => 'AS/2026/11/0208'}
      />
    </QueryClientProvider>,
  );
};

/**
 * CP-CON-02-FE-02 · Formulario de asiento manual.
 *
 * Comprueba el diálogo de alta: el encabezado, las dos líneas iniciales y el
 * bloqueo del botón mientras el asiento no cuadra.
 */
describe('CP-CON-02-FE-02 | Formulario de asiento manual', () => {
  it('CP-CON-02-FE-02-01 | Escenario principal: abre con dos líneas y el número automático', async () => {
    vi.spyOn(accountingApi, 'getAccounts').mockResolvedValue([]);

    montar();

    expect(await screen.findByText('Nuevo asiento contable')).toBeTruthy();
    expect(screen.getByText(/Líneas del asiento \(2\)/i)).toBeTruthy();
    expect(screen.getByText(/AS\/2026\/11\/0208/)).toBeTruthy();
  });

  it('CP-CON-02-FE-02-02 | Escenario de error: avisa del descuadre y bloquea el registro', async () => {
    vi.spyOn(accountingApi, 'getAccounts').mockResolvedValue([]);

    montar();

    expect(await screen.findByText(/Debe y haber deben coincidir/i)).toBeTruthy();
    const registrar = screen.getByRole('button', { name: /Registrar asiento/i });
    expect((registrar as HTMLButtonElement).disabled).toBe(true);
  });

  it('CP-CON-02-FE-02-03 | Escenario alternativo: permite agregar una línea', async () => {
    vi.spyOn(accountingApi, 'getAccounts').mockResolvedValue([]);

    montar();

    expect(await screen.findByRole('button', { name: /Agregar línea/i })).toBeTruthy();
  });
});
