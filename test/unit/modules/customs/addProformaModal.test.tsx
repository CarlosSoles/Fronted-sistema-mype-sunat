import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AddProformaModal } from '@/modules/customs/components/AddProformaModal';
import { catalogsApi } from '@/modules/customs/services/catalogsApi';
import { masterDataApi } from '@/modules/customs/services/masterDataApi';
import { importQuotationsApi, type ProformaRecord } from '@/modules/customs/services/importQuotationsApi';

vi.mock('@/modules/customs/services/catalogsApi', () => ({
  catalogsApi: {
    getForeignSuppliers: vi.fn().mockResolvedValue([
      { id: 'sup-1', business_name: 'Silicon Valley Components', country_code: 'US', contact_name: 'Sarah' },
    ]),
    getCountries: vi.fn().mockResolvedValue([{ code: 'US', name: 'Estados Unidos' }]),
  },
}));

vi.mock('@/modules/customs/services/masterDataApi', () => ({
  masterDataApi: {
    getIncoterms: vi.fn().mockResolvedValue([
      { code: 'FOB', name: 'Free On Board', version: '2020', named_place_required: true, is_active: true },
      { code: 'CIF', name: 'Cost, Insurance and Freight', version: '2020', named_place_required: true, is_active: true },
    ]),
    getCurrencies: vi.fn().mockResolvedValue([
      { code: 'USD', name: 'Dólar estadounidense', symbol: 'US$', decimals: 2, is_active: true },
      { code: 'EUR', name: 'Euro', symbol: '€', decimals: 2, is_active: true },
    ]),
    getPorts: vi.fn().mockResolvedValue([
      { code: 'USLAX', name: 'Los Angeles', country_code: 'US', type: 'ORIGEN', status: 'ACTIVO' },
      { code: 'CNSHA', name: 'Shanghai', country_code: 'CN', type: 'ORIGEN', status: 'ACTIVO' },
      { code: 'PECLL', name: 'Callao', country_code: 'PE', type: 'DESTINO', status: 'ACTIVO' },
      { code: 'PELIM', name: 'Jorge Chávez', country_code: 'PE', type: 'AMBOS', status: 'ACTIVO' },
      { code: 'USNYC', name: 'New York', country_code: 'US', type: 'ORIGEN', status: 'INACTIVO' },
    ]),
  },
}));

