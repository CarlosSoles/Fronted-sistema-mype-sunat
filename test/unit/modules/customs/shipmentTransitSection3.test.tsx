import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ShipmentKanban } from '../../../../src/modules/customs/components/ShipmentKanban';
import { ShipmentHeaderCard } from '../../../../src/modules/customs/components/ShipmentHeaderCard';
import { AddEventModal } from '../../../../src/modules/customs/components/AddEventModal';
import { VuceDocumentList } from '../../../../src/modules/customs/components/VuceDocumentList';
import { EditShipmentLogisticsModal } from '../../../../src/modules/customs/components/EditShipmentLogisticsModal';
import { AddDocumentModal } from '../../../../src/modules/customs/components/AddDocumentModal';
import ShipmentDetailPage from '../../../../src/modules/customs/pages/ShipmentDetailPage';
import { type CustomsShipmentDetail, type CustomsShipmentSummary } from '../../../../src/modules/customs/types';

vi.mock('../../../../src/hooks/useRolePermissions', () => ({
  useRolePermissions: () => ({ isReadOnly: false }),
}));

const mockSearchBrokers = vi.fn().mockResolvedValue([
  {
    id: 'broker-1',
    broker_code: '0118',
    business_name: 'Agencia de Aduanas Callao S.A.',
    jurisdiction: 'CALLAO',
    mandate_active: true,
  },
  {
    id: 'broker-tacna',
    broker_code: '9999',
    business_name: 'Agencia Tacna Frontera SAC',
    jurisdiction: 'TACNA',
    mandate_active: true,
  },
]);

vi.mock('../../../../src/modules/customs/services/catalogsApi', () => ({
  catalogsApi: {
    getCustomsOffices: vi.fn().mockResolvedValue([
      { code: '118', name: 'Marítima del Callao' },
      { code: '235', name: 'Aérea del Callao' },
    ]),
    searchBrokers: (q?: string) => mockSearchBrokers(q),
  },
}));

const mockUseShipmentDetail = vi.fn();
vi.mock('../../../../src/modules/customs/hooks/useShipmentDetail', () => ({
  useShipmentDetail: (id: string) => mockUseShipmentDetail(id),
}));

const baseShipment: CustomsShipmentSummary = {
  id: 'ship-1',
  company_id: 'comp-1',
  shipment_number: 'EXP-2026-0004',
  supplier_id: 'sup-1',
  incoterm: 'FOB',
  currency_code: 'USD',
  transport_mode: 'MARITIMO',
  origin_country_code: 'US',
  destination_customs: '118',
  status: 'EN_TRANSITO',
  is_observed: false,
  created_at: '2026-12-09T00:00:00Z',
  updated_at: '2026-12-09T00:00:00Z',
};

