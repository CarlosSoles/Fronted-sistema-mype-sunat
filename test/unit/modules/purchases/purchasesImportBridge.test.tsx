import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import PurchasesPage from '@/modules/purchases/pages/PurchasesPage';
import { purchasesApi } from '@/modules/purchases/services/purchasesApi';

vi.mock('@/modules/purchases/services/purchasesApi', () => ({
  purchasesApi: {
    listPurchases: vi.fn().mockResolvedValue({
      total: 1,
      items: [
        {
          id: 'imp-order-1',
          purchaseNumber: 'OC-2026-0012',
          supplierDocNumber: 'US942857193',
          supplierName: 'Silicon Valley Components Inc.',
          documentTypeCode: '00',
          documentSerial: 'IMP',
          documentNumber: 'PIN-001-02',
          issueDate: '2026-12-09T00:00:00Z',
          warehouseCode: 'PUERTO DEL CALLAO (MARÍTIMO)',
          currencyCode: 'USD',
          netAmount: 356,
          igvAmount: 0,
          totalAmount: 538,
          paidAmount: 0,
          pendingAmount: 538,
          status: 'PENDIENTE_COMPRA',
          receptionStatus: 'PENDIENTE',
          isImportOrder: true,
          importOrderStatus: 'PENDIENTE_COMPRA',
          incoterm: 'FOB',
          proformaNumber: 'PIN-001-02',
          quotationNumber: 'COT-2026-0003',
          awardReason: 'Mejor precio y respaldo',
          supplierBankName: 'JPMorgan Chase Bank',
          supplierBankSwift: 'CHASUS33',
          supplierBankAccount: 'CHASE-US-123456789',
          supplierBankCurrency: 'USD',
          itemsCount: 1,
          items: [
            {
              id: 'it-1',
              sku: 'PIN-ANY-01',
              description: 'Pintura Esmalte',
              quantity: 100,
              unitCost: 3.56,
              subtotal: 356,
              igvAmount: 0,
              totalAmount: 356,
            },
          ],
        },
      ],
    }),
    confirmImportPurchase: vi.fn().mockResolvedValue({
      id: 'imp-order-1',
      importOrderStatus: 'APROBADA',
      status: 'PAGADA',
      amount: 538,
      paidAmount: 538,
      balance: 0,
      purchaseDocNumber: 'SWIFT-2026-88',
    }),
    payPurchase: vi.fn(),
    listPayments: vi.fn().mockResolvedValue([]),
    cancelPurchase: vi.fn(),
    receivePurchase: vi.fn(),
    createCreditNote: vi.fn(),
  },
}));

vi.mock('@/modules/accounting/services/accountingApi', () => ({
  accountingApi: {
    getTreasuryAccounts: vi.fn().mockResolvedValue([
      {
        id: 't-usd-1',
        code: '1041',
        name: 'BCP Cuenta Corriente USD',
        kind: 'BANCO',
        currency: 'USD',
        bankCode: '002',
        bankName: 'Banco de Crédito del Perú (BCP)',
        accountNumber: '191-9988776-1-00',
        isActive: true,
      },
    ]),
  },
}));

vi.mock('@/modules/customs/services/catalogsApi', () => ({
  catalogsApi: {
    getAuthorizedBanks: vi.fn().mockResolvedValue([
      { code: '002', name: 'Banco de Crédito del Perú (BCP)' },
    ]),
  },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('PurchasesPage: bandeja y confirmación de Pedidos al Exterior', () => {
  it('muestra pedidos PENDIENTE_COMPRA recibidos desde Importaciones sin botón de creación duplicado y permite confirmar compra', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={qc}>
        <PurchasesPage />
      </QueryClientProvider>,
    );

    expect((await screen.findAllByText('OC-2026-0012')).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('POR COMPRAR')).toBeTruthy();

    // No debe mostrar botón duplicado de crear pedido al exterior ni botones locales en filas EXTERIOR
    expect(screen.queryByRole('button', { name: /\+ Registrar Pedido al Exterior/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Recibir$/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Nota crédito/i })).toBeNull();

    // Abrir modal Confirmar Compra
    fireEvent.click(screen.getByRole('button', { name: /Confirmar Compra/i }));

    expect(await screen.findByText(/Confirmar Compra al Exterior · OC-2026-0012/i)).toBeTruthy();
    expect(screen.getByText(/JPMorgan Chase Bank · SWIFT: CHASUS33 · Cta: CHASE-US-123456789/i)).toBeTruthy();

    const refInput = screen.getByLabelText(/N° Orden \/ Referencia SWIFT \/ Invoice/i);
    fireEvent.change(refInput, { target: { value: 'SWIFT-2026-88' } });

    const confirmBtn = screen.getByRole('button', { name: /Confirmar Compra y Desbloquear Importación/i });
    fireEvent.click(confirmBtn);

    await waitFor(() =>
      expect(purchasesApi.confirmImportPurchase).toHaveBeenCalledWith(
        'imp-order-1',
        expect.objectContaining({
          purchaseDocNumber: 'SWIFT-2026-88',
          paidAmount: 538,
          treasuryAccountId: 't-usd-1',
          bankName: 'Banco de Crédito del Perú (BCP)',
        }),
      ),
    );
  });
});