vi.mock('@/modules/customs/services/importQuotationsApi', () => ({
  importQuotationsApi: {
    addProforma: vi.fn().mockResolvedValue({ id: 'prof-1' }),
    updateProforma: vi.fn().mockResolvedValue({ id: 'prof-1' }),
    getProformaDocumentBlob: vi.fn().mockResolvedValue(new Blob(['pdf'])),
  },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const renderProformaModal = (overrides?: {
  onClose?: () => void;
  onSuccess?: (savedOffer?: { supplierName: string; proformaNumber: string; isEdit?: boolean }) => void;
  editingProforma?: ProformaRecord | null;
}) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const quotationItems = [
    {
      sku: 'PIN-ANY-01',
      description: 'Pintura Esmalte Sintético',
      quantity: 100,
      targetPrice: 3.58,
      unitCode: 'GLI',
    },
  ];
  const onClose = overrides?.onClose ?? vi.fn<() => void>();
  const onSuccess =
    overrides?.onSuccess ??
    vi.fn<(savedOffer?: { supplierName: string; proformaNumber: string; isEdit?: boolean }) => void>();
  const buildElement = (isOpen: boolean) => (
    <QueryClientProvider client={qc}>
      <AddProformaModal
        quotationId="q-1"
        quotationItems={quotationItems}
        editingProforma={overrides?.editingProforma ?? null}
        isOpen={isOpen}
        onClose={onClose}
        onSuccess={onSuccess}
      />
    </QueryClientProvider>
  );
  const view = render(buildElement(true));
  return { ...view, onClose, onSuccess, buildElement };
};

describe('AddProformaModal: UX intuitiva y validaciones sincronizadas', () => {
  it('muestra encabezados, ítems de cotización en solo lectura, catálogo de puertos y exige P. Unit. > 0', async () => {
    const onClose = vi.fn<() => void>();
    const onSuccess = vi.fn<(savedOffer?: { supplierName: string; proformaNumber: string }) => void>();
    const { rerender, buildElement } = renderProformaModal({ onClose, onSuccess });
    await waitFor(() => expect(catalogsApi.getForeignSuppliers).toHaveBeenCalled());
    await waitFor(() => expect(masterDataApi.getIncoterms).toHaveBeenCalled());
    await waitFor(() => expect(masterDataApi.getCurrencies).toHaveBeenCalled());
    await waitFor(() => expect(masterDataApi.getPorts).toHaveBeenCalled());

    expect(screen.getByText('Subtotal')).toBeTruthy();
    expect(screen.getByText(/Target: USD 3\.58/i)).toBeTruthy();
    expect(screen.getByText(/Solicitado: 100/i)).toBeTruthy();

    // SKU y Descripción heredados de la cotización quedan en solo lectura; Cantidad permanece editable (ej. oferta parcial/MOQ)
    expect((screen.getByDisplayValue('PIN-ANY-01') as HTMLInputElement).readOnly).toBe(true);
    expect((screen.getByDisplayValue('Pintura Esmalte Sintético') as HTMLInputElement).readOnly).toBe(true);
    const qtyInput = screen.getByLabelText('Cantidad ítem 1') as HTMLInputElement;
    expect(qtyInput.readOnly).toBe(false);
    expect(qtyInput.value).toBe('100');
    expect(screen.queryByRole('button', { name: /Añadir Ítem/i })).toBeNull();

    // Solo puertos de origen extranjeros activos ('ORIGEN'/'ACTIVO') deben aparecer; excluye PE y inactivos
    expect(screen.getByRole('option', { name: /Los Angeles/i })).toBeTruthy();
    expect(screen.getByRole('option', { name: /Shanghai/i })).toBeTruthy();
    expect(screen.queryByRole('option', { name: /Callao/i })).toBeNull();
    expect(screen.queryByRole('option', { name: /Jorge Chávez/i })).toBeNull();
    expect(screen.queryByRole('option', { name: /New York/i })).toBeNull();

    const priceInput = screen.getByLabelText('Precio unitario ítem 1') as HTMLInputElement;
    expect(priceInput.value).toBe('');

    fireEvent.change(screen.getByPlaceholderText('ej. PI-2026-904'), { target: { value: 'PI-2026-001' } });
    fireEvent.change(
      screen.getByPlaceholderText('ej. Muestras técnicas validadas, requiere inspección pre-embarque SGS'),
      { target: { value: 'Empaque en pallets certificados' } },
    );
    const submitBtn = screen.getByRole('button', { name: 'Guardar Oferta' });
    fireEvent.submit(submitBtn.closest('form')!);

    expect(await screen.findByText(/Ingresa el precio unitario ofertado mayor a 0/i)).toBeTruthy();
    expect(importQuotationsApi.addProforma).not.toHaveBeenCalled();

    fireEvent.change(qtyInput, { target: { value: '80' } });
    fireEvent.change(priceInput, { target: { value: '4.25' } });
    expect(screen.getByText('340.00')).toBeTruthy();
    expect(screen.getByText(/= Total CIF Comparativo: USD 340\.00/i)).toBeTruthy();

    // Exige adjuntar documento de cotización/proforma al registrar
    fireEvent.submit(submitBtn.closest('form')!);
    expect(
      await screen.findByText(/Debes adjuntar el documento de cotización o proforma/i),
    ).toBeTruthy();
    expect(importQuotationsApi.addProforma).not.toHaveBeenCalled();

    const fileInput = screen.getByLabelText('Documento de cotización de proforma') as HTMLInputElement;
    const pdfFile = new File(['%PDF-1.4 demo'], 'proforma-test.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [pdfFile] } });
    expect(await screen.findByText('proforma-test.pdf')).toBeTruthy();

    fireEvent.submit(submitBtn.closest('form')!);
    await waitFor(() =>
      expect(importQuotationsApi.addProforma).toHaveBeenCalledWith(
        'q-1',
        expect.objectContaining({
          proformaNumber: 'PI-2026-001',
          originPort: 'Los Angeles',
          notes: 'Empaque en pallets certificados',
          totalFob: 340,
          documentName: 'proforma-test.pdf',
          documentMimeType: 'application/pdf',
          documentSizeBytes: pdfFile.size,
          documentData: expect.stringMatching(/^data:application\/pdf;base64,/),
          items: [expect.objectContaining({ unitPrice: 4.25, quantity: 80 })],
        }),
      ),
    );
    expect(onClose).toHaveBeenCalled();
    expect(onSuccess).toHaveBeenCalledWith({
      supplierName: 'Silicon Valley Components',
      proformaNumber: 'PI-2026-001',
      isEdit: false,
    });

    // Al reabrir para otro proveedor debe limpiar proforma y notas previas
    rerender(buildElement(false));
    rerender(buildElement(true));
    expect((screen.getByPlaceholderText('ej. PI-2026-904') as HTMLInputElement).value).toBe('');
    expect(
      (
        screen.getByPlaceholderText(
          'ej. Muestras técnicas validadas, requiere inspección pre-embarque SGS',
        ) as HTMLInputElement
      ).value,
    ).toBe('');
  });

  it('valida N° Proforma, notas obligatorias y plazo de entrega sin negativos', async () => {
    vi.mocked(importQuotationsApi.addProforma).mockClear();
    renderProformaModal();
    await waitFor(() => expect(masterDataApi.getPorts).toHaveBeenCalled());

    fireEvent.change(screen.getByPlaceholderText('ej. PI-2026-904'), { target: { value: 'PI 01*' } });
    fireEvent.change(screen.getByLabelText('Precio unitario ítem 1'), { target: { value: '4.25' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Guardar Oferta' }).closest('form')!);

    expect(await screen.findByText(/El N° Proforma \/ Cotización debe tener entre 3 y 40 caracteres/i)).toBeTruthy();
    expect(importQuotationsApi.addProforma).not.toHaveBeenCalled();

    fireEvent.change(screen.getByPlaceholderText('ej. PI-2026-904'), { target: { value: 'PI-2026-002' } });
    const leadTimeInput = screen.getByDisplayValue('30') as HTMLInputElement;
    fireEvent.change(leadTimeInput, { target: { value: '0' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Guardar Oferta' }).closest('form')!);

    expect(await screen.findByText(/El plazo de entrega debe ser un número entero entre 1 y 365 días/i)).toBeTruthy();
    expect(importQuotationsApi.addProforma).not.toHaveBeenCalled();

    fireEvent.change(leadTimeInput, { target: { value: '30' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Guardar Oferta' }).closest('form')!);

    expect(await screen.findByText(/Las notas de negociación \/ observaciones son obligatorias/i)).toBeTruthy();
    expect(importQuotationsApi.addProforma).not.toHaveBeenCalled();
  });

  it('limita dígitos y decimales en flete/seguro, inicia vacío sin 0 fijo y alerta desproporción financiera', async () => {
    renderProformaModal();
    await waitFor(() => expect(masterDataApi.getPorts).toHaveBeenCalled());

    const freightInput = screen.getByLabelText('Flete estimado') as HTMLInputElement;
    const insuranceInput = screen.getByLabelText('Seguro estimado') as HTMLInputElement;
    const priceInput = screen.getByLabelText('Precio unitario ítem 1') as HTMLInputElement;

    expect(freightInput.value).toBe('');
    expect(insuranceInput.value).toBe('');

    fireEvent.change(freightInput, { target: { value: '333333333333333333330' } });
    expect(freightInput.value).toBe('33333333');

    fireEvent.change(insuranceInput, { target: { value: '120.5678' } });
    expect(insuranceInput.value).toBe('120.56');

    fireEvent.change(priceInput, { target: { value: '1.00' } });
    fireEvent.change(freightInput, { target: { value: '500' } });
    expect(
      screen.getByText(/Advertencia financiera: el flete o seguro estimado resulta inusualmente alto/i),
    ).toBeTruthy();
  });

  it('permite editar una oferta existente conservando el documento actual', async () => {
    const onClose = vi.fn<() => void>();
    const onSuccess = vi.fn<
      (savedOffer?: { supplierName: string; proformaNumber: string; isEdit?: boolean }) => void
    >();
    const existing: ProformaRecord = {
      id: 'prof-edit-1',
      supplierId: 'sup-1',
      supplierName: 'Silicon Valley Components',
      supplierCountry: 'US',
      proformaNumber: 'PI-2026-EDIT',
      incoterm: 'FOB',
      originPort: 'Los Angeles',
      currencyCode: 'USD',
      totalFob: 356,
      estimatedFreight: 120,
      estimatedInsurance: 15,
      totalCif: 491,
      leadTimeDays: 28,
      paymentTerms: '30% adelanto + 70% contra BL',
      status: 'EN_EVALUACION',
      notes: 'Entrega parcial inmediata',
      hasDocument: true,
      documentName: 'oferta-actual.pdf',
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
        },
      ],
    };

    renderProformaModal({ editingProforma: existing, onClose, onSuccess });
    await waitFor(() => expect(masterDataApi.getPorts).toHaveBeenCalled());

    expect(screen.getByText('Editar Oferta / Proforma de Proveedor')).toBeTruthy();
    expect(screen.getByDisplayValue('PI-2026-EDIT')).toBeTruthy();
    expect(screen.getByText('oferta-actual.pdf')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Precio unitario ítem 1'), { target: { value: '3.90' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Guardar Cambios' }).closest('form')!);

    await waitFor(() =>
      expect(importQuotationsApi.updateProforma).toHaveBeenCalledWith(
        'q-1',
        'prof-edit-1',
        expect.objectContaining({
          proformaNumber: 'PI-2026-EDIT',
          totalFob: 390,
          items: [expect.objectContaining({ quantity: 100, unitPrice: 3.9 })],
        }),
      ),
    );
    expect(onSuccess).toHaveBeenCalledWith({
      supplierName: 'Silicon Valley Components',
      proformaNumber: 'PI-2026-EDIT',
      isEdit: true,
    });
  });
});
