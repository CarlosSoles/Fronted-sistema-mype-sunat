import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { ManualMovementModal } from '../../../../src/modules/inventory/components/ManualMovementModal';

vi.mock('../../../../src/modules/inventory/services/inventoryApi', () => ({
  inventoryApi: {
    getStockBalances: vi.fn().mockResolvedValue({ balances: [] }),
    getCostConfig: vi.fn().mockResolvedValue({ currentMethod: 'PROMEDIO' }),
    createManualMovement: vi.fn().mockResolvedValue({ movementId: 'm1' }),
  },
}));

vi.mock('../../../../src/modules/inventory/services/inventoryLedgerApi', () => ({
  inventoryLedgerApi: {
    getWarehouses: vi.fn().mockResolvedValue([
      { warehouse_code: 'ALM-01', description: 'Almacén Principal' },
    ]),
  },
}));

describe('Bloque C — Limpieza de redundancias y enlace contable en Movimientos Manuales', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('ManualMovementModal excluye operaciones con módulo propio (02, 16, 01) e informa asiento automático', async () => {
    render(
      <ManualMovementModal
        isOpen={true}
        onClose={() => {}}
        onSuccess={() => {}}
      />
    );

    expect(
      await screen.findByText(/Movimiento Interno con Asiento Automático/i)
    ).toBeInTheDocument();

    const selects = screen.getAllByRole('combobox');
    const dirSelect = selects[0] as HTMLSelectElement;
    const opSelect = selects[1] as HTMLSelectElement;

    const entryCodes = Array.from(opSelect.querySelectorAll('option')).map((o) => o.value);
    expect(entryCodes).not.toContain('02');
    expect(entryCodes).not.toContain('16');
    expect(entryCodes).toContain('28');
    expect(opSelect.value).toBe('28');

    fireEvent.change(dirSelect, { target: { value: 'SALIDA' } });
    await waitFor(() => {
      const exitCodes = Array.from(opSelect.querySelectorAll('option')).map((o) => o.value);
      expect(exitCodes).not.toContain('01');
      expect(exitCodes).toContain('13');
    });
  });
});
