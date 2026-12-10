import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { QuotationComparisonMatrix } from '@/modules/customs/components/QuotationComparisonMatrix';
import {
  importQuotationsApi,
  type ImportQuotationRecord,
} from '@/modules/customs/services/importQuotationsApi';

vi.mock('@/modules/customs/services/importQuotationsApi', () => ({
  importQuotationsApi: {
    awardProforma: vi.fn().mockResolvedValue({
      quotationId: 'q-1',
      awardedProformaId: 'p-1',
      awardReason: 'Entrega más rápida y pago flexible',
      pendingOrderRegistration: true,
      generatedOrder: null,
    }),
    deleteProforma: vi.fn(),
    getProformaDocumentBlob: vi.fn().mockResolvedValue(new Blob(['pdf'])),
  },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const quotationFixture: ImportQuotationRecord = {
  id: 'q-1',
  companyId: 'comp-1',
  quotationNumber: 'COT-2026-0001',
  title: 'Pintura Esmalte Sintético',
  targetIncoterm: 'FOB',
  targetCurrency: 'USD',
  status: 'EN_NEGOCIACION',
  proformasCount: 1,
  items: [
    {
      sku: 'PIN-ANY-01',
      description: 'Pintura Esmalte Sintético',
      quantity: 100,
      targetPrice: 3.58,
      unitCode: 'GLI',
      hsCode: '3208100000',
    },
  ],
  proformas: [
    {
      id: 'p-1',
      supplierId: 'sup-1',
      supplierName: 'Silicon Valley Components Inc.',
      supplierCountry: 'US',
      proformaNumber: 'PI-001',
      incoterm: 'FOB',
      originPort: 'Los Angeles',
      currencyCode: 'USD',
      totalFob: 356,
      estimatedFreight: 120,
      estimatedInsurance: 12,
      totalCif: 488,
      leadTimeDays: 28,
      paymentTerms: '30% adelanto + 70% contra BL',
      status: 'EN_EVALUACION',
      notes: 'Entrega inmediata',
      hasDocument: true,
      documentName: 'pi-silicon.pdf',
      documentMimeType: 'application/pdf',
      documentSizeBytes: 2048,
      createdAt: '2026-12-08T00:00:00Z',
      items: [
        {
          id: 'item-1',
          sku: 'PIN-ANY-01',
          description: 'Pintura Esmalte Sintético',
          quantity: 100,
          unitPrice: 3.56,
          totalFob: 356,
          unitCode: 'GLI',
          hsCode: '3208100000',
        },
      ],
    },
  ],
  createdAt: '2026-12-08T00:00:00Z',
  updatedAt: '2026-12-08T00:00:00Z',
};

describe('QuotationComparisonMatrix: aceptar oferta, motivo obligatorio y edición', () => {
  it('muestra "Aceptar oferta", "Editar", documento adjunto y exige motivo de máx. 250 caracteres', async () => {
    const onEditProforma = vi.fn();
    const onOfferAccepted = vi.fn();
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });

    render(
      <QueryClientProvider client={qc}>
        <QuotationComparisonMatrix
          quotation={quotationFixture}
          onOpenAddProforma={vi.fn()}
          onEditProforma={onEditProforma}
          onOfferAccepted={onOfferAccepted}
        />
      </QueryClientProvider>,
    );

    expect(screen.queryByText(/Adjudicar y Comprar/i)).toBeNull();
    expect(screen.queryByText(/Mejor Precio/i)).toBeNull();
    expect(screen.getByText(/Ver documento: pi-silicon\.pdf/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Editar/i }));
    expect(onEditProforma).toHaveBeenCalledWith(quotationFixture.proformas[0]);

    fireEvent.click(screen.getByRole('button', { name: /Aceptar oferta/i }));
    expect(
      await screen.findByText(/¿Estás seguro de aceptar la oferta de/i),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sí' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Sí' }));
    expect(await screen.findByText(/Se acepta la oferta de/i)).toBeTruthy();

    const reasonBox = screen.getByLabelText('Motivo de elección de la oferta') as HTMLTextAreaElement;
    expect(reasonBox.maxLength).toBe(250);

    fireEvent.change(reasonBox, { target: { value: '   ' } });
    fireEvent.submit(screen.getByRole('button', { name: /Confirmar Aceptación/i }).closest('form')!);
    expect(
      await screen.findByText(/Debes escribir el motivo de tu elección/i),
    ).toBeTruthy();
    expect(importQuotationsApi.awardProforma).not.toHaveBeenCalled();

    fireEvent.change(reasonBox, { target: { value: 'A'.repeat(280) } });
    expect(reasonBox.value).toHaveLength(250);
    expect(screen.getByText('250/250')).toBeTruthy();

    fireEvent.change(reasonBox, { target: { value: 'Entrega más rápida y pago flexible' } });
    fireEvent.submit(screen.getByRole('button', { name: /Confirmar Aceptación/i }).closest('form')!);

    await waitFor(() =>
      expect(importQuotationsApi.awardProforma).toHaveBeenCalledWith(
        'q-1',
        'p-1',
        'Entrega más rápida y pago flexible',
      ),
    );
    expect(onOfferAccepted).toHaveBeenCalledWith(
      expect.objectContaining({
        quotationId: 'q-1',
        supplierName: 'Silicon Valley Components Inc.',
        orderNumber: null,
        reason: 'Entrega más rápida y pago flexible',
      }),
    );
  });
});
