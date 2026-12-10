import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NewQuotationModal } from '@/modules/customs/components/NewQuotationModal';
import { importQuotationsApi } from '@/modules/customs/services/importQuotationsApi';
import { masterDataApi } from '@/modules/customs/services/masterDataApi';
import { inventoryApi } from '@/modules/inventory/services/inventoryApi';

vi.mock('@/modules/customs/services/importQuotationsApi', () => ({
  importQuotationsApi: {
    createQuotation: vi.fn(),
  },
}));

vi.mock('@/modules/customs/services/masterDataApi', () => ({
  masterDataApi: {
    getIncoterms: vi.fn().mockResolvedValue([
      { code: 'FOB', name: 'Free On Board', version: '2020', named_place_required: true, is_active: true },
      { code: 'DDP', name: 'Delivered Duty Paid', version: '2020', named_place_required: true, is_active: true },
      { code: 'FAS', name: 'Free Alongside Ship', version: '2020', named_place_required: true, is_active: false },
    ]),
    getCurrencies: vi.fn().mockResolvedValue([
      { code: 'USD', name: 'Dólar estadounidense', symbol: 'US$', decimals: 2, is_active: true },
      { code: 'JPY', name: 'Yen japonés', symbol: '¥', decimals: 0, is_active: true },
    ]),
  },
}));

