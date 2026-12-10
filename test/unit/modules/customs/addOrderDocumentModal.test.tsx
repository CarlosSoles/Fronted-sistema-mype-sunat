import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AddOrderDocumentModal } from '@/modules/customs/components/AddOrderDocumentModal';
import { OrderChecklistTab } from '@/modules/customs/components/OrderChecklistTab';
import type { ImportOrderRecord } from '@/modules/customs/services/importOrdersApi';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const baseOrder: ImportOrderRecord = {
  id: 'ord-1',
  orderNumber: 'OC-PRUEBA-02',
  supplierName: 'Silicon Valley Components Inc.',
  supplierCountry: 'US',
  incoterm: 'FOB',
  currencyCode: 'USD',
  issueDate: '2026-12-09T00:00:00Z',
  transportMode: 'MARITIMO',
  totalFob: 356,
  estimatedFreight: 170,
  estimatedInsurance: 12,
  totalCif: 538,
  currentStage: 'Aprobación / OC',
  currentStageIndex: 1,
  status: 'APROBADA',
  items: [],
  stages: [],
};

describe('AddOrderDocumentModal: filtro estricto etapa-documento y archivo obligatorio', () => {
  it('bloquea la etapa cuando lockStage=true, filtra tipos permitidos y exige archivo físico real', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <AddOrderDocumentModal
        isOpen
        onClose={vi.fn()}
        order={baseOrder}
        onSuccess={vi.fn()}
        onSubmit={onSubmit}
        defaultStageIndex={4}
        lockStage
      />,
    );

    const stageSelect = screen.getByLabelText(/Etapa del Flujo Aduanero/i) as HTMLSelectElement;
    expect(stageSelect.disabled).toBe(true);
    expect(stageSelect.value).toBe('4');

    const typeSelect = screen.getByLabelText(/Tipo de Documento Permitido/i) as HTMLSelectElement;
    const optionLabels = Array.from(typeSelect.options).map((o) => o.textContent);
    expect(optionLabels).toContain('Póliza de Seguro de Transporte');
    expect(optionLabels).toContain('Lista de Empaque (Packing List)');
    expect(optionLabels).not.toContain('Declaración Aduanera de Mercancías (DAM / DUA 10)');
    expect(optionLabels).not.toContain('Acta de Recepción en Almacén');

    // No arrastra código viejo DOC-...-SOLICITUD
    const docNumInput = screen.getByLabelText(/N° de Documento \/ Comprobante Oficial/i) as HTMLInputElement;
    expect(docNumInput.value).toBe('');

    // Exige archivo real antes de enviar
    fireEvent.change(docNumInput, { target: { value: 'POL-2026-99' } });
    fireEvent.submit(docNumInput.closest('form')!);
    expect(await screen.findByText(/Debe seleccionar y cargar el archivo físico real/i)).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();

    // Cargar archivo PDF real
    const fileInput = document.getElementById('order-doc-file-input') as HTMLInputElement;
    const pdf = new File(['%PDF-1.4 content'], 'poliza-seguro.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [pdf] } });

    expect(await screen.findByText('poliza-seguro.pdf')).toBeTruthy();
    expect(await screen.findByText(/Archivo real listo/i)).toBeTruthy();

    fireEvent.submit(docNumInput.closest('form')!);

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          stageIndex: 4,
          stageName: 'Tránsito',
          documentType: 'POLIZA_SEGURO',
          documentNumber: 'POL-2026-99',
          fileName: 'poliza-seguro.pdf',
          storageUrl: expect.stringMatching(/^data:application\/pdf;base64,/),
        }),
      ),
    );
  });

  it('permite ocultar y volver a mostrar los documentos subidos en cada etapa con la flecha del checklist', () => {
    render(
      <OrderChecklistTab
        order={baseOrder}
        isLoading={false}
        onOpenAddDocModal={vi.fn()}
        checklist={[
          {
            stageIndex: 1,
            stageName: 'Aprobación / OC',
            mandatoryDocType: 'ORDEN_COMPRA',
            mandatoryDocLabel: 'Orden de Compra Internacional',
            description: 'Orden firmada',
            isCompleted: true,
            isCurrent: true,
            documents: [
              {
                id: 'doc-1',
                documentType: 'ORDEN_COMPRA',
                documentNumber: 'PIN-001-02',
                fileName: 'Compra_Exterior_PIN-001-02.pdf',
                storageUrl: 'data:application/pdf;base64,abc',
                isVerified: true,
                createdAt: '2026-12-09T00:00:00Z',
              },
            ],
          },
        ]}
      />,
    );

    expect(screen.getByText('Compra_Exterior_PIN-001-02.pdf')).toBeTruthy();

    const toggleBtn = screen.getByRole('button', { name: /Ocultar documentos de Etapa 1/i });
    fireEvent.click(toggleBtn);
    expect(screen.queryByText('Compra_Exterior_PIN-001-02.pdf')).toBeNull();

    const showBtn = screen.getByRole('button', { name: /Mostrar documentos de Etapa 1/i });
    fireEvent.click(showBtn);
    expect(screen.getByText('Compra_Exterior_PIN-001-02.pdf')).toBeTruthy();
  });

  it('respeta el límite secuencial de Apartado 2 (hasta Etapa 2 Proforma) antes de generar Expediente de Tránsito', () => {
    render(
      <OrderChecklistTab
        order={baseOrder}
        isLoading={false}
        onOpenAddDocModal={vi.fn()}
        checklist={[
          {
            stageIndex: 1,
            stageName: 'Aprobación / OC',
            mandatoryDocType: 'ORDEN_COMPRA',
            mandatoryDocLabel: 'Orden de Compra Internacional',
            description: 'Orden firmada',
            isCompleted: true,
            isCurrent: true,
            documents: [],
          },
          {
            stageIndex: 2,
            stageName: 'Proforma',
            mandatoryDocType: 'PROFORMA',
            mandatoryDocLabel: 'Factura Proforma',
            description: 'Factura proforma',
            isCompleted: false,
            isCurrent: false,
            documents: [],
          },
          {
            stageIndex: 3,
            stageName: 'Embarque',
            mandatoryDocType: 'BL_GUIA_AEREA',
            mandatoryDocLabel: 'B/L o Guía Aérea',
            description: 'Documento de embarque',
            isCompleted: false,
            isCurrent: false,
            documents: [],
          },
        ]}
      />,
    );

    // Etapa 1 y Etapa 2 sí muestran botón Adjuntar; Etapa 3 queda bloqueada hasta generar expediente (Paso 3)
    expect(screen.getAllByRole('button', { name: /Adjuntar$/i })).toHaveLength(2);
    expect(screen.getByText(/Habilitado al generar Expediente \(Paso 3\)/i)).toBeTruthy();
  });
});
