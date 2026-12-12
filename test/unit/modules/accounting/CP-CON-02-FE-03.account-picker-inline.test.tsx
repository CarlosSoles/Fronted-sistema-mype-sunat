import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AccountPickerInline } from '@/modules/accounting/components/AccountPickerInline';

afterEach(cleanup);

const cuentas = [
  { code: '1011', name: 'Caja principal', element: 'Activo', nature: 'Deudora', parentCode: '101', level: 4, isActive: true },
  { code: '1041', name: 'Cuentas corrientes operativas', element: 'Activo', nature: 'Deudora', parentCode: '104', level: 4, isActive: true },
  { code: '12121', name: 'Facturas por cobrar', element: 'Activo', nature: 'Deudora', parentCode: '1212', level: 5, isActive: true },
] as never;

const montar = (onChange = vi.fn()) =>
  render(<AccountPickerInline accounts={cuentas} value="" onChange={onChange} idPrefijo="prueba" />);

/**
 * CP-CON-02-FE-03 · Selector de cuenta del formulario de asiento.
 *
 * Comprueba el buscador embebido: filtra por código y por nombre, y entrega el
 * código de la cuenta elegida. Sustituye al panel flotante, que se cerraba al
 * desplazarlo dentro del modal.
 */
describe('CP-CON-02-FE-03 | Selector de cuenta del asiento', () => {
  it('CP-CON-02-FE-03-01 | Escenario principal: filtra por código', async () => {
    montar();
    const buscador = screen.getByRole('combobox');

    fireEvent.focus(buscador);
    fireEvent.change(buscador, { target: { value: '12121' } });

    expect(await screen.findByText('Facturas por cobrar')).toBeTruthy();
    expect(screen.queryByText('Caja principal')).toBeNull();
  });

  it('CP-CON-02-FE-03-02 | Escenario alternativo: filtra por nombre y entrega el código', async () => {
    const alCambiar = vi.fn();
    montar(alCambiar);
    const buscador = screen.getByRole('combobox');

    fireEvent.focus(buscador);
    fireEvent.change(buscador, { target: { value: 'caja' } });

    const opcion = await screen.findByRole('option', { name: /Caja principal/i });
    fireEvent.click(opcion);

    expect(alCambiar).toHaveBeenCalledWith('1011');
  });

  it('CP-CON-02-FE-03-03 | Escenario de error: avisa cuando no hay coincidencias', async () => {
    montar();
    const buscador = screen.getByRole('combobox');

    fireEvent.focus(buscador);
    fireEvent.change(buscador, { target: { value: 'zzz' } });

    expect(await screen.findByText(/Sin cuentas que coincidan/i)).toBeTruthy();
  });
});
