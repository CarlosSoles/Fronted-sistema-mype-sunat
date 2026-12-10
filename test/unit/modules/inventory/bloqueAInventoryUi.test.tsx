import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TransferMovementModal } from '../../../../src/modules/inventory/components/TransferMovementModal';
import { ManualMovementModal } from '../../../../src/modules/inventory/components/ManualMovementModal';
import InventoryAdjustmentsPage from '../../../../src/modules/inventory/pages/InventoryAdjustmentsPage';
import InventoryOpeningPage from '../../../../src/modules/inventory/pages/InventoryOpeningPage';

const mockGetStockBalances = vi.fn();
const mockGetCostConfig = vi.fn();
const mockGetAuthorizedResponsibles = vi.fn();
const mockCreateManualMovement = vi.fn();
const mockCreateTransfer = vi.fn();
const mockCreateAdjustment = vi.fn();
const mockCreateOpening = vi.fn();
const mockGetWarehouses = vi.fn();

vi.mock('../../../../src/modules/inventory/services/inventoryApi', () => ({
  inventoryApi: {
    getStockBalances: () => mockGetStockBalances(),
    getCostConfig: () => mockGetCostConfig(),
    getAuthorizedResponsibles: () => mockGetAuthorizedResponsibles(),
    createManualMovement: (payload: any) => mockCreateManualMovement(payload),
    listAllProducts: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock('../../../../src/modules/inventory/services/inventoryLedgerApi', () => ({
  inventoryLedgerApi: {
    getWarehouses: () => mockGetWarehouses(),
    createTransfer: (payload: any) => mockCreateTransfer(payload),
    getAdjustments: vi.fn().mockResolvedValue([]),
    createAdjustment: (payload: any) => mockCreateAdjustment(payload),
    createOpening: (payload: any) => mockCreateOpening(payload),
    getOpeningHistory: vi.fn().mockResolvedValue([]),
  },
}));

const mockUser = { fullName: 'Carlos Admin', role: 'ADMIN' };
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: mockUser }),
}));

vi.mock('@/modules/accounting/services/accountingApi', () => ({
  accountingApi: {
    getPeriods: vi.fn().mockResolvedValue([]),
  },
}));

