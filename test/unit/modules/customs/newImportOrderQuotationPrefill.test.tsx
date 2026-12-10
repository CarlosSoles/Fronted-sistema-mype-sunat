import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NewImportOrderModal } from '@/modules/customs/components/NewImportOrderModal';
import { importOrdersApi } from '@/modules/customs/services/importOrdersApi';
import { masterDataApi } from '@/modules/customs/services/masterDataApi';
import type { ImportQuotationRecord } from '@/modules/customs/services/importQuotationsApi';

vi.mock('@/modules/customs/services/importOrdersApi', () => ({
  importOrdersApi: {
    createOrder: vi.fn().mockResolvedValue({
      id: 'ord-10',
      orderNumber: 'OC-2026-0010',
      supplierName: 'Silicon Valley Components Inc.',
    }),
  },
}));

vi.mock('@/modules/customs/services/masterDataApi', () => ({
  masterDataApi: {
    getPartners: vi.fn().mockResolvedValue([
      {
        id: 'sup-1',
        company_id: 'c1',
        doc_type: '0',
        doc_number: 'TAX-US-9988',
        legal_name: 'Silicon Valley Components Inc.',
        country_code: 'US',
        address: '450 Tech Way, San Jose',
        email: 'sales@silicon.us',
        phone: '+1 408 555 0100',
        roles: ['PROVEEDOR'],
        is_active: true,
      },
    ]),
    getPartner: vi.fn().mockResolvedValue({
      id: 'sup-1',
      bank_accounts: [
        {
          id: 'b1',
          bank_name: 'Silicon Bank',
          swift: 'SILVUS33',
          iban: 'US88001122',
          is_default: true,
        },
      ],
    }),
    getIncoterms: vi.fn().mockResolvedValue([
      { code: 'FOB', name: 'Free On Board', is_active: true },
    ]),
    getCurrencies: vi.fn().mockResolvedValue([
      { code: 'USD', name: 'Dólar', is_active: true },
    ]),
    getCountries: vi.fn().mockResolvedValue([
      { code: 'US', name: 'Estados Unidos', status: 'ACTIVO' },
    ]),
    getPorts: vi.fn().mockResolvedValue([
      { code: 'USLAX', name: 'Puerto de Los Angeles / Long Beach', country_code: 'US', type: 'ORIGEN', status: 'ACTIVO' },
      { code: 'PECLL', name: 'Puerto del Callao (Marítimo)', country_code: 'PE', type: 'DESTINO', status: 'ACTIVO' },
    ]),
  },
}));