describe('Sección 3 — Tránsito y Arribo Internacional', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('elimina textos ficticios hardcoded en Kanban y oculta Numerar DAM en COSTEADO o sin agente', () => {
    const shipments: CustomsShipmentSummary[] = [
      { ...baseShipment, id: 's1', shipment_number: 'EXP-2026-0004', status: 'EN_TRANSITO' },
      { ...baseShipment, id: 's2', shipment_number: 'EXP-2026-0007', status: 'ARRIBADO', customs_broker_id: 'broker-1' },
      { ...baseShipment, id: 's3', shipment_number: 'EXP-2026-0009', status: 'COSTEADO', customs_broker_id: 'broker-1' },
    ];

    render(
      <ShipmentKanban
        shipments={shipments}
        onSelectShipment={vi.fn()}
        onNavigateToDam={vi.fn()}
      />
    );

    expect(screen.queryByText(/Shenzhen Tech/i)).toBeNull();
    expect(screen.queryByText(/BL-2026-0004-CN/i)).toBeNull();
    expect(screen.getAllByText(/Por registrar \(BL\/AWB\)/i).length).toBe(3);
    // Solo la tarjeta ARRIBADO debe mostrar el botón Numerar DAM (Paso 4)
    expect(screen.getAllByText(/Numerar DAM \(Paso 4\)/i).length).toBe(1);
  });

  it('muestra cabecera sin placeholders falsos de proveedor ni agente', () => {
    const detail: CustomsShipmentDetail = {
      ...baseShipment,
      documents: [],
      events: [],
    };
    render(<ShipmentHeaderCard shipment={detail} onEditLogistics={vi.fn()} />);

    expect(screen.queryByText(/Shenzhen Tech/i)).toBeNull();
    expect(screen.queryByText(/Agencia Callao/i)).toBeNull();
    expect(screen.queryByText(/ORD-2026-00042/i)).toBeNull();
    expect(screen.getByText(/Proveedor por confirmar/i)).toBeInTheDocument();
    expect(screen.getByText(/Sin agente asignado/i)).toBeInTheDocument();
    expect(screen.getByText(/Completar BL \/ ETA/i)).toBeInTheDocument();
  });

  it('elimina el Checklist redundante en ShipmentDetailPage y muestra la guía limpia de 3 pasos', () => {
    const qc = new QueryClient();
    mockUseShipmentDetail.mockReturnValue({
      shipment: { ...baseShipment, status: 'EN_TRANSITO', documents: [], events: [] },
      isLoading: false,
      refetch: vi.fn(),
      updateShipment: vi.fn(),
      addDocument: vi.fn(),
      addEvent: vi.fn(),
    });

    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/customs/shipments/ship-1']}>
          <Routes>
            <Route path="/customs/shipments/:id" element={<ShipmentDetailPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.queryByText(/Checklist Factura Comercial/i)).toBeNull();
    expect(screen.getByText(/1\. Datos de Travesía y Agente/i)).toBeInTheDocument();
    expect(screen.getByText(/2\. Documentos VUCE \/ FAC/i)).toBeInTheDocument();
    expect(screen.getByText(/3\. Confirmar Arribo/i)).toBeInTheDocument();
  });

  it('valida en AddEventModal secuencia, detalle >= 10 chars, manifiesto sin espacios, fecha no futura y >= ETD', async () => {
    const onSubmit = vi.fn().mockResolvedValue({});
    render(
      <AddEventModal
        isOpen={true}
        onClose={vi.fn()}
        onSubmit={onSubmit}
        currentStatus="EN_TRANSITO"
        etdDate="2026-12-01"
        hasTransportDoc={true}
        existingEvents={[]}
      />
    );
    const select = screen.getByLabelText(/Hito de Tránsito \/ Arribo/i) as HTMLSelectElement;
    expect(select.value).toBe('LLEGADA_MEDIO_TRANSPORTE');
    expect(screen.getByRole('option', { name: /Zarpe \/ Embarque en Origen/i })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Llegada del Medio de Transporte/i })).toBeInTheDocument();
    const descargaOpt = screen.getByRole('option', { name: /Término de la Descarga/i }) as HTMLOptionElement;
    expect(descargaOpt.disabled).toBe(true);
    expect(screen.queryByRole('option', { name: /Levante Autorizado SUNAT/i })).toBeNull();
    expect(screen.queryByRole('option', { name: /Numeración Oficial de la DAM/i })).toBeNull();

    const dateInput = screen.getByLabelText(/Fecha y Hora del Hito/i) as HTMLInputElement;
    const detailInput = screen.getByLabelText(/Detalle \/ Observación/i) as HTMLInputElement;
    const refInput = screen.getByLabelText(/N° de Manifiesto \/ Referencia/i) as HTMLInputElement;
    const submitBtn = screen.getByRole('button', { name: /Registrar Hito/i });

    // Limpia espacios y normaliza a mayúsculas en Manifiesto
    fireEvent.change(refInput, { target: { value: 'man   pks ks' } });
    expect(refInput.value).toBe('MANPKSKS');

    // Rechaza detalle demasiado corto ("llegada")
    fireEvent.change(detailInput, { target: { value: 'llegada' } });
    fireEvent.click(submitBtn);
    expect(screen.getByText(/10 y 150 caracteres descriptivos/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    // Rechaza fecha anterior a ETD (2026-12-01)
    fireEvent.change(detailInput, { target: { value: 'Arribo de motonave al Terminal Muelle Sur Callao' } });
    fireEvent.change(refInput, { target: { value: 'MAN-2026-4581' } });
    fireEvent.change(dateInput, { target: { value: '2026-11-25T10:00' } });
    fireEvent.click(submitBtn);
    expect(screen.getByText(/anterior a la fecha de salida/i)).toBeInTheDocument();

    // Rechaza fecha futura
    fireEvent.change(dateInput, { target: { value: '2099-01-01T10:00' } });
    fireEvent.click(submitBtn);
    expect(screen.getByText(/no pueden ser futuras/i)).toBeInTheDocument();

    // Envía datos válidos
    fireEvent.change(dateInput, { target: { value: '2026-12-08T10:30' } });
    fireEvent.click(submitBtn);

    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: 'LLEGADA_MEDIO_TRANSPORTE',
          event_value: 'Arribo de motonave al Terminal Muelle Sur Callao',
          reference_code: 'MAN-2026-4581',
        })
      );
    });
  });

  it('renderiza botón Ver cuando el documento VUCE posee archivo adjunto DataURL', () => {
    render(
      <VuceDocumentList
        documents={[
          {
            id: 'd1',
            shipment_id: 'ship-1',
            document_type: 'FAC',
            document_number: 'INV-001',
            issue_date: '2026-12-09',
            storage_url: 'data:application/pdf;base64,JVBERi0=',
            is_validated: true,
            created_at: '2026-12-09',
          },
        ]}
        onOpenAddModal={vi.fn()}
      />
    );
    expect(screen.getByRole('button', { name: /Ver/i })).toBeInTheDocument();
  });

  it('bloquea el botón Numerar DAM en ShipmentDetailPage mientras está EN_TRANSITO y lo habilita en ARRIBADO', () => {
    const qc = new QueryClient();
    mockUseShipmentDetail.mockReturnValue({
      shipment: { ...baseShipment, status: 'EN_TRANSITO', documents: [], events: [] },
      isLoading: false,
      refetch: vi.fn(),
      updateShipment: vi.fn(),
      addDocument: vi.fn(),
      addEvent: vi.fn(),
    });

    const { rerender } = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/customs/shipments/ship-1']}>
          <Routes>
            <Route path="/customs/shipments/:id" element={<ShipmentDetailPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.queryByRole('button', { name: /Numerar DAM/i })).toBeNull();
    expect(screen.getByText(/Registra el Arribo en la Bitácora para habilitar DAM/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Confirmar Arribo/i })).toBeInTheDocument();

    mockUseShipmentDetail.mockReturnValue({
      shipment: { ...baseShipment, status: 'ARRIBADO', documents: [], events: [] },
      isLoading: false,
      refetch: vi.fn(),
      updateShipment: vi.fn(),
      addDocument: vi.fn(),
      addEvent: vi.fn(),
    });

    rerender(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/customs/shipments/ship-1']}>
          <Routes>
            <Route path="/customs/shipments/:id" element={<ShipmentDetailPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    // Si ARRIBADO pero sin agente asignado, pide asignar agente para DAM
    expect(screen.getByRole('button', { name: /Asignar Agente para Numerar DAM/i })).toBeInTheDocument();

    mockUseShipmentDetail.mockReturnValue({
      shipment: {
        ...baseShipment,
        status: 'ARRIBADO',
        customs_broker_id: 'broker-1',
        documents: [],
        events: [],
      },
      isLoading: false,
      refetch: vi.fn(),
      updateShipment: vi.fn(),
      addDocument: vi.fn(),
      addEvent: vi.fn(),
    });

    rerender(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/customs/shipments/ship-1']}>
          <Routes>
            <Route path="/customs/shipments/:id" element={<ShipmentDetailPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByRole('button', { name: /Numerar DAM y Pasar a Despacho/i })).toBeInTheDocument();
    // Abrir modal Completar BL / ETA
    fireEvent.click(screen.getByRole('button', { name: /Completar BL \/ ETA/i }));
    expect(screen.getByText(/Completar Datos de Travesía/i)).toBeInTheDocument();
  });

  it('valida en EditShipmentLogisticsModal B/L sin espacios, vía marítima vs aerolínea, jurisdicción, bloqueo si ya existe B/L y agente', async () => {
    const qc = new QueryClient();
    const onSubmit = vi.fn().mockResolvedValue({});
    const detail: CustomsShipmentDetail = {
      ...baseShipment,
      transport_mode: 'MARITIMO',
      destination_customs: '118',
      documents: [],
      events: [],
    };

    const { rerender } = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <EditShipmentLogisticsModal
            isOpen={true}
            onClose={vi.fn()}
            shipment={detail}
            onSubmit={onSubmit}
          />
        </MemoryRouter>
      </QueryClientProvider>
    );

    const blInput = screen.getByLabelText(/N° Bill of Lading \(B\/L\)/i) as HTMLInputElement;
    const issuerInput = screen.getByLabelText(/Naviera Emisora/i);
    const customsSelect = screen.getByLabelText(/Aduana de Ingreso SUNAT/i);
    const etdInput = screen.getByLabelText(/Fecha de Salida \(ETD\)/i);
    const etaInput = screen.getByLabelText(/Arribo Estimado \(ETA\)/i);
    const submitBtn = screen.getByRole('button', { name: /Guardar Datos de Travesía/i });

    // Limpia espacios y normaliza a mayúsculas automáticamente
    fireEvent.change(blInput, { target: { value: 'cosu 6349123450' } });
    expect(blInput.value).toBe('COSU6349123450');

    // Exige naviera al registrar B/L
    fireEvent.click(submitBtn);
    expect(screen.getByText(/Debes indicar la Naviera emisora/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    // Rechaza aerolínea (LATAM) en vía MARITIMO
    fireEvent.change(issuerInput, { target: { value: 'LATAM Cargo' } });
    fireEvent.change(etdInput, { target: { value: '2026-12-01' } });
    fireEvent.change(etaInput, { target: { value: '2026-12-20' } });
    fireEvent.click(submitBtn);
    expect(screen.getByText(/corresponde a una aerolínea/i)).toBeInTheDocument();

    // Rechaza fechas inválidas ETA < ETD
    fireEvent.change(issuerInput, { target: { value: 'Maersk Line' } });
    fireEvent.change(etdInput, { target: { value: '2026-12-20' } });
    fireEvent.change(etaInput, { target: { value: '2026-12-10' } });
    fireEvent.click(submitBtn);
    expect(screen.getByText(/ETA\) no puede ser anterior a la salida/i)).toBeInTheDocument();

    // Rechaza agente de jurisdicción incompatible (Tacna en Aduana 118 Callao)
    fireEvent.change(etaInput, { target: { value: '2026-12-28' } });
    const brokerSelect = await screen.findByLabelText(/Agente de Aduanas Autorizado/i);
    await vi.waitFor(() => {
      expect(screen.getByRole('option', { name: /0118 — Agencia de Aduanas Callao S\.A\./i })).toBeInTheDocument();
    });
    fireEvent.change(brokerSelect, { target: { value: 'broker-tacna' } });
    fireEvent.click(submitBtn);
    expect(screen.getByText(/jurisdicción compatible/i)).toBeInTheDocument();

    // Rechaza aduana 235 en vía MARITIMO
    fireEvent.change(brokerSelect, { target: { value: 'broker-1' } });
    fireEvent.change(customsSelect, { target: { value: '235' } });
    fireEvent.click(submitBtn);
    expect(screen.getByText(/aduana 235 \(Aérea del Callao\) no corresponde/i)).toBeInTheDocument();

    // Con datos válidos envía payload normalizado incluyendo Agente Aduanero
    fireEvent.change(customsSelect, { target: { value: '118' } });
    fireEvent.click(submitBtn);

    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        bl_number: 'COSU6349123450',
        issuer_name: 'Maersk Line',
        destination_customs: '118',
        customs_broker_id: 'broker-1',
        etd_date: '2026-12-20',
        eta_date: '2026-12-28',
      });
    });

    // Verifica que si ya tiene B/L guardado, el input B/L inicia bloqueado (solo lectura)
    const confirmedDetail: CustomsShipmentDetail = {
      ...detail,
      etd_date: '2026-12-20',
      eta_date: '2026-12-28',
      documents: [
        {
          id: 'doc-bl',
          shipment_id: 'ship-1',
          document_type: 'TRA',
          document_number: 'COSU6349123450',
          issue_date: '2026-12-20',
          issuer_name: 'Maersk Line',
          is_validated: false,
          created_at: '2026-12-20',
        },
      ],
    };
    rerender(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <EditShipmentLogisticsModal
            isOpen={true}
            onClose={vi.fn()}
            shipment={confirmedDetail}
            onSubmit={onSubmit}
          />
        </MemoryRouter>
      </QueryClientProvider>
    );
    expect((screen.getByLabelText(/N° Bill of Lading \(B\/L\)/i) as HTMLInputElement).disabled).toBe(true);
    expect(screen.getByRole('button', { name: /Corregir B\/L y ETD/i })).toBeInTheDocument();
  });

  it('valida en AddDocumentModal archivo obligatorio, normalización, fecha no futura, emisor y duplicados', async () => {
    const onSubmit = vi.fn().mockResolvedValue({});
    render(
      <AddDocumentModal
        isOpen={true}
        onClose={vi.fn()}
        onSubmit={onSubmit}
        defaultSupplierName="Silicon Valley Components Inc."
        existingDocuments={[
          {
            id: 'doc-old',
            shipment_id: 'ship-1',
            document_type: 'FAC',
            document_number: 'INV-DUP-001',
            issue_date: '2026-12-01',
            is_validated: false,
            created_at: '2026-12-01',
          },
        ]}
      />
    );

    const numInput = screen.getByLabelText(/Número de Comprobante \/ Trámite/i) as HTMLInputElement;
    const issuerInput = screen.getByLabelText(/^Emisor$/i) as HTMLInputElement;
    const dateInput = screen.getByLabelText(/Fecha de Emisión/i) as HTMLInputElement;
    const submitBtn = screen.getByRole('button', { name: /Cargar Documento/i });

    // Autocompleta emisor para FAC
    expect(issuerInput.value).toBe('Silicon Valley Components Inc.');

    // Limpia espacios, tildes sueltas y convierte a mayúsculas
    fireEvent.change(numInput, { target: { value: 'invbaewujqwj9j´   ' } });
    expect(numInput.value).toBe('INVBAEWUJQWJ9J');

    // Exige archivo adjunto
    fireEvent.click(submitBtn);
    expect(screen.getByText(/Debes adjuntar el archivo PDF\/imagen/i)).toBeInTheDocument();

    // Cargar archivo simulado
    const fileInput = screen.getByLabelText(/Seleccionar archivo del documento/i) as HTMLInputElement;
    const pdfFile = new File(['%PDF-1.4 mock'], 'Factura_01.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [pdfFile] } });

    await vi.waitFor(() => {
      expect(screen.getByText('Factura_01.pdf')).toBeInTheDocument();
    });

    // Rechaza fecha futura
    fireEvent.change(dateInput, { target: { value: '2099-01-01' } });
    fireEvent.click(submitBtn);
    expect(screen.getByText(/fecha de emisión del documento no puede ser futura/i)).toBeInTheDocument();

    // Rechaza duplicado
    fireEvent.change(dateInput, { target: { value: '2026-12-01' } });
    fireEvent.change(numInput, { target: { value: 'INV-DUP-001' } });
    fireEvent.click(submitBtn);
    expect(screen.getByText(/ya se encuentra adjunto en este expediente/i)).toBeInTheDocument();

    // Envía payload válido limpio
    fireEvent.change(numInput, { target: { value: 'INV-2026-0891' } });
    fireEvent.click(submitBtn);
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          document_type: 'FAC',
          document_number: 'INV-2026-0891',
          issue_date: '2026-12-01',
          issuer_name: 'Silicon Valley Components Inc.',
        })
      );
    });
  });

  it('muestra Editar BL / ETA cuando el paso 1 ya tiene B/L y ETA', () => {
    render(
      <ShipmentHeaderCard
        shipment={{ ...baseShipment, documents: [], events: [] }}
        hasLogisticsCompleted={true}
        onEditLogistics={vi.fn()}
      />
    );
    expect(screen.getByRole('button', { name: /Editar BL \/ ETA/i })).toBeInTheDocument();
  });
});
