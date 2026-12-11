import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { normalizeDeclarationRecord } from '../../../../src/modules/customs/services/customsDeclarationsApi';
import DeclarationsListPage from '../../../../src/modules/customs/pages/DeclarationsListPage';
import DuaRegistrationWizardPage from '../../../../src/modules/customs/pages/DuaRegistrationWizardPage';
import CustomsLiquidationPage from '../../../../src/modules/customs/pages/CustomsLiquidationPage';

const mockGetDeclarations = vi.fn();
const mockGetShipments = vi.fn();
const mockGetShipmentById = vi.fn();
const mockRegisterDuaWizard = vi.fn();
const mockAssignChannel = vi.fn();
const mockGrantRelease = vi.fn();
const mockGetSettlementsByDeclaration = vi.fn();
const mockGetAllSettlements = vi.fn();
const mockPaySettlement = vi.fn();

vi.mock('../../../../src/modules/customs/services/customsDeclarationsApi', async (importOriginal) => {
  const actual = await importOriginal<any>();
  return {
    ...actual,
    customsDeclarationsApi: {
      ...actual.customsDeclarationsApi,
      getDeclarations: () => mockGetDeclarations(),
      registerDuaWizard: (payload: any) => mockRegisterDuaWizard(payload),
      assignChannel: (id: string, payload: any) => mockAssignChannel(id, payload),
      grantRelease: (id: string, payload: any) => mockGrantRelease(id, payload),
      getSettlementsByDeclaration: (id: string) => mockGetSettlementsByDeclaration(id),
      getAllSettlements: () => mockGetAllSettlements(),
      paySettlement: (id: string, payload: any) => mockPaySettlement(id, payload),
    },
  };
});

vi.mock('../../../../src/modules/customs/services/customsShipmentsApi', () => ({
  customsShipmentsApi: {
    getShipments: () => mockGetShipments(),
    getShipmentById: (id: string) => mockGetShipmentById(id),
  },
}));

vi.mock('../../../../src/modules/customs/services/catalogsApi', () => ({
  catalogsApi: {
    getCustomsOffices: vi.fn().mockResolvedValue([
      { code: '118', name: 'Marítima del Callao' },
      { code: '235', name: 'Aérea del Callao' },
    ]),
    getAuthorizedBanks: vi.fn().mockResolvedValue([
      { code: '002', name: 'BCP', shortName: 'BCP' },
    ]),
    getTppsRate: () => 0.75,
  },
}));

vi.mock('../../../../src/modules/customs/hooks/useExchangeRate', () => ({
  useExchangeRate: () => ({ rate: 3.78, source: 'SUNAT', isLoading: false }),
}));