vi.mock('@/modules/inventory/services/inventoryApi', () => ({
  inventoryApi: {
    getStockBalances: vi.fn().mockResolvedValue({ balances: [] }),
  },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const acceptedQuotation: ImportQuotationRecord = {
  id: 'q-acc-1',
  companyId: 'c1',
  quotationNumber: 'COT-2026-0001',
  title: 'Pintura Esmalte Sintético',
  targetIncoterm: 'FOB',
  targetCurrency: 'USD',
  status: 'ADJUDICADA',
  awardedProformaId: 'p-win-1',
  awardReason: 'Menor tiempo de tránsito y respaldo técnico',
  proformasCount: 1,
  order: null,
  items: [],
  proformas: [
    {
      id: 'p-win-1',
      supplierId: 'sup-1',
      supplierName: 'Silicon Valley Components Inc.',
      supplierCountry: 'US',
      proformaNumber: 'PI-2026-904',
      incoterm: 'FOB',
      originPort: 'Puerto de Los Angeles / Long Beach',
      currencyCode: 'USD',
      totalFob: 340,
      estimatedFreight: 120,
      estimatedInsurance: 15,
      totalCif: 475,
      leadTimeDays: 28,
      paymentTerms: '30% adelanto + 70% contra BL',
      status: 'GANADORA',
      notes: 'Empaque paletizado',
      hasDocument: true,
      documentName: 'proforma-us-904.pdf',
      documentMimeType: 'application/pdf',
      documentSizeBytes: 1024,
      createdAt: '2026-12-09T00:00:00Z',
      items: [
        {
          id: 'pi-1',
          sku: 'PIN-ANY-01',
          description: 'Pintura Esmalte Sintético Maestro Galón',
          quantity: 80,
          unitPrice: 4.25,
          totalFob: 340,
          unitCode: 'GLI',
          hsCode: '3208100000',
        },
      ],
    },
  ],
  createdAt: '2026-12-09T00:00:00Z',
  updatedAt: '2026-12-09T00:00:00Z',
};

describe('NewImportOrderModal: precarga desde Oferta Aceptada (Apartado 1)', () => {
  it('autocompleta proveedor, términos, documento heredado e ítems y envía quotationId al registrar', async () => {
    const onSuccess = vi.fn();
    render(
      <NewImportOrderModal
        isOpen
        onClose={vi.fn()}
        onSuccess={onSuccess}
        initialQuotation={acceptedQuotation}
        pendingQuotations={[acceptedQuotation]}
      />,
    );

    expect(await screen.findByText(/Precargado desde Cotización COT-2026-0001/i)).toBeTruthy();
    expect(screen.getByDisplayValue('Silicon Valley Components Inc.')).toBeTruthy();
    expect(screen.getByDisplayValue('PI-2026-904')).toBeTruthy();
    expect(screen.getByText(/Heredado de Apartado 1: proforma-us-904\.pdf/i)).toBeTruthy();

    await waitFor(() => expect(masterDataApi.getPartner).toHaveBeenCalledWith('sup-1'));
    expect(screen.getByDisplayValue('TAX-US-9988')).toBeTruthy();
    expect(screen.getByDisplayValue('120')).toBeTruthy();
    expect(screen.getByDisplayValue('15')).toBeTruthy();

    expect(screen.getByText(/USD 340\.00/)).toBeTruthy();
    expect(screen.getByText(/USD 475\.00/)).toBeTruthy();

    // Verificar pestaña 2: ítems heredados en solo lectura, sin agregar/eliminar fila
    fireEvent.click(screen.getByRole('button', { name: /2\. Mercancías y Precios/i }));
    expect(screen.queryByRole('button', { name: /Agregar Fila/i })).toBeNull();
    expect(screen.queryByPlaceholderText(/Buscar SKU del catálogo/i)).toBeNull();
    expect(screen.queryByTitle('Eliminar fila')).toBeNull();

    expect((screen.getByLabelText('SKU ítem 1') as HTMLInputElement).readOnly).toBe(true);
    expect((screen.getByDisplayValue('Pintura Esmalte Sintético Maestro Galón') as HTMLInputElement).readOnly).toBe(true);
    expect((screen.getByDisplayValue('80') as HTMLInputElement).readOnly).toBe(true);
    expect((screen.getByDisplayValue('4.25') as HTMLInputElement).readOnly).toBe(true);
    expect((screen.getByLabelText('Partida SPN ítem 1') as HTMLInputElement).value).toBe('3208100000');

    fireEvent.submit(
      screen.getByRole('button', { name: /Registrar Pedido al Exterior/i }).closest('form')!,
    );

    await waitFor(() =>
      expect(importOrdersApi.createOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          quotationId: 'q-acc-1',
          supplierId: 'sup-1',
          supplierName: 'Silicon Valley Components Inc.',
          proformaNumber: 'PI-2026-904',
          estimatedFreight: 120,
          estimatedInsurance: 15,
          documentUrl: '/customs/quotations/q-acc-1/proformas/p-win-1/document',
          documentFileName: 'proforma-us-904.pdf',
          items: [
            expect.objectContaining({
              productCode: 'PIN-ANY-01',
              hsCode: '3208100000',
              quantity: 80,
              unitPriceFob: 4.25,
            }),
          ],
        }),
      ),
    );
    expect(onSuccess).toHaveBeenCalledWith(
      expect.objectContaining({ orderNumber: 'OC-2026-0010' }),
    );
  });

  it('aplica validaciones coherentes de campos y lectura local en DataURL en Pedidos al Exterior', async () => {
    render(
      <NewImportOrderModal
        isOpen
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        initialQuotation={acceptedQuotation}
        pendingQuotations={[acceptedQuotation]}
      />,
    );

    expect(await screen.findByText(/Precargado desde Cotización COT-2026-0001/i)).toBeTruthy();

    // Cabecera comercial bloqueada cuando proviene de cotización
    expect((screen.getByDisplayValue('Silicon Valley Components Inc.') as HTMLInputElement).readOnly).toBe(true);
    expect((screen.getByDisplayValue('PI-2026-904') as HTMLInputElement).readOnly).toBe(true);

    // Email inválido
    const emailInput = screen.getByPlaceholderText('sales@shenzhen-tech.cn');
    fireEvent.change(emailInput, { target: { value: 'correo-invalido' } });
    fireEvent.submit(
      screen.getByRole('button', { name: /Registrar Pedido al Exterior/i }).closest('form')!,
    );
    expect(await screen.findByText(/email de contacto comercial no tiene un formato válido/i)).toBeTruthy();

    // Restaurar email válido pero probar incoherencia Aéreo + puerto marítimo
    fireEvent.change(emailInput, { target: { value: 'sales@silicon.us' } });
    const transportSelect = screen.getByDisplayValue('Marítimo');
    fireEvent.change(transportSelect, { target: { value: 'AEREO' } });
    fireEvent.submit(
      screen.getByRole('button', { name: /Registrar Pedido al Exterior/i }).closest('form')!,
    );
    expect(await screen.findByText(/transporte Aéreo no puede asociarse a un puerto marítimo/i)).toBeTruthy();

    // Rechaza archivo local con extensión/MIME inválido
    const fileInput = document.getElementById('order-doc-file') as HTMLInputElement;
    const badFile = new File(['abc'], 'virus.exe', { type: 'application/x-msdownload' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    expect(await screen.findByText(/Formato de documento no válido/i)).toBeTruthy();
  });
});
