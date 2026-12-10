import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import LandedCostSheetPage from '../../../../src/modules/customs/pages/LandedCostSheetPage';
import { AddLocalExpenseModal } from '../../../../src/modules/customs/components/AddLocalExpenseModal';
import { normalizeDeclarationRecord } from '../../../../src/modules/customs/services/customsDeclarationsApi';

const mockGetEligibleShipments = vi.fn();
const mockGetDeclarationById = vi.fn();
const mockGetDeclarations = vi.fn();
const mockGetWarehouses = vi.fn();
const mockListReceipts = vi.fn();
const mockConfirmReceipt = vi.fn();
const mockGetLocalExpenses = vi.fn();
const mockGetLandedCostSheet = vi.fn();
const mockCalculateLandedCost = vi.fn();
const mockApproveLandedCost = vi.fn();

vi.mock('../../../../src/modules/customs/services/landedCostApi', () => ({
  landedCostApi: {
    getEligibleShipments: () => mockGetEligibleShipments(),
    getLocalExpenses: (id: string) => mockGetLocalExpenses(id),
    getLandedCostSheet: (id: string) => mockGetLandedCostSheet(id),
    calculateLandedCost: (p: any) => mockCalculateLandedCost(p),
    approveLandedCost: (p: any) => mockApproveLandedCost(p),
    getEligibleInvoices: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock('../../../../src/modules/customs/services/customsDeclarationsApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../../src/modules/customs/services/customsDeclarationsApi')>();
  return {
    ...actual,
    customsDeclarationsApi: {
      getDeclarations: () => mockGetDeclarations(),
      getDeclarationById: (id: string) => mockGetDeclarationById(id),
    },
  };
});

vi.mock('../../../../src/modules/customs/services/goodsReceiptApi', () => ({
  goodsReceiptApi: {
    listReceipts: (params: any) => mockListReceipts(params),
    confirmReceipt: (payload: any) => mockConfirmReceipt(payload),
  },
}));

vi.mock('@/modules/inventory/services/inventoryLedgerApi', () => ({
  inventoryLedgerApi: {
    getWarehouses: () => mockGetWarehouses(),
  },
}));

vi.mock('@/hooks/useRolePermissions', () => ({
  useRolePermissions: () => ({ isReadOnly: false }),
}));

vi.mock('@/stores/authStore', () => ({
  useAuthStore: (selector: any) =>
    selector({ user: { fullName: 'Carlos Almacén' } }),
}));

describe('Sección 5 — Recojo y Almacén (Acta, Landed Cost NIC 2 y Kardex)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetEligibleShipments.mockResolvedValue([
      {
        id: 'ship-uuid-1',
        shipment_number: 'EXP-2026-0004',
        incoterm: 'FOB',
        status: 'CON_LEVANTE',
        currency_code: 'USD',
        supplier: null,
        orders: [{ order_number: 'OC-PRUEBA-02', supplier_name: 'Silicon Valley Components Inc.' }],
        declarations: [{ id: 'decl-uuid-1', dua_number: '118-2026-10-822383', channel: 'VERDE', status: 'LIQUIDADO' }],
      },
    ]);
    mockGetDeclarations.mockResolvedValue([]);
    mockGetDeclarationById.mockResolvedValue({
      id: 'decl-uuid-1',
      shipment_id: 'ship-uuid-1',
      shipment_number: 'EXP-2026-0004',
      dua_number: '118-2026-10-822383',
      fob_total_usd: 538,
      cif_total_pen: 2570.86,
      series: [
        {
          series_order: 1,
          product_code: 'COMP-01',
          hs_code: '8542310000',
          commercial_description: 'Microcontroladores ARM Cortex',
          destination_type: 'MERCADERIA',
          physical_quantity: 100,
          physical_unit: 'NIU',
          net_weight_kg: 25,
          gross_weight_kg: 30,
          fob_usd: 538,
          ad_valorem_rate: 0,
        },
      ],
    });
    mockGetWarehouses.mockResolvedValue([
      { warehouse_code: 'ALM-01', description: 'Almacén Principal' },
      { warehouse_code: 'ALM-02', description: 'Almacén Callao' },
    ]);
    mockGetLocalExpenses.mockResolvedValue([]);
    mockGetLandedCostSheet.mockResolvedValue(null);
    mockListReceipts.mockResolvedValue([]);
  });

  afterEach(() => {
    cleanup();
  });

  it('muestra proveedor real, código REC-EXP corto, DAM oficial (sin UUID) y bloquea aprobar Paso 5.2 hasta firmar Acta', async () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/customs/shipments/ship-uuid-1/landed-cost']}>
          <Routes>
            <Route path="/customs/shipments/:id/landed-cost" element={<LandedCostSheetPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    // Proveedor heredado (no "Proveedor" genérico)
    expect(await screen.findByText(/EXP-2026-0004 · Silicon Valley Components Inc\. \(CON_LEVANTE\)/i)).toBeInTheDocument();
    // Código corto de acta y DAM oficial visible (sin UUID crudo)
    expect(screen.getByText('REC-EXP-2026-0004')).toBeInTheDocument();
    expect(screen.getByText('118-2026-10-822383')).toBeInTheDocument();
    expect(screen.queryByText('decl-uuid-1')).toBeNull();
    // Almacenes cargados
    expect(screen.getByText(/ALM-02 - Almacén Callao/i)).toBeInTheDocument();
    // No muestra botón redundante Recalcular Factores NIC 2
    expect(screen.queryByRole('button', { name: /Recalcular Factores NIC 2/i })).toBeNull();

    // Ir a Paso 5.2 sin firmar Acta muestra aviso y mantiene botón Aprobar deshabilitado
    fireEvent.click(screen.getByRole('button', { name: /2\. Hoja de Costeo Landed Cost/i }));
    expect(await screen.findByText(/Acta de Recepción Pendiente/i)).toBeInTheDocument();
    const approveBtn = screen.getByRole('button', { name: /Aprobar Costeo e Ingresar a Kardex/i });
    expect(approveBtn).toBeDisabled();
  });

  it('valida mermas/observaciones y calcula Conforme automáticamente (Recibida - Averiada) al firmar', async () => {
    mockConfirmReceipt.mockResolvedValue({
      id: 'rec-1',
      receiptNumber: 'REC-EXP-2026-0004',
      declarationId: 'decl-uuid-1',
      warehouseCode: 'ALM-02',
      status: 'CON_DISCREPANCIA',
      items: [
        {
          productCode: 'COMP-01',
          commercialDescription: 'Microcontroladores ARM Cortex',
          declaredQuantity: 100,
          receivedQuantity: 98,
          damagedQuantity: 3,
          differenceQuantity: -2,
          discrepancyReason: '3 unidades con caja rota',
          unitCode: 'NIU',
          destinationType: 'MERCADERIA',
        },
      ],
    });

    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/customs/shipments/ship-uuid-1/landed-cost']}>
          <Routes>
            <Route path="/customs/shipments/:id/landed-cost" element={<LandedCostSheetPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    const receivedInput = await screen.findByLabelText(/Recibida Hoy COMP-01/i);
    const damagedInput = screen.getByLabelText(/Averiada COMP-01/i);
    fireEvent.change(receivedInput, { target: { value: '98' } });
    fireEvent.change(damagedInput, { target: { value: '3' } });

    // Conforme calculado automáticamente: 98 - 3 = 95 NIU
    expect(screen.getByText('95 NIU')).toBeInTheDocument();

    // Sin observación debe bloquear
    fireEvent.click(screen.getByRole('button', { name: /Firmar y Confirmar Recepción Física/i }));
    expect(await screen.findByText(/debes ingresar una observación en rampa/i)).toBeInTheDocument();
    expect(mockConfirmReceipt).not.toHaveBeenCalled();

    // Con observación válida y almacén ALM-02 confirma Acta
    fireEvent.change(screen.getByLabelText(/Almacén Receptor/i), { target: { value: 'ALM-02' } });
    fireEvent.change(screen.getByLabelText(/Observaciones COMP-01/i), {
      target: { value: '3 unidades con caja rota' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Firmar y Confirmar Recepción Física/i }));

    await waitFor(() => expect(mockConfirmReceipt).toHaveBeenCalledTimes(1));
    expect(mockConfirmReceipt).toHaveBeenCalledWith(
      expect.objectContaining({
        receiptNumber: 'REC-EXP-2026-0004',
        warehouseCode: 'ALM-02',
        receptionType: 'PARCIAL',
        items: [
          expect.objectContaining({
            receivedQuantity: 98,
            damagedQuantity: 3,
          }),
        ],
      })
    );
  });

  it('normalizeDeclarationRecord mapea cif_value_pen, fob_value_usd y ad_valorem_rate en detalle snake_case', () => {
    const normalized = normalizeDeclarationRecord({
      id: 'decl-uuid-1',
      shipment_id: 'ship-uuid-1',
      dua_number: '118-2026-10-822383',
      fob_value_usd: 538,
      freight_value_usd: 120,
      insurance_value_usd: 15,
      cif_value_usd: 673,
      exchange_rate: 3.82,
      cif_value_pen: 2570.86,
      ad_valorem_rate: 6,
      items: [
        {
          series_order: 1,
          product_code: 'PROD-1',
          hs_code: '3208900000',
          commercial_description: 'Pintura Esmalte Sintético',
          destination_type: 'MERCADERIA',
          quantity: 100,
          unit_code: 'GLI',
          net_weight_kg: 350,
          gross_weight_kg: 380,
          fob_total_usd: 538,
          ad_valorem_rate: 6,
        },
      ],
    });

    expect(normalized.cif_total_pen).toBe(2570.86);
    expect(normalized.fob_total_usd).toBe(538);
    expect(normalized.series?.[0]).toEqual(
      expect.objectContaining({
        product_code: 'PROD-1',
        physical_unit: 'GLI',
        ad_valorem_rate: 6,
      })
    );
  });

  it('Paso 5.2 muestra composición NIC 2 con CIF Base real, oculta ProrationSimulator sin facturas y muestra unidad', async () => {
    mockListReceipts.mockResolvedValue([
      {
        id: 'rec-1',
        receiptNumber: 'REC-EXP-2026-0004',
        declarationId: 'decl-uuid-1',
        warehouseCode: 'ALM-02',
        status: 'CONFORME',
        items: [{ productCode: 'COMP-01', receivedQuantity: 100, damagedQuantity: 0 }],
      },
    ]);
    mockCalculateLandedCost.mockResolvedValue({ id: 'sheet-auto' });

    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/customs/shipments/ship-uuid-1/landed-cost']}>
          <Routes>
            <Route path="/customs/shipments/:id/landed-cost" element={<LandedCostSheetPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    fireEvent.click(await screen.findByRole('button', { name: /2\. Hoja de Costeo Landed Cost/i }));

    expect(await screen.findByText(/Total Kardex \(ALM-02\)/i)).toBeInTheDocument();
    expect(screen.getAllByText(/2,570\.86/).length).toBeGreaterThan(0);
    expect(screen.getByText('100 NIU')).toBeInTheDocument();
    expect(screen.queryByText(/Factores Reales de Prorrateo/i)).toBeNull();
  });

  it('AddLocalExpenseModal valida RUC módulo 11, formato de comprobante, IGV <= 18% y facturas duplicadas', async () => {
    const onSubmit = vi.fn().mockResolvedValue({});
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <AddLocalExpenseModal
          shipmentId="ship-uuid-1"
          isOpen={true}
          onClose={() => {}}
          onSubmit={onSubmit}
          existingExpenses={[
            {
              id: 'exp-1',
              shipment_id: 'ship-uuid-1',
              supplier_ruc: '20100070970',
              supplier_name: 'Ransa S.A.',
              expense_concept: 'ALMACENAJE_PORTUARIO',
              invoice_serial_number: 'F001-000123',
              issue_date: '2026-12-01',
              net_amount_pen: 500,
              igv_amount_pen: 90,
              total_amount_pen: 590,
              is_capitalizable: true,
              proration_method: 'PESO_BRUTO',
            },
          ]}
        />
      </QueryClientProvider>
    );

    const rucInput = screen.getByPlaceholderText('20XXXXXXXXX');
    const nameInput = screen.getByPlaceholderText(/APM Terminals Callao/i);
    const serialInput = screen.getByPlaceholderText(/F001-00045812/i);
    const submitBtn = screen.getByRole('button', { name: /Cargar Factura/i });

    // RUC inválido (no pasa módulo 11)
    fireEvent.change(rucInput, { target: { value: '20123456789' } });
    fireEvent.change(nameInput, { target: { value: 'APM Terminals S.A.' } });
    fireEvent.change(serialInput, { target: { value: 'F001-000458' } });
    fireEvent.change(screen.getAllByPlaceholderText('0.00')[0], { target: { value: '100' } });
    fireEvent.click(submitBtn);
    expect(await screen.findByText(/dígito verificador SUNAT/i)).toBeInTheDocument();

    // Comprobante duplicado con RUC válido 20100070970
    fireEvent.change(rucInput, { target: { value: '20100070970' } });
    fireEvent.change(serialInput, { target: { value: 'F001-000123' } });
    fireEvent.click(submitBtn);
    expect(await screen.findByText(/ya fue registrada en este expediente/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    // Comprobante alfanumérico válido (ej. F001-R2225236) se acepta y envía
    fireEvent.change(serialInput, { target: { value: 'F001-R2225236' } });
    fireEvent.click(submitBtn);
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        supplier_ruc: '20100070970',
        invoice_serial_number: 'F001-R2225236',
      })
    );
  });
});
