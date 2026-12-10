import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { InventoryPleBooksSection } from '../../../../src/modules/inventory/components/InventoryPleBooksSection';
import InventoryKardexPage from '../../../../src/modules/inventory/pages/InventoryKardexPage';
import ProductKardexPage from '../../../../src/modules/inventory/pages/ProductKardexPage';
import InventoryConfigPage from '../../../../src/modules/inventory/pages/InventoryConfigPage';

const mockGetObligationByYear = vi.fn();
const mockEvaluateObligation = vi.fn();
const mockExportPleBook = vi.fn();
const mockGetCostConfig = vi.fn();
const mockGetStockBalances = vi.fn();
const mockGetKardexBySku = vi.fn();
const mockGetKardex = vi.fn();
const mockGetWarehouses = vi.fn();

vi.mock('../../../../src/modules/inventory/services/inventoryApi', () => ({
  inventoryApi: {
    getObligationByYear: (year: number) => mockGetObligationByYear(year),
    evaluateObligation: (payload: any) => mockEvaluateObligation(payload),
    exportPleBook: (payload: any) => mockExportPleBook(payload),
    getCostConfig: () => mockGetCostConfig(),
    getStockBalances: () => mockGetStockBalances(),
    getKardexBySku: (sku: string, params?: any) => mockGetKardexBySku(sku, params),
    updateCostMethod: vi.fn(),
    recalculateCosting: vi.fn(),
  },
}));

vi.mock('../../../../src/modules/inventory/services/inventoryLedgerApi', () => ({
  inventoryLedgerApi: {
    getKardex: (params?: any) => mockGetKardex(params),
    getWarehouses: () => mockGetWarehouses(),
    getCashAndBanks: vi.fn().mockResolvedValue({
      totals: { totalIngresos: 0, totalEgresos: 0, netBalance: 0, count: 0 },
      items: [],
    }),
    getConsolidated: vi.fn().mockResolvedValue({
      totalProducts: 0,
      totalStockGlobal: 0,
      totalValueGlobal: 0,
      products: [],
    }),
  },
}));

