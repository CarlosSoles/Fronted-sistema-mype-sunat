import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { apiClient } from '@/lib/axios';
import { useAuthStore } from '@/stores/authStore';
import InvoiceEmissionPage from '@/modules/invoices/pages/InvoiceEmissionPage';
import { InvoiceEmissionForm } from '@/modules/invoices/components/InvoiceEmissionForm';
import { InvoiceItemsGrid } from '@/modules/invoices/components/InvoiceItemsGrid';
import { InvoiceIssuerConfigForm } from '@/modules/invoices/components/InvoiceIssuerConfigForm';
import { InvoiceSeriesForm } from '@/modules/invoices/components/InvoiceSeriesForm';
import { actualizarItem, itemDesdeProducto } from '@/modules/invoices/lib/invoiceItems';
import { invoicesApi } from '@/modules/invoices/services/invoicesApi';
import { useState } from 'react';

vi.mock('@/lib/axios', () => ({ apiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));
vi.mock('@/modules/invoices/components/RetencionMaestro', () => ({ RetencionMaestro: () => null }));
vi.mock('@/modules/invoices/services/invoicesApi', () => ({
  invoicesApi: {
    emitirComprobante: vi.fn(),
    getInvoices: vi.fn(async () => ({ data: [], totalPages: 1 })),
    getSaldoNota: vi.fn(),
    getInvoiceById: vi.fn(),
  },
}));
vi.mock('@/modules/invoices/services/inventoryProductsApi', () => ({
  cargarProductosAlmacen: vi.fn(async () => [
    {
      sku: 'CLV-2',
      descripcion: 'Clavo 2 pulgadas',
      unidad: 'NIU',
      valorUnitario: 7.75,
      precioUnitario: 9.15,
      afectacion: '10',
      stock: 50,
      vendible: true,
    },
  ]),
}));

const clients: QueryClient[] = [];
const wrap = (ui: React.ReactNode) => {
  const q = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  clients.push(q);
  return render(
    <QueryClientProvider client={q}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
};

beforeEach(() => {
  vi.clearAllMocks();
  useAuthStore.setState({
    user: { id: 'admin', email: 'admin@example.invalid', role: 'ADMIN' },
    activeCompany: { tenantId: 't1', ruc: '20614142503', razonSocial: 'Empresa Demo' },
    token: 'tok',
  });
  vi.mocked(apiClient.get).mockImplementation(async (url) => ({
    data: String(url).includes('/invoices/config')
      ? { series: [{ document_type: '01', series: 'F001', is_active: true }, { document_type: '07', series: 'FC01', is_active: true }] }
      : [],
  }));
});

afterEach(() => {
  cleanup();
  clients.splice(0).forEach((c) => c.clear());
});

describe('Punto 2 — Emisión: cantidad sin conversión silenciosa y tope de stock', () => {
  it('no convierte -5 en 5 ni trunca 2.5 en NIU; define max por stock e invalida 999999999 en total', async () => {
    wrap(<InvoiceEmissionPage />);
    const buscador = await screen.findByLabelText('Buscar producto');
    fireEvent.change(buscador, { target: { value: 'CLV' } });
    fireEvent.click(await screen.findByRole('button', { name: /CLV-2/ }));

    const qty = screen.getByLabelText('Cantidad de la línea 1') as HTMLInputElement;
    expect(qty.max).toBe('50');

    // Negativo: conserva -5 y muestra error junto al campo
    fireEvent.change(qty, { target: { value: '-5' } });
    expect(qty.value).toBe('-5');
    expect(qty).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('La cantidad debe ser mayor que cero.')).toBeInTheDocument();

    // Decimal en NIU: conserva 2.5 y muestra error junto al campo
    fireEvent.change(qty, { target: { value: '2.5' } });
    expect(qty.value).toBe('2.5');
    expect(screen.getByText('La cantidad debe ser entera y positiva para esta unidad.')).toBeInTheDocument();

    // Supera el stock: muestra error junto al campo, invalida la línea y no calcula S/ 9149999990.85
    fireEvent.change(qty, { target: { value: '999999999' } });
    expect(qty.value).toBe('999999999');
    expect(screen.getByText(/hay 50/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Total inválido de la línea 1')).toHaveTextContent('—');
    expect(document.body.textContent).not.toContain('9149999990.85');
    expect(invoicesApi.emitirComprobante).not.toHaveBeenCalled();
  });
});

describe('Punto 3 — Notas: cantidad 0 con mensaje, DNI sin borrar letras y validación de razón social', () => {
  it('cantidad 0 en Notas muestra «La cantidad debe ser mayor que cero.» bajo el campo', () => {
    function NotaGrid() {
      const [items, setItems] = useState([
        itemDesdeProducto({ sku: 'CLV-2', descripcion: 'Clavo', unidad: 'NIU', valorUnitario: 10, afectacion: '10' }, 'l1'),
      ]);
      return (
        <InvoiceItemsGrid
          esNota
          items={items}
          onCambiar={(idx, patch) => setItems((prev) => [...actualizarItem(prev, idx, patch)])}
          onEliminar={vi.fn()}
        />
      );
    }

    render(<NotaGrid />);
    const qty = screen.getByLabelText('Cantidad de la línea 1') as HTMLInputElement;
    fireEvent.change(qty, { target: { value: '0' } });
    expect(qty.value).toBe('0');
    expect(screen.getByText('La cantidad debe ser mayor que cero.')).toBeInTheDocument();
    expect(screen.getByLabelText('Total inválido de la línea 1')).toHaveTextContent('—');
  });

  it('DNI del comprador no elimina letras en silencio y razón social valida nombre como en Terceros', async () => {
    wrap(<InvoiceEmissionForm soloNotas />);
    const doc = (await screen.findByLabelText('DNI / documento del comprador')) as HTMLInputElement;
    const razon = screen.getByLabelText('Razón social / nombre') as HTMLInputElement;

    fireEvent.change(doc, { target: { value: '1234567A' } });
    expect(doc.value).toBe('1234567A');
    expect(screen.getByText(/solo admite dígitos/i)).toBeInTheDocument();

    fireEvent.change(razon, { target: { value: 'Juan123 Perez!!' } });
    expect(razon.value).toBe('Juan123 Perez!!');
    expect(screen.getByText(/no debe contener dígitos ni símbolos ajenos a un nombre/i)).toBeInTheDocument();

    fireEvent.change(razon, { target: { value: 'Tienda 2026 Ventas 123' } });
    expect(screen.getByText(/no debe contener dígitos/i)).toBeInTheDocument();
  });
});

describe('Punto 4 — Configuración: RUC emisor (M1) y último correlativo usado', () => {
  it('RUC emisor (M1) valida 2061414250A junto al campo antes de permitir guardar', () => {
    const guardar = vi.fn();
    render(
      <InvoiceIssuerConfigForm
        ruc="20614142503"
        config={{ ruc: '20614142503', origen_ruc: 'company', entorno: 'MOCK' } as never}
        guardar={guardar}
      />,
    );
    const input = screen.getByLabelText('RUC emisor (M1)') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '2061414250A' } });
    expect(input.value).toBe('2061414250A');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('El RUC emisor debe tener exactamente 11 dígitos o quedar vacío para limpiar.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar configuración' })).toBeDisabled();
    fireEvent.submit(input.closest('form')!);
    expect(guardar).not.toHaveBeenCalled();
  });

  it('Último correlativo usado rechaza -5 y 999999999 con mensaje junto al campo y bloquea envío', async () => {
    wrap(<InvoiceSeriesForm />);
    const serie = await screen.findByLabelText('Nueva serie');
    const correlativo = screen.getByLabelText('Último correlativo usado') as HTMLInputElement;
    fireEvent.change(serie, { target: { value: 'F002' } });

    fireEvent.change(correlativo, { target: { value: '-5' } });
    expect(correlativo).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText(/mayor o igual a 0/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar serie' })).toBeDisabled();

    fireEvent.change(correlativo, { target: { value: '999999999' } });
    expect(correlativo).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText(/entre 0 y 99999999/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar serie' })).toBeDisabled();

    fireEvent.submit(correlativo.closest('form')!);
    expect(apiClient.post).not.toHaveBeenCalled();
  });
});
