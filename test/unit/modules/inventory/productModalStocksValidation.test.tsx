import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import InventoryStocksPage from '../../../../src/modules/inventory/pages/InventoryStocksPage';
import { ProductModal } from '../../../../src/modules/inventory/components/ProductModal';

const mockGetStockBalances = vi.fn();
const mockRegisterProduct = vi.fn();
const mockGetUnits = vi.fn();

vi.mock('../../../../src/modules/inventory/services/inventoryApi', () => ({
  inventoryApi: {
    getStockBalances: () => mockGetStockBalances(),
    registerProduct: (payload: any) => mockRegisterProduct(payload),
    updateProduct: vi.fn(),
    deleteProduct: vi.fn(),
    getProductBySku: vi.fn(),
    getUnits: () => mockGetUnits(),
    getExistenceTypes: vi.fn().mockResolvedValue([{ code: '01', name: '01 - Mercaderías' }]),
    getBrands: vi.fn().mockResolvedValue([]),
    getCategories: vi.fn().mockResolvedValue([]),
    getModels: vi.fn().mockResolvedValue([]),
    getManufacturers: vi.fn().mockResolvedValue([]),
    getTags: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock('@/modules/customs/services/masterDataApi', () => ({
  masterDataApi: {
    getPartners: vi.fn().mockResolvedValue([]),
  },
}));

describe('Existencias y Catálogo — Validaciones, Unidades SUNAT y Redundancias', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetUnits.mockResolvedValue([
      { code: 'BAL', name: 'BALDE' },
      { code: 'GLI', name: 'GALÓN INGLÉS' },
      { code: 'NIU', name: 'UNIDAD (BIENES)' },
    ]);
    mockGetStockBalances.mockResolvedValue({
      totalValuationPen: 5000,
      balances: [
        {
          id: 'b1',
          sku: 'PIN-ANY-01',
          warehouseCode: 'ALM-01',
          description: 'Pintura Galón',
          currentStock: 100,
          averageUnitCost: 20,
          totalInventoryValue: 2000,
          sunatUnitCode: 'GLI',
          origin_type: 'IMPORTADO',
        },
        {
          id: 'b2',
          sku: 'PIN-ANY-01',
          warehouseCode: 'ALM-02',
          description: 'Pintura Galón',
          currentStock: 50,
          averageUnitCost: 20,
          totalInventoryValue: 1000,
          sunatUnitCode: 'GLI',
          origin_type: 'IMPORTADO',
        },
        {
          id: 'b3',
          sku: 'CEM-001',
          warehouseCode: 'ALM-01',
          description: 'Cemento',
          currentStock: 100,
          averageUnitCost: 20,
          totalInventoryValue: 2000,
          sunatUnitCode: 'NIU',
          origin_type: 'NACIONAL',
        },
      ],
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('InventoryStocksPage cuenta SKUs únicos en Total Ítems en Catálogo aunque estén en múltiples almacenes', async () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <InventoryStocksPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(await screen.findByText('en 3 saldos por almacén')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
  });

  it('ProductModal mantiene NIU sincronizado, elimina bloque redundante de Unidades de venta y envía sin error NaN en campos vacíos', async () => {
    mockRegisterProduct.mockResolvedValue({ id: 'prod-1', sku: 'CEM-TEST-01' });
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <ProductModal
          isOpen={true}
          onClose={() => {}}
          onSuccess={() => {}}
        />
      </QueryClientProvider>
    );

    // Esperar a que carguen las unidades (BAL primero en orden alfabético) y verificar que mantiene NIU seleccionado
    await waitFor(() => expect(mockGetUnits).toHaveBeenCalled());
    const selects = screen.getAllByRole('combobox');
    const unitSelect = selects.find((el) =>
      Array.from(el.querySelectorAll('option')).some((o) => o.value === 'NIU')
    ) as HTMLSelectElement;
    expect(unitSelect.value).toBe('NIU');

    // Bloque redundante "Unidades de venta" fue eliminado de General
    expect(screen.queryByText(/Unidades de venta/i)).toBeNull();

    // Registrar con campos opcionales vacíos (sin NaN silencioso)
    fireEvent.change(screen.getByPlaceholderText(/CEM-SOL-01/i), {
      target: { value: 'cem-test-01' },
    });
    fireEvent.change(screen.getByPlaceholderText(/Cemento Portland/i), {
      target: { value: 'Cemento de Prueba' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Registrar Producto/i }));

    await waitFor(() => expect(mockRegisterProduct).toHaveBeenCalledTimes(1));
    expect(mockRegisterProduct).toHaveBeenCalledWith(
      expect.objectContaining({
        sku: 'cem-test-01',
        description: 'Cemento de Prueba',
        sunat_unit_code: 'NIU',
      })
    );
  });

  it('ProductModal cambia a la pestaña con error de validación (ej. SPN inválido en Importado) y abre Mantenedores en la pestaña correcta', async () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <ProductModal
          isOpen={true}
          onClose={() => {}}
          onSuccess={() => {}}
        />
      </QueryClientProvider>
    );

    await waitFor(() => expect(mockGetUnits).toHaveBeenCalled());

    // Clic en "+ Crear" de Categoría debe abrir Mantenedores directamente en la pestaña Categorías
    const createBtns = screen.getAllByRole('button', { name: '+ Crear' });
    fireEvent.click(createBtns[1]);
    expect(
      await screen.findByText(/Mantenedores Oficiales de Inventario/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/Registrar Nueva Categoría/i)).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });

    // Seleccionar Producto Importado y poner SPN inválido de 4 dígitos
    fireEvent.click(screen.getByRole('button', { name: /Producto Importado/i }));
    fireEvent.click(screen.getByRole('button', { name: /Datos de Importación/i }));
    fireEvent.change(screen.getByPlaceholderText(/8481\.80\.90\.00/i), {
      target: { value: '1234' },
    });

    // Regresar a General, llenar SKU/desc e intentar guardar: debe saltar a pestaña Importación y mostrar error SPN
    fireEvent.click(screen.getByRole('button', { name: /General y Clasificación/i }));
    fireEvent.change(screen.getByPlaceholderText(/IMP-LED-6060/i), {
      target: { value: 'IMP-TEST-01' },
    });
    fireEvent.change(screen.getByPlaceholderText(/Cemento Portland/i), {
      target: { value: 'Producto Importado Test' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Registrar Producto/i }));

    const spnErrors = await screen.findAllByText(
      /Partida Arancelaria \(SPN\) debe tener 10 dígitos numéricos/i
    );
    expect(spnErrors.length).toBeGreaterThanOrEqual(2);
    expect(mockRegisterProduct).not.toHaveBeenCalled();
  });
});