describe('Bloque A — Movimientos, Transferencias, Ajustes y Saldo Inicial', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetWarehouses.mockResolvedValue([
      { warehouse_code: 'ALM-01', description: 'Almacén Principal' },
      { warehouse_code: 'ALM-02', description: 'Almacén Callao' },
    ]);
    mockGetCostConfig.mockResolvedValue({ currentMethod: 'FIFO' });
    mockGetAuthorizedResponsibles.mockResolvedValue({
      users: [{ id: 'u-1', name: 'Juan Supervisor', fullName: 'Juan Supervisor', role: 'SUPERVISOR' }],
      transporters: [{ id: 't-1', name: 'Transporte Sur' }],
    });
    mockGetStockBalances.mockResolvedValue({
      totalValuationPen: 1000,
      balances: [
        {
          id: 'b1',
          sku: 'CEM-001',
          warehouseCode: 'ALM-01',
          description: 'Cemento Portland',
          currentStock: 0,
          averageUnitCost: 28,
          totalInventoryValue: 0,
          sunatUnitCode: 'NIU',
        },
        {
          id: 'b2',
          sku: 'CEM-001',
          warehouseCode: 'ALM-02',
          description: 'Cemento Portland',
          currentStock: 50,
          averageUnitCost: 28,
          totalInventoryValue: 1400,
          sunatUnitCode: 'NIU',
        },
        {
          id: 'b3',
          sku: 'CLV-2',
          warehouseCode: 'ALM-01',
          description: 'Clavo 2 pulgadas',
          currentStock: 20,
          averageUnitCost: 6,
          totalInventoryValue: 120,
          sunatUnitCode: 'KGM',
        },
      ],
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('TransferMovementModal verifica stock del almacén origen real (bloquea si es 0 aunque otro almacén tenga 50)', async () => {
    render(
      <TransferMovementModal
        isOpen={true}
        onClose={() => {}}
        onSuccess={() => {}}
      />
    );

    await waitFor(() => expect(mockGetStockBalances).toHaveBeenCalled());

    const skuInput = screen.getByPlaceholderText(/Código SKU \(ej: FIE-001/i);
    fireEvent.change(skuInput, { target: { value: 'CEM-001' } });

    expect(await screen.findByText(/Stock en ALM-01:/i)).toBeInTheDocument();
    const submitBtn = screen.getByRole('button', { name: /Confirmar Transferencia/i });
    const form = submitBtn.closest('form');
    expect(form).not.toBeNull();
    fireEvent.submit(form!);

    expect(mockCreateTransfer).not.toHaveBeenCalled();
    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent(/Stock insuficiente para CEM-001 en ALM-01: Disponible en libros: 0/i);
  });

  it('ManualMovementModal muestra método FIFO real, filtra saldo por almacén y sincroniza operación al cambiar a SALIDA', async () => {
    render(
      <ManualMovementModal
        isOpen={true}
        onClose={() => {}}
        onSuccess={() => {}}
        defaultSku="CEM-001"
      />
    );

    await waitFor(() => expect(mockGetStockBalances).toHaveBeenCalled());

    // En ALM-01 CEM-001 tiene 0 NIU (no toma el 50 NIU de ALM-02)
    expect(await screen.findByText('0 NIU')).toBeInTheDocument();

    const dirSelect = screen.getAllByRole('combobox')[0];
    fireEvent.change(dirSelect, { target: { value: 'SALIDA' } });

    expect(await screen.findByText(/Método FIFO \(PEPS\)/i)).toBeInTheDocument();
  });

  it('InventoryAdjustmentsPage separa sobrantes (ENTRADA) y faltantes (SALIDA) cuando coinciden en un mismo conteo físico', async () => {
    mockCreateAdjustment.mockResolvedValue({ id: 'adj-ok' });
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <InventoryAdjustmentsPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    fireEvent.click(await screen.findByRole('button', { name: /Nuevo ajuste/i }));
    fireEvent.change(screen.getByPlaceholderText(/Seleccione o ingrese el motivo del ajuste/i), {
      target: { value: 'Toma física mixta' },
    });

    // Ítem 1: CEM-001 en ALM-01 (stock 0 -> contado 5 = sobrante +5)
    const searchInputs = screen.getAllByPlaceholderText(/Pistolear código de barras/i);
    fireEvent.change(searchInputs[0], { target: { value: 'CEM-001' } });
    fireEvent.keyDown(searchInputs[0], { key: 'Enter' });

    // Agregar ítem 2: CLV-2 en ALM-01 (stock 20 -> contado 17 = faltante -3)
    fireEvent.click(screen.getByRole('button', { name: /Agregar producto/i }));
    const updatedSearchInputs = screen.getAllByPlaceholderText(/Pistolear código de barras/i);
    fireEvent.change(updatedSearchInputs[1], { target: { value: 'CLV-2' } });
    fireEvent.keyDown(updatedSearchInputs[1], { key: 'Enter' });

    const countedInputs = screen.getAllByPlaceholderText(/Cantidad contada/i);
    fireEvent.change(countedInputs[0], { target: { value: '5' } });
    fireEvent.change(countedInputs[1], { target: { value: '17' } });

    fireEvent.click(screen.getByRole('button', { name: /Aplicar ajuste contable y Kardex/i }));

    await waitFor(() => expect(mockCreateAdjustment).toHaveBeenCalledTimes(2));
    expect(mockCreateAdjustment).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        type: 'ENTRADA',
        items: [expect.objectContaining({ sku: 'CEM-001', quantity: 5, unitCost: 28 })],
      })
    );
    expect(mockCreateAdjustment).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        type: 'SALIDA',
        items: [expect.objectContaining({ sku: 'CLV-2', quantity: 3 })],
      })
    );
  });

  it('InventoryOpeningPage exige Serie/Número y costo > 0 antes de enviar saldo inicial', async () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <InventoryOpeningPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    const skuInput = await screen.findByPlaceholderText(/SKU \(ej\. FIE-001\)/i);
    fireEvent.change(skuInput, { target: { value: 'CEM-001' } });
    const qtyInput = screen.getByPlaceholderText('0.00');
    fireEvent.change(qtyInput, { target: { value: '10' } });

    // Borrar serie para probar validación obligatoria
    fireEvent.change(screen.getByPlaceholderText(/ej: ACTA/i), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: /Cargar Saldo Inicial Contable/i }));

    expect(
      await screen.findByText(/La Serie y el Número de documento de sustento son obligatorios/i)
    ).toBeInTheDocument();
    expect(mockCreateOpening).not.toHaveBeenCalled();

    // Completar serie pero dejar costo unitario en 0 -> exigir costo > 0
    fireEvent.change(screen.getByPlaceholderText(/ej: ACTA/i), { target: { value: 'ACTA' } });
    fireEvent.change(screen.getByPlaceholderText(/ej: 2026-001/i), { target: { value: '0001' } });
    fireEvent.click(screen.getByRole('button', { name: /Cargar Saldo Inicial Contable/i }));

    expect(
      await screen.findByText(/El costo unitario para CEM-001 debe ser mayor a S\/ 0\.00/i)
    ).toBeInTheDocument();
    expect(mockCreateOpening).not.toHaveBeenCalled();
  });
});