describe('Sección 4 — Despacho y Declaración Aduanera (DAM / DUA)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('normalizeDeclarationRecord desenvuelve la respuesta del wizard { declaration, taxBreakdown, settlements } y calcula deuda CDA real', () => {
    const normalized = normalizeDeclarationRecord({
      declaration: {
        id: 'decl-99',
        companyId: 'comp-1',
        shipmentId: 'ship-uuid-1',
        duaNumber: '118-2026-10-123456',
        customsAgencyCode: '118',
        dispatchMode: '00',
        channel: 'VERDE',
        transportDocNumber: 'GUIAPRUEBA02',
        fobValueUsd: 538,
        freightValueUsd: 120,
        insuranceValueUsd: 4.04,
        cifValueUsd: 662.04,
        exchangeRate: 3.78,
        cifValuePen: 2502.51,
        adValoremAmountPen: 0,
        igvIpmAmountPen: 450.45,
        perceptionAmountPen: 103.35,
        totalCustomsTaxesPen: 553.8,
        items: [],
      },
      settlements: [
        { id: 's1', amount_pen: 450.45, status: 'PENDIENTE', cda_number: '118260010001' },
        { id: 's2', amount_pen: 103.35, status: 'PENDIENTE', cda_number: '118260026001' },
      ],
    });

    expect(normalized.dua_number).toBe('118-2026-10-123456');
    expect(normalized.dispatch_mode).toBe('00');
    expect(normalized.transport_doc_number).toBe('GUIAPRUEBA02');
    expect(normalized.total_igv_pen).toBeGreaterThan(0);
    expect(normalized.total_perception_pen).toBe(103.35);
    expect(normalized.pending_debt_pen).toBe(553.8);
  });

  it('DeclarationsListPage muestra bandeja de expedientes arribados pendientes, código EXP real y CTA de pago CDA cuando hay deuda', async () => {
    mockGetDeclarations.mockResolvedValue([
      {
        id: 'decl-1',
        company_id: 'comp-1',
        shipment_id: 'ship-old',
        shipment_number: 'EXP-2026-0001',
        dua_number: '118-2026-10-870965',
        customs_code: '118',
        declaration_year: 2026,
        regime_code: '10',
        correlative_number: '870965',
        numeration_date: '2026-12-09T12:00:00Z',
        dispatch_mode: '10',
        channel: 'VERDE',
        transport_doc_number: 'COSU998811',
        fob_total_usd: 8000,
        freight_total_usd: 900,
        insurance_total_usd: 130,
        cif_total_usd: 9030,
        exchange_rate: 3.8,
        cif_total_pen: 34314,
        total_ad_valorem_pen: 0,
        total_igv_pen: 5490.24,
        total_ipm_pen: 686.28,
        total_perception_pen: 1417.17,
        pending_debt_pen: 7593.69,
        has_article_160_guarantee: false,
        version: 1,
        created_at: '2026-12-09T12:00:00Z',
        supplier_name: 'Foshan Nanhai Ceramics Co.',
        series: [
          {
            series_order: 1,
            product_code: 'CER-01',
            hs_code: '6907210000',
            commercial_description: 'Porcelanato esmaltado 60x60',
            physical_quantity: 100,
            physical_unit: 'MTK',
            net_weight_kg: 1200,
            gross_weight_kg: 1250,
            fob_usd: 8000,
            ad_valorem_rate: 0,
          },
        ],
      },
    ]);

    mockGetShipments.mockResolvedValue([
      {
        id: 'ship-arrived-4',
        company_id: 'comp-1',
        shipment_number: 'EXP-2026-0004',
        supplier_id: 'sup-1',
        supplier_name: 'Silicon Valley Components Inc.',
        incoterm: 'FOB',
        currency_code: 'USD',
        transport_mode: 'MARITIMO',
        origin_country_code: 'US',
        destination_customs: '118',
        transport_doc_number: 'GUIAPRUEBA02',
        customs_broker_id: 'broker-1',
        broker_name: 'DHL EXPRESS ADUANAS PERU S.A.C.',
        status: 'ARRIBADO',
        is_observed: false,
        declarations_count: 0,
        created_at: '2026-12-09',
        updated_at: '2026-12-09',
      },
    ]);

    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/customs/declarations']}>
          <Routes>
            <Route path="/customs/declarations" element={<DeclarationsListPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    // Expediente pendiente de DAM en cola (sin botón duplicado en cabecera)
    expect(await screen.findByText(/Expedientes Arribados Listos para Numerar DAM/i)).toBeInTheDocument();
    expect(screen.getByText('EXP-2026-0004')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Numerar DAM$/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /\+ Numerar DAM \(desde Expediente\)/i })).toBeNull();

    // Datos reales en tabla (sin textos ficticios hardcoded)
    expect(screen.queryByText(/Proveedor Registrado/i)).toBeNull();
    expect(screen.queryByText(/Mercancía importada/i)).toBeNull();
    expect(screen.queryByText(/Anticipado 01/i)).toBeNull();
    expect(screen.getByText('Anticipado (10)')).toBeInTheDocument();
    expect(screen.getByText('Foshan Nanhai Ceramics Co.')).toBeInTheDocument();
    expect(screen.getByText(/Porcelanato esmaltado 60x60/i)).toBeInTheDocument();

    // Como tiene pending_debt_pen > 0, muestra Pagar Tributos CDA en la fila
    expect(screen.getByRole('button', { name: /Pagar Tributos CDA/i })).toBeInTheDocument();
  });

  it('DeclarationsListPage muestra Asignar Canal para DAM PENDIENTE y Paso 5 para CON_LEVANTE', async () => {
    mockGetShipments.mockResolvedValue([]);
    mockGetDeclarations.mockResolvedValue([
      {
        id: 'decl-pending-ch',
        company_id: 'comp-1',
        shipment_id: 'ship-2',
        shipment_number: 'EXP-2026-0002',
        shipment_status: 'EN_DESPACHO',
        dua_number: '118-2026-10-004201',
        customs_code: '118',
        declaration_year: 2026,
        regime_code: '10',
        correlative_number: '004201',
        numeration_date: '2026-12-10T10:00:00Z',
        dispatch_mode: '00',
        channel: 'PENDIENTE',
        transport_doc_number: 'GUIAPRUEBA02',
        fob_total_usd: 538,
        freight_total_usd: 120,
        insurance_total_usd: 15,
        cif_total_usd: 673,
        exchange_rate: 3.82,
        cif_total_pen: 2570.86,
        total_ad_valorem_pen: 0,
        total_igv_pen: 411.34,
        total_ipm_pen: 51.42,
        total_perception_pen: 106.18,
        pending_debt_pen: 568.94,
        has_article_160_guarantee: false,
        version: 1,
        created_at: '2026-12-10T10:00:00Z',
        supplier_name: 'Silicon Valley Components Inc.',
        series: [],
      },
      {
        id: 'decl-released',
        company_id: 'comp-1',
        shipment_id: 'ship-3',
        shipment_number: 'EXP-2026-0003',
        shipment_status: 'CON_LEVANTE',
        dua_number: '118-2026-10-004202',
        customs_code: '118',
        declaration_year: 2026,
        regime_code: '10',
        correlative_number: '004202',
        numeration_date: '2026-12-09T10:00:00Z',
        dispatch_mode: '10',
        channel: 'VERDE',
        transport_doc_number: 'COSU1234',
        fob_total_usd: 1000,
        freight_total_usd: 100,
        insurance_total_usd: 10,
        cif_total_usd: 1110,
        exchange_rate: 3.82,
        cif_total_pen: 4240.2,
        total_ad_valorem_pen: 0,
        total_igv_pen: 678.43,
        total_ipm_pen: 84.8,
        total_perception_pen: 175.12,
        total_customs_taxes_pen: 938.35,
        pending_debt_pen: 0,
        has_article_160_guarantee: false,
        version: 1,
        created_at: '2026-12-09T10:00:00Z',
        supplier_name: 'Tech Export Corp',
        series: [],
      },
    ]);

    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/customs/declarations']}>
          <Routes>
            <Route path="/customs/declarations" element={<DeclarationsListPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(await screen.findByText('118-2026-10-004201')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Asignar Canal/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Paso 5: Recojo/i })).toBeInTheDocument();
  });

  it('CustomsLiquidationPage filtra por ?declarationId, evita S/ NaN con Decimals string y muestra EN CXP COMPRAS', async () => {
    mockGetSettlementsByDeclaration.mockResolvedValue([
      {
        id: 'set-1',
        declaration_id: 'decl-filter-1',
        settlement_type: 'TIPO_0010_DECLARACION',
        settlement_number: '11826001000001',
        tax_code: '0001',
        amount_usd: '96.84' as unknown as number,
        amount_pen: '369.93' as unknown as number,
        due_date: '2026-12-25T00:00:00Z',
        status: 'GENERADA',
        cda_number: '11826001000001',
        declaration: {
          id: 'decl-filter-1',
          dua_number: '118-2026-10-004201',
          channel: 'VERDE',
          shipment_id: 'ship-2',
        },
      },
      {
        id: 'set-2',
        declaration_id: 'decl-filter-1',
        settlement_type: 'TIPO_0026_MAYOR_VALOR',
        settlement_number: '11826002600001',
        tax_code: '0096',
        amount_usd: '22.22' as unknown as number,
        amount_pen: '84.88' as unknown as number,
        due_date: '2026-12-25T00:00:00Z',
        status: 'GARANTIZADA',
        bank_operation_number: 'CXP-CDA-1234',
        cda_number: '11826002600001',
        declaration: {
          id: 'decl-filter-1',
          dua_number: '118-2026-10-004201',
          channel: 'VERDE',
          shipment_id: 'ship-2',
        },
      },
    ]);

    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/customs/settlements?declarationId=decl-filter-1']}>
          <Routes>
            <Route path="/customs/settlements" element={<CustomsLiquidationPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(await screen.findByText('2 documento(s)')).toBeInTheDocument();
    expect(screen.queryByText(/NaN/i)).toBeNull();
    expect(screen.getByText(/454\.81/)).toBeInTheDocument();
    expect(screen.getByText('EN CXP COMPRAS')).toBeInTheDocument();
    expect(screen.getByText(/Mostrando liquidaciones CDA vinculadas a la DAM seleccionada/i)).toBeInTheDocument();
    expect(screen.getAllByText('118-2026-10-004201').length).toBeGreaterThan(0);
    expect(mockGetSettlementsByDeclaration).toHaveBeenCalledWith('decl-filter-1');
  });

  it('DuaRegistrationWizardPage precarga B/L, manifiesto e ítems reales desde ?shipmentId y valida pasos antes de avanzar', async () => {
    mockGetShipmentById.mockResolvedValue({
      id: 'ship-arrived-4',
      shipment_number: 'EXP-2026-0004',
      destination_customs: '118',
      status: 'ARRIBADO',
      supplier_name: 'Silicon Valley Components Inc.',
      broker_name: 'DHL EXPRESS ADUANAS PERU S.A.C.',
      documents: [{ document_type: 'TRA', document_number: 'GUIAPRUEBA02' }],
      events: [{ event_type: 'LLEGADA_MEDIO_TRANSPORTE', reference_code: 'MAN-2026-4581' }],
      orders: [
        {
          id: 'ord-1',
          order_number: 'OC-PRUEBA-02',
          total_fob: 538,
          estimated_freight: 120,
          estimated_insurance: 15,
          items: [
            {
              product_code: 'COMP-01',
              description: 'Microcontroladores ARM Cortex M4',
              hs_code: '8542310000',
              quantity: 100,
              unit_price_fob: 5.38,
              total_fob: 538,
              unit_code: 'NIU',
            },
          ],
        },
      ],
    });

    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/customs/declarations/new?shipmentId=ship-arrived-4']}>
          <Routes>
            <Route path="/customs/declarations/new" element={<DuaRegistrationWizardPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    // Contexto visible del expediente
    expect(await screen.findByText('EXP-2026-0004')).toBeInTheDocument();
    expect(screen.getByText(/Silicon Valley Components Inc\./i)).toBeInTheDocument();
    expect(screen.getByText(/DHL EXPRESS ADUANAS PERU S\.A\.C\./i)).toBeInTheDocument();

    // B/L y manifiesto reales heredados (B/L en solo lectura)
    const transportInput = screen.getByLabelText(/N° Documento de Transporte/i) as HTMLInputElement;
    expect(transportInput.value).toBe('GUIAPRUEBA02');
    expect(transportInput).toBeDisabled();
    const manifestInput = screen.getByLabelText(/N° de Manifiesto de Carga/i) as HTMLInputElement;
    expect(manifestInput.value).toBe('MAN-2026-4581');

    // En expediente ARRIBADO sugiere Diferido (00)
    const dispatchSelect = screen.getByLabelText(/Modalidad de Despacho/i) as HTMLSelectElement;
    expect(dispatchSelect.value).toBe('00');

    // Borrar Tipo de Cambio muestra input vacío (sin 3.82 falso) y bloquea avance
    const tcInput = screen.getByLabelText(/Tipo de Cambio SBS/i) as HTMLInputElement;
    fireEvent.change(tcInput, { target: { value: '' } });
    expect(tcInput.value).toBe('');
    fireEvent.click(screen.getByRole('button', { name: /Siguiente Paso/i }));
    expect(await screen.findByText(/El Tipo de Cambio SBS debe ser mayor a 0/i)).toBeInTheDocument();

    // Restaurar TC válido, avanza a Paso 2 (series sincronizadas sin botón de agregar fila ficticia)
    fireEvent.change(tcInput, { target: { value: '3.82' } });
    fireEvent.click(screen.getByRole('button', { name: /Siguiente Paso/i }));
    expect(await screen.findByDisplayValue(/Microcontroladores ARM Cortex M4/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Agregar Serie Arancelaria/i })).toBeNull();

    // Avanza a Paso 3 y Paso 4 (un solo botón de confirmación final sin duplicado)
    fireEvent.click(screen.getByRole('button', { name: /Siguiente Paso/i }));
    expect(await screen.findByText(/Total Tributos CDA \(PEN\)/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Siguiente Paso/i }));
    expect(await screen.findByRole('button', { name: /Confirmar y Numerar DAM/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Transmitir y Numerar DAM/i })).toBeNull();
  });
});