vi.mock('@/modules/inventory/services/inventoryApi', () => ({
  inventoryApi: {
    getAllProducts: vi.fn().mockResolvedValue([]),
  },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const renderModal = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <NewQuotationModal isOpen onClose={vi.fn()} onCreated={vi.fn()} />
    </QueryClientProvider>,
  );
};

describe('NewQuotationModal: validaciones de formulario RFQ', () => {
  it('limita el título a un máximo de 100 caracteres', async () => {
    renderModal();
    await waitFor(() => expect(inventoryApi.getAllProducts).toHaveBeenCalled());

    const titleInput = screen.getByPlaceholderText(/Importación 500 Cajas/i) as HTMLInputElement;
    expect(titleInput.maxLength).toBe(100);

    fireEvent.change(titleInput, { target: { value: 'A'.repeat(120) } });
    expect(titleInput.value).toHaveLength(100);
    expect(screen.getByText('100/100')).toBeTruthy();
  });

  it('no crea la negociación si faltan campos obligatorios (título, target FOB o notas)', async () => {
    renderModal();
    await waitFor(() => expect(inventoryApi.getAllProducts).toHaveBeenCalled());

    const form = screen.getByRole('button', { name: /Crear Negociación/i }).closest('form')!;

    // Caso 1: título solo con espacios
    const titleInput = screen.getByPlaceholderText(/Importación 500 Cajas/i);
    fireEvent.change(titleInput, { target: { value: '   ' } });
    fireEvent.submit(form);
    expect(await screen.findByText(/El título del requerimiento \/ proyecto es obligatorio/i)).toBeTruthy();
    expect(importQuotationsApi.createQuotation).not.toHaveBeenCalled();

    // Caso 2: falta Target ($ FOB) > 0
    fireEvent.change(titleInput, { target: { value: 'Importación Lote Laptops' } });
    fireEvent.change(screen.getByPlaceholderText('Descripción comercial'), {
      target: { value: 'Laptop Corporativa 14"' },
    });
    fireEvent.submit(form);
    expect(await screen.findByText(/Target \(\$ FOB\) mayor a 0/i)).toBeTruthy();
    expect(importQuotationsApi.createQuotation).not.toHaveBeenCalled();

    // Caso 3: faltan notas / especificaciones técnicas
    fireEvent.change(screen.getByPlaceholderText('0.00'), { target: { value: '450' } });
    fireEvent.submit(form);
    expect(
      await screen.findByText(/Las notas \/ especificaciones técnicas y requisitos de calidad son obligatorias/i),
    ).toBeTruthy();
    expect(importQuotationsApi.createQuotation).not.toHaveBeenCalled();
  });

  it('crea la negociación cuando todos los campos están completos y válidos', async () => {
    vi.mocked(importQuotationsApi.createQuotation).mockResolvedValue({ id: 'q-ok' } as any);
    renderModal();
    await waitFor(() => expect(inventoryApi.getAllProducts).toHaveBeenCalled());

    fireEvent.change(screen.getByPlaceholderText(/Importación 500 Cajas/i), {
      target: { value: 'Importación Lote Laptops' },
    });
    fireEvent.change(screen.getByPlaceholderText('Descripción comercial'), {
      target: { value: 'Laptop Corporativa 14"' },
    });
    fireEvent.change(screen.getByPlaceholderText('0.00'), { target: { value: '450' } });
    fireEvent.change(screen.getByPlaceholderText(/Especificaciones requeridas/i), {
      target: { value: 'Empaque reforzado y garantía 12 meses' },
    });

    fireEvent.submit(screen.getByRole('button', { name: /Crear Negociación/i }).closest('form')!);

    await waitFor(() =>
      expect(importQuotationsApi.createQuotation).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Importación Lote Laptops',
          targetIncoterm: 'FOB',
          targetCurrency: 'USD',
          notes: 'Empaque reforzado y garantía 12 meses',
          items: [
            expect.objectContaining({
              description: 'Laptop Corporativa 14"',
              quantity: 100,
              targetPrice: 450,
            }),
          ],
        }),
      ),
    );
  });

  it('sincroniza Incoterms y Monedas activos desde masterDataApi y excluye inactivos', async () => {
    renderModal();
    await waitFor(() => expect(masterDataApi.getIncoterms).toHaveBeenCalled());
    await waitFor(() => expect(masterDataApi.getCurrencies).toHaveBeenCalled());

    expect(await screen.findByRole('option', { name: 'DDP — Delivered Duty Paid' })).toBeTruthy();
    expect(screen.queryByRole('option', { name: 'FAS — Free Alongside Ship' })).toBeNull();
    expect(await screen.findByRole('option', { name: 'JPY — Yen japonés' })).toBeTruthy();
  });

  it('impide ingresar "-" o negativos en cantidad/target FOB y limita notas a 150 caracteres', async () => {
    renderModal();
    await waitFor(() => expect(inventoryApi.getAllProducts).toHaveBeenCalled());

    const qtyInput = screen.getByDisplayValue('100') as HTMLInputElement;
    const priceInput = screen.getByPlaceholderText('0.00') as HTMLInputElement;
    const notesArea = screen.getByPlaceholderText(/Especificaciones requeridas/i) as HTMLTextAreaElement;

    const minusEventQty = new KeyboardEvent('keydown', { key: '-', bubbles: true, cancelable: true });
    qtyInput.dispatchEvent(minusEventQty);
    expect(minusEventQty.defaultPrevented).toBe(true);

    const minusEventPrice = new KeyboardEvent('keydown', { key: '-', bubbles: true, cancelable: true });
    priceInput.dispatchEvent(minusEventPrice);
    expect(minusEventPrice.defaultPrevented).toBe(true);

    fireEvent.change(qtyInput, { target: { value: '-25' } });
    expect(qtyInput.value).toBe('25');

    fireEvent.change(priceInput, { target: { value: '-12.5' } });
    expect(priceInput.value).toBe('12.5');

    expect(notesArea.maxLength).toBe(150);
    fireEvent.change(notesArea, { target: { value: 'N'.repeat(180) } });
    expect(notesArea.value).toHaveLength(150);
    expect(screen.getByText('150/150')).toBeTruthy();
  });

  it('autocompleta la Partida Arancelaria (SPN) desde inventario y valida formato de 10 dígitos', async () => {
    vi.mocked(inventoryApi.getAllProducts).mockResolvedValueOnce([
      {
        id: 'prod-pin',
        sku: 'PIN-ANY-01',
        description: 'Pintura Esmalte Sintético Maestro Galón',
        unitCode: 'GLI',
        costPrice: 3.58,
        hsCode: '3208100000',
      } as any,
    ]);
    vi.mocked(importQuotationsApi.createQuotation).mockResolvedValueOnce({ id: 'q-hs' } as any);

    renderModal();
    await waitFor(() => expect(inventoryApi.getAllProducts).toHaveBeenCalled());

    const productSelect = await screen.findByRole('option', {
      name: /\[PIN-ANY-01\] Pintura Esmalte Sintético/i,
    });
    const selectEl = productSelect.closest('select')!;
    fireEvent.change(selectEl, { target: { value: 'prod-pin' } });

    const hsInput = screen.getByLabelText('Partida arancelaria ítem 1') as HTMLInputElement;
    expect(hsInput.value).toBe('3208100000');

    fireEvent.change(screen.getByPlaceholderText(/Especificaciones requeridas/i), {
      target: { value: 'Calidad Premium' },
    });

    // Si ingresa una partida incompleta, debe rechazarla antes de enviar
    fireEvent.change(hsInput, { target: { value: '12345' } });
    fireEvent.submit(screen.getByRole('button', { name: /Crear Negociación/i }).closest('form')!);
    expect(await screen.findByText(/La partida arancelaria del producto #1 debe tener 10 dígitos/i)).toBeTruthy();
    expect(importQuotationsApi.createQuotation).not.toHaveBeenCalled();

    // Con 10 dígitos (con o sin puntos), normaliza y envía hsCode
    fireEvent.change(hsInput, { target: { value: '3208.10.00.00' } });
    fireEvent.submit(screen.getByRole('button', { name: /Crear Negociación/i }).closest('form')!);

    await waitFor(() =>
      expect(importQuotationsApi.createQuotation).toHaveBeenCalledWith(
        expect.objectContaining({
          items: [
            expect.objectContaining({
              sku: 'PIN-ANY-01',
              hsCode: '3208100000',
            }),
          ],
        }),
      ),
    );
  });
});
