import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import CustomsDashboardPage from '../../../../src/modules/customs/pages/CustomsDashboardPage';

const mockUseShipments = vi.fn();
const mockUseCustomsSettlements = vi.fn();
const mockUseImportQuotations = vi.fn();
const mockGetDeclarations = vi.fn();
const mockListOrders = vi.fn();

vi.mock('../../../../src/modules/customs/hooks/useShipments', () => ({
  useShipments: () => mockUseShipments(),
}));

vi.mock('../../../../src/modules/customs/hooks/useCustomsSettlements', () => ({
  useCustomsSettlements: () => mockUseCustomsSettlements(),
}));

vi.mock('../../../../src/modules/customs/hooks/useExchangeRate', () => ({
  useExchangeRate: () => ({ rate: 3.82, isLoading: false }),
}));

vi.mock('../../../../src/modules/customs/hooks/useImportQuotations', () => ({
  useImportQuotations: () => mockUseImportQuotations(),
}));

vi.mock('../../../../src/modules/customs/services/customsDeclarationsApi', () => ({
  customsDeclarationsApi: {
    getDeclarations: () => mockGetDeclarations(),
  },
}));

vi.mock('../../../../src/modules/customs/services/importOrdersApi', () => ({
  importOrdersApi: {
    listOrders: () => mockListOrders(),
  },
}));

describe('Panel General de Importaciones — Métricas Reales y Semáforo SUNAT', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseShipments.mockReturnValue({
      shipments: [
        {
          id: 'ship-costeado',
          shipment_number: 'EXP-2026-0004',
          incoterm: 'FOB',
          status: 'COSTEADO',
          supplier_name: 'Silicon Valley Components Inc.',
          eta_date: '2026-12-09',
        },
        {
          id: 'ship-arribado',
          shipment_number: 'EXP-2026-0007',
          incoterm: 'FOB',
          status: 'ARRIBADO',
          supplier_name: 'Foshan Nanhai Ceramics Co., Ltd.',
          eta_date: '2026-11-19',
        },
      ],
    });
    mockUseCustomsSettlements.mockReturnValue({
      settlements: [
        {
          id: 'cda-1',
          declaration_id: 'decl-2',
          cda_number: '11826001099999',
          settlement_type: 'TRIBUTOS',
          tax_code: '0010',
          amount_pen: 450.5,
          due_date: new Date(Date.now() + 86400000 * 3).toISOString(),
          status: 'GENERADA',
          bank_operation_number: 'CXP-CDA-1234',
        },
      ],
    });
    mockUseImportQuotations.mockReturnValue({
      data: {
        items: [
          { id: 'q1', status: 'ABIERTA' },
          { id: 'q2', status: 'ADJUDICADA' },
        ],
      },
    });
    mockGetDeclarations.mockResolvedValue([
      {
        id: 'decl-1',
        shipment_id: 'ship-costeado',
        dua_number: '118-2026-10-822383',
        channel: 'VERDE',
        cif_total_usd: 1000,
        cif_total_pen: 3820,
      },
      {
        id: 'decl-2',
        shipment_id: 'ship-other',
        dua_number: '118-2026-10-870965',
        channel: 'VERDE',
        cif_total_usd: 2000,
        cif_total_pen: 7640.5,
      },
      {
        id: 'decl-3',
        shipment_id: 'ship-red',
        dua_number: '118-2026-10-001234',
        channel: 'ROJO',
        cif_total_usd: 500,
        cif_total_pen: 1910,
      },
    ]);
    mockListOrders.mockResolvedValue({
      items: [
        { id: 'o1', status: 'ARRIBADA', totalFob: 2000 },
        { id: 'o2', status: 'COSTEADA', totalFob: 538 },
      ],
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('muestra canales SUNAT reales, excluye COSTEADO de Embarques en Curso, redondea PEN a 2 decimales y genera alertas reales', async () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <CustomsDashboardPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    // Canales SUNAT reales: 2 Verde, 0 Naranja, 1 Rojo (ya NO hardcoded 1 Verde / 1 Naranja / 0 Rojo)
    expect(await screen.findByText(/2 Verde/)).toBeInTheDocument();
    expect(screen.getByText(/0 Naranja/)).toBeInTheDocument();
    expect(screen.getByText(/1 Rojo/)).toBeInTheDocument();

    // CIF con 2 decimales exactos en PEN (3820 + 7640.5 + 1910 = 13,370.50)
    expect(screen.getByText(/\$3,500\.00/)).toBeInTheDocument();
    expect(screen.getByText(/≈ S\/ 13,370\.50/)).toBeInTheDocument();

    // Embarques en curso = 1 (solo EXP-2026-0007 ARRIBADO), 1 nacionalizado en Kardex
    expect(screen.getByText('1 nacionalizado en Kardex')).toBeInTheDocument();
    expect(screen.getByText('1 Mesa activa')).toBeInTheDocument();
    expect(screen.getByText('1 Pedido en curso')).toBeInTheDocument();
    expect(screen.getByText('1 en Kardex · Al día')).toBeInTheDocument();

    // Badge correcto para COSTEADO (no fallback crudo "COSTEADO")
    expect(screen.getByText(/Paso 5 de 5 · Costeado \/ En Kardex/)).toBeInTheDocument();

    // Alertas reales (no DEFAULT_ALERTS falsas de 15/5/25 días)
    expect(screen.queryByText(/Regularización Despacho Anticipado/)).toBeNull();
    expect(
      screen.getByText(/Embarque arribado pendiente de numerar DAM \(EXP-2026-0007\)/)
    ).toBeInTheDocument();
    expect(screen.getByText(/Liquidación CDA 11826001099999/)).toBeInTheDocument();
  });

  it('muestra estado verde "Sin alertas críticas" cuando todos los expedientes están al día y sin CDA pendiente', async () => {
    mockUseShipments.mockReturnValue({
      shipments: [
        {
          id: 'ship-1',
          shipment_number: 'EXP-2026-0004',
          incoterm: 'FOB',
          status: 'COSTEADO',
          supplier_name: 'Silicon Valley Components Inc.',
        },
      ],
    });
    mockUseCustomsSettlements.mockReturnValue({ settlements: [] });
    mockGetDeclarations.mockResolvedValue([]);
    mockListOrders.mockResolvedValue({ items: [] });

    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <CustomsDashboardPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(
      await screen.findByText(/Sin alertas críticas ni vencimientos próximos ante SUNAT/)
    ).toBeInTheDocument();
  });
});
