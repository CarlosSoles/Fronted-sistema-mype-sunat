import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NationalPurchaseModal } from '@/modules/purchases/components/NationalPurchaseModal';
import { purchasesApi } from '@/modules/purchases/services/purchasesApi';
import { masterDataApi } from '@/modules/customs/services/masterDataApi';

vi.mock('@/modules/purchases/services/purchasesApi', () => ({
  purchasesApi: { createPurchase: vi.fn(async () => ({ id: 'compra-1' })) },
}));

vi.mock('@/modules/inventory/services/inventoryApi', () => ({
  inventoryApi: {
    getAllProducts: vi.fn(async () => []),
    getStockBalances: vi.fn(async () => ({
      totalValuationPen: 0,
      totalItemsCount: 0,
      balances: [],
    })),
  },
}));

const proveedorMaestro = {
  id: 'partner-1',
  doc_type: '6',
  doc_number: '20100070970',
  legal_name: 'Distribuidora Lima S.A.C.',
  roles: ['PROVEEDOR'],
  is_active: true,
};

vi.mock('@/modules/customs/services/masterDataApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/modules/customs/services/masterDataApi')>();
  return {
    ...actual,
    masterDataApi: {
      ...actual.masterDataApi,
      getPartners: vi.fn(async () => ([] as unknown[])),
    },
  };
});

const queries: QueryClient[] = [];

const montar = () => {
  const onClose = vi.fn();
  const onSuccess = vi.fn();
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  queries.push(queryClient);
  render(
    <QueryClientProvider client={queryClient}>
      <NationalPurchaseModal isOpen onClose={onClose} onSuccess={onSuccess} />
    </QueryClientProvider>,
  );
  return { onClose, onSuccess };
};

const campoRuc = () => screen.getByLabelText(/RUC del Proveedor/i);

/** Completa todo lo que el formulario exige, salvo el RUC, que decide cada test. */
const completarFormulario = async (user: ReturnType<typeof userEvent.setup>, ruc: string) => {
  await user.type(campoRuc(), ruc);
  await user.type(
    screen.getByPlaceholderText(/Inversiones y Servicios Industriales/i),
    'Distribuidora Lima S.A.C.',
  );
  await user.type(screen.getByPlaceholderText('ej: 0012345'), '0001234');
  await user.type(screen.getByPlaceholderText('SKU-XXXX'), 'CEM-001');
  const [, costo] = screen.getAllByRole('spinbutton');
  await user.type(costo, '10');
};

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
  queries.splice(0).forEach((query) => query.clear());
});

describe('NationalPurchaseModal · RUC del proveedor', () => {
  it('no admite letras: el campo queda vacío al teclear "asasasassa"', async () => {
    const user = userEvent.setup();
    montar();

    await user.type(campoRuc(), 'asasasassa');

    expect(campoRuc()).toHaveValue('');
  });

  it('limpia guiones y espacios al pegar un RUC con formato', async () => {
    const user = userEvent.setup();
    montar();

    await user.type(campoRuc(), '20-100-070-970');

    expect(campoRuc()).toHaveValue('20100070970');
  });

  it('muestra el error del dígito verificador al salir del campo', async () => {
    const user = userEvent.setup();
    montar();

    await user.type(campoRuc(), '20100070971');
    await user.tab();

    expect(await screen.findByText(/Módulo 11/)).toBeInTheDocument();
    expect(campoRuc()).toHaveAttribute('aria-invalid', 'true');
  });

  it('indica cuántos dígitos faltan cuando el RUC está incompleto', async () => {
    const user = userEvent.setup();
    montar();

    await user.type(campoRuc(), '123');
    await user.tab();

    expect(await screen.findByText(/faltan 8/i)).toBeInTheDocument();
  });

  it('no muestra error mientras el usuario no haya tocado el campo', () => {
    montar();

    expect(screen.queryByText(/obligatorio/i)).toBeNull();
    expect(campoRuc()).toHaveAttribute('aria-invalid', 'false');
  });

  it('bloquea el registro con RUC inválido y no llama al API', async () => {
    const user = userEvent.setup();
    montar();

    await completarFormulario(user, '20100070971');
    await user.click(screen.getByRole('button', { name: /Registrar Compra y Movimiento/i }));

    await waitFor(() => expect(screen.getAllByText(/Módulo 11/).length).toBeGreaterThan(0));
    expect(purchasesApi.createPurchase).not.toHaveBeenCalled();
  });

  it('registra la compra cuando el RUC supera el módulo 11', async () => {
    const user = userEvent.setup();
    const { onSuccess } = montar();

    await completarFormulario(user, '20100070970');
    await user.click(screen.getByRole('button', { name: /Registrar Compra y Movimiento/i }));

    await waitFor(() =>
      expect(purchasesApi.createPurchase).toHaveBeenCalledWith(
        expect.objectContaining({ supplierDocNumber: '20100070970' }),
      ),
    );
    expect(onSuccess).toHaveBeenCalled();
  });

  it('busca en el maestro y autocompleta al elegir un proveedor', async () => {
    vi.mocked(masterDataApi.getPartners).mockResolvedValue([proveedorMaestro] as never);
    const user = userEvent.setup();
    montar();

    await user.type(campoRuc(), '2010');
    const opcion = await screen.findByRole('button', { name: /Distribuidora Lima/i }, { timeout: 3000 });
    await user.click(opcion);

    expect(campoRuc()).toHaveValue('20100070970');
    expect(
      screen.getByPlaceholderText(/Inversiones y Servicios Industriales/i),
    ).toHaveValue('Distribuidora Lima S.A.C.');
  });

  it('registra la compra indicando que los precios incluyen IGV', async () => {
    const user = userEvent.setup();
    montar();

    await completarFormulario(user, '20100070970');
    await user.click(screen.getByRole('checkbox', { name: /incluyen IGV/i }));
    await user.click(screen.getByRole('button', { name: /Registrar Compra y Movimiento/i }));

    await waitFor(() =>
      expect(purchasesApi.createPurchase).toHaveBeenCalledWith(
        expect.objectContaining({ supplierDocNumber: '20100070970', pricesIncludeIgv: true }),
      ),
    );
  });
});