describe('Bloque B — Kardex Valorizado, PLE 12.1/13.1 y Configuración de Costeo', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetObligationByYear.mockResolvedValue(null);
    mockGetWarehouses.mockResolvedValue([
      { warehouse_code: 'ALM-01', description: 'Almacén Principal' },
      { warehouse_code: 'ALM-02', description: 'Almacén Callao' },
    ]);
    mockGetCostConfig.mockResolvedValue({
      currentMethod: 'FIFO',
      companyRuc: '20601012341',
      companyName: 'EMPRESA PRUEBA SAC',
      productsCount: 2,
      warehousesCount: 2,
      movementsCount: 5,
      totalInventoryValuePen: 1000,
      lastRecalculatedAt: null,
    });
    mockGetStockBalances.mockResolvedValue({
      totalValuationPen: 1000,
      balances: [
        {
          id: 'b1',
          sku: 'CEM-001',
          warehouseCode: 'ALM-01',
          description: 'Cemento Portland',
          currentStock: 10,
          averageUnitCost: 25,
          totalInventoryValue: 250,
          sunatUnitCode: 'NIU',
        },
        {
          id: 'b2',
          sku: 'CEM-001',
          warehouseCode: 'ALM-02',
          description: 'Cemento Portland',
          currentStock: 30,
          averageUnitCost: 25,
          totalInventoryValue: 750,
          sunatUnitCode: 'NIU',
        },
      ],
    });
    mockGetKardex.mockResolvedValue({
      mode: 'CONSOLIDATED',
      filters: {},
      opening: { stock: 10, unitCost: 25, totalValue: 250 },
      totals: { entries: 0, exits: 0, entriesQuantity: 0, exitsQuantity: 0, count: 0 },
      internalTransfers: { count: 0, entriesQuantity: 0, exitsQuantity: 0, entriesValue: 0, exitsValue: 0 },
      final: { stock: 10, unitCost: 25, totalValue: 250 },
      warehouses: [],
      movements: [],
    });
    mockGetKardexBySku.mockResolvedValue({
      costMethod: 'FIFO',
      product: {
        id: 'p1',
        sku: 'CEM-001',
        description: 'Cemento Portland',
        sunatTypeCode: '01',
        sunatUnitCode: 'NIU',
      },
      summary: {
        totalStock: 40,
        averageCost: 25,
        totalValuation: 1000,
        warehouseBalances: [
          { warehouseCode: 'ALM-01', stock: 10, averageCost: 25, totalValue: 250 },
          { warehouseCode: 'ALM-02', stock: 30, averageCost: 25, totalValue: 750 },
        ],
      },
      movements: [],
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('InventoryPleBooksSection evalúa Art. 35 LIR y descarga PLE 12.1 y PLE 13.1', async () => {
    const createUrlSpy = vi.fn(() => 'blob:mock-ple');
    const revokeUrlSpy = vi.fn();
    Object.defineProperty(window.URL, 'createObjectURL', { value: createUrlSpy, writable: true });
    Object.defineProperty(window.URL, 'revokeObjectURL', { value: revokeUrlSpy, writable: true });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    mockEvaluateObligation.mockResolvedValue({
      companyId: 'c1',
      fiscalYear: 2026,
      annualRevenueUit: 1800,
      taxRegime: 'GENERAL',
      ple12_1Status: 'EXCEPTUADO',
      ple13_1Status: 'OBLIGATORIO',
      legalBasisNotes: 'Obligado a PLE 13.1 por superar 1,500 UIT.',
    });
    mockExportPleBook.mockResolvedValue({
      blob: new Blob(['trama-ple']),
      fileName: 'LE20601012341202605130100001111.txt',
      recordsCount: 3,
    });

    render(<InventoryPleBooksSection />);

    fireEvent.change(screen.getByPlaceholderText(/ej: 1200/i), { target: { value: '1800' } });
    fireEvent.change(screen.getByLabelText(/Régimen Tributario/i), { target: { value: 'GENERAL' } });
    fireEvent.click(screen.getByRole('button', { name: /Evaluar/i }));

    expect(await screen.findByText(/PLE 13\.1: OBLIGATORIO/i)).toBeInTheDocument();
    expect(mockEvaluateObligation).toHaveBeenCalledWith(
      expect.objectContaining({
        annual_revenue_uit: 1800,
        tax_regime: 'GENERAL',
      })
    );

    fireEvent.change(screen.getByLabelText(/Mes PLE Inventarios/i), { target: { value: '05' } });
    fireEvent.click(screen.getByRole('button', { name: /Descargar PLE 13\.1/i }));

    await waitFor(() => expect(mockExportPleBook).toHaveBeenCalledTimes(1));
    expect(mockExportPleBook).toHaveBeenCalledWith(
      expect.objectContaining({
        book_type: '13.1',
        month: '05',
      })
    );
    expect(await screen.findByText(/descargado correctamente con 3 registro/i)).toBeInTheDocument();

    clickSpy.mockRestore();
  });

  it('InventoryKardexPage muestra botón PLE 12.1 / 13.1 y bloquea rango de fechas invertido', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <InventoryKardexPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByRole('button', { name: /PLE 12\.1 \/ 13\.1/i })).toBeInTheDocument();
    await waitFor(() => expect(mockGetKardex).toHaveBeenCalledTimes(1));

    const dateInputs = document.querySelectorAll('input[type="date"]');
    fireEvent.change(dateInputs[0], { target: { value: '2026-12-20' } });
    fireEvent.change(dateInputs[1], { target: { value: '2026-12-01' } });

    expect(
      await screen.findByText(/fecha inicial .* no puede ser posterior/i)
    ).toBeInTheDocument();
    expect(mockGetKardex).toHaveBeenCalledTimes(1);
  });

  it('ProductKardexPage lee el método real (FIFO) al iniciar y filtra por warehouse_code', async () => {
    render(
      <MemoryRouter>
        <ProductKardexPage />
      </MemoryRouter>
    );

    await waitFor(() =>
      expect(mockGetKardexBySku).toHaveBeenCalledWith(
        'CEM-001',
        expect.objectContaining({ metodo: 'FIFO' })
      )
    );
    expect(await screen.findByText(/Costo Unitario FIFO \(PEPS\)/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Filtrar movimientos por almacén/i), {
      target: { value: 'ALM-02' },
    });

    await waitFor(() =>
      expect(mockGetKardexBySku).toHaveBeenLastCalledWith(
        'CEM-001',
        expect.objectContaining({ metodo: 'FIFO', warehouse_code: 'ALM-02' })
      )
    );
  });

  it('InventoryConfigPage alerta en Simulador What-If cuando la salida excede stock sin mostrar NaN', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <InventoryConfigPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    const simTab = await screen.findByRole('tab', { name: /Simulador/i });
    fireEvent.mouseDown(simTab, { button: 0 });
    fireEvent.click(simTab);
    const spinbuttons = await screen.findAllByRole('spinbutton');
    // Limpiar stock inicial -> no debe mostrar NaN, y salida 500 > stock 50 -> alerta
    fireEvent.change(spinbuttons[0], { target: { value: '' } });
    fireEvent.change(spinbuttons[4], { target: { value: '500' } });

    expect(await screen.findByText(/excede el stock disponible total/i)).toBeInTheDocument();
    expect(document.body.textContent).not.toContain('S/ NaN');
  });
});
