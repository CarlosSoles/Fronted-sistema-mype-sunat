import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PartnerFormDialog, partnerApiError } from '@/modules/customs/components/PartnerFormDialog';
import { errorDatosTercero, documentoTerceroValido } from '@/modules/customs/libPartnerValidation';
import { apiClient } from '@/lib/axios';

const valid = { docType: '6', docNumber: '20100070970', legalName: 'Cliente', tradeName: '', countryCode: 'PE', email: '', phone: '' };

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('maestro: validación compartida', () => {
  it.each([['1', '12345678'], ['6', '20100070970'], ['4', 'CE-123'], ['0', 'US-ABC']])('preserva %s %s', (t, n) =>
    expect(documentoTerceroValido(t, n)).toBe(true),
  );
  it.each([['1', '1234567'], ['1', '123456789'], ['1', '1234567A'], ['6', '20100070971'], ['0', ''], ['4', '']])('rechaza %s %s', (t, n) =>
    expect(documentoTerceroValido(t, n)).toBe(false),
  );
  it.each([
    { legalName: ' ' },
    { legalName: '00' },
    { legalName: 'Juan123 Perez!!' },
    { legalName: 'x'.repeat(201) },
    { tradeName: ' ' },
    { tradeName: 'Tienda 2026 Ventas 123' },
    { tradeName: 'x'.repeat(201) },
    { countryCode: 'PER' },
    { countryCode: 'P3' },
    { email: 'incorrecto' },
    { email: 'a@@b.com' },
    { email: 'juan.@empresa.com' },
    { email: 'juan..perez@empresa.com' },
    { email: 'juan@empresa' },
    { email: 'juan@empresa.c' },
    { phone: '99988AB77' },
  ])('valida %j', (patch) => expect(errorDatosTercero({ ...valid, ...patch })).toBeTruthy());

  it('acepta formatos válidos de nombres, correo, teléfono y país ISO-2', () => {
    expect(
      errorDatosTercero({
        ...valid,
        legalName: 'Ferretería Los Andes S.A.C.',
        tradeName: 'Los Andes & Hijos',
        countryCode: 'PE',
        email: 'ventas.lima@los-andes.com.pe',
        phone: '+51 999888777',
      }),
    ).toBeUndefined();
  });

  it('bloquea guardar y muestra error por tipo en el diálogo real', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <PartnerFormDialog onClose={vi.fn()} initialDocument="12345678" initialName="Cliente" />
      </QueryClientProvider>,
    );
    expect(screen.getByRole('button', { name: 'Guardar tercero' })).toBeEnabled();
    fireEvent.change(screen.getByLabelText('Número'), { target: { value: '1234567' } });
    expect(screen.getByRole('alert')).toHaveTextContent('DNI de 8 dígitos');
    expect(screen.getByRole('button', { name: 'Guardar tercero' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Tipo de documento'), { target: { value: '4' } });
    fireEvent.change(screen.getByLabelText('Número'), { target: { value: 'CE-123' } });
    expect(screen.getByRole('button', { name: 'Guardar tercero' })).toBeEnabled();
    qc.clear();
  });

  it('conserva el valor escrito y muestra error si un RUC empieza con 0', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <PartnerFormDialog onClose={vi.fn()} initialDocument="20100070970" initialName="Cliente" />
      </QueryClientProvider>,
    );
    const numero = screen.getByLabelText('Número') as HTMLInputElement;
    fireEvent.change(numero, { target: { value: '0' } });
    expect(numero.value).toBe('0');
    expect(screen.getByText(/debe iniciar con 1 o 2/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar tercero' })).toBeDisabled();
    qc.clear();
  });

  it('no trunca ni elimina caracteres del DNI y bloquea guardar', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <PartnerFormDialog onClose={vi.fn()} initialDocument="12345678" initialName="Cliente" />
      </QueryClientProvider>,
    );
    const numero = screen.getByLabelText('Número') as HTMLInputElement;
    fireEvent.change(numero, { target: { value: '123456789' } });
    expect(numero.value).toBe('123456789');
    expect(screen.getByRole('alert')).toHaveTextContent(/exactamente 8 dígitos/i);
    expect(screen.getByRole('button', { name: 'Guardar tercero' })).toBeDisabled();

    fireEvent.change(numero, { target: { value: '1234567A' } });
    expect(numero.value).toBe('1234567A');
    expect(screen.getByRole('alert')).toHaveTextContent(/solo admite números/i);
    expect(screen.getByRole('button', { name: 'Guardar tercero' })).toBeDisabled();
    qc.clear();
  });

  it('no muestra errores en rojo antes de interactuar y los revela al intentar guardar', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <PartnerFormDialog onClose={vi.fn()} />
      </QueryClientProvider>,
    );
    expect(screen.queryAllByRole('alert')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Guardar tercero' }));
    expect(screen.getAllByRole('alert').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole('button', { name: 'Guardar tercero' })).toBeDisabled();
    qc.clear();
  });

  it('usa select ISO 3166-1 alfa-2 para país y formatea errores de API sin [object Object]', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const postSpy = vi.spyOn(apiClient, 'post').mockRejectedValueOnce({
      response: {
        status: 400,
        data: {
          message: [{ field: 'email', rule: 'isEmail', message: 'El correo no es válido en servidor' }],
        },
      },
    });
    expect(
      partnerApiError({
        response: { data: { message: [{ field: 'email', rule: 'isEmail', message: 'Correo inválido' }] } },
      }),
    ).not.toContain('[object Object]');

    render(
      <QueryClientProvider client={qc}>
        <PartnerFormDialog onClose={vi.fn()} initialDocument="20100070970" initialName="Cliente" />
      </QueryClientProvider>,
    );
    const pais = screen.getByLabelText('País (ISO ej. PE, CN, US)');
    expect(pais.tagName).toBe('SELECT');
    expect(pais).toHaveValue('PE');

    fireEvent.change(screen.getByLabelText('Email de contacto'), { target: { value: 'ok@empresa.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar tercero' }));

    await waitFor(() => expect(postSpy).toHaveBeenCalled());
    const alerta = await screen.findByText(/El correo no es válido en servidor/i);
    expect(alerta).toBeInTheDocument();
    expect(document.body.textContent).not.toContain('[object Object]');
    qc.clear();
  });

  it('en edición permite eliminar/desactivar mediante DELETE /master-data/partners/:id', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: [] } as never);
    const deleteSpy = vi.spyOn(apiClient, 'delete').mockResolvedValueOnce({ data: {} } as never);
    const onClose = vi.fn();

    render(
      <QueryClientProvider client={qc}>
        <PartnerFormDialog
          onClose={onClose}
          partner={{
            id: 'partner-99',
            company_id: 'c1',
            doc_type: '6',
            doc_number: '20100070970',
            legal_name: 'Empresa Prueba',
            country_code: 'PE',
            roles: ['CLIENTE'],
            is_active: true,
          }}
        />
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Eliminar \/ desactivar/i }));
    fireEvent.click(screen.getByRole('button', { name: /Confirmar eliminación/i }));

    await waitFor(() => expect(deleteSpy).toHaveBeenCalledWith('/master-data/partners/partner-99'));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    qc.clear();
  });
});
