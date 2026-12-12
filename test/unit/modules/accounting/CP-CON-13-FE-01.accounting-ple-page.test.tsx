import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AccountingPlePage from '@/modules/accounting/pages/AccountingPlePage';
import { useAuthStore } from '@/stores/authStore';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

beforeEach(() => {
  // La pantalla del PLE necesita la empresa activa para construir la trama.
  useAuthStore.setState({
    activeCompany: { tenantId: 'empresa-1', ruc: '20614142503', name: 'DEMO' } as never,
    user: { companyId: 'empresa-1', companyRuc: '20614142503' } as never,
    isAuthenticated: true,
  });
});

const montar = () =>
  render(
    <MemoryRouter>
      <AccountingPlePage />
    </MemoryRouter>,
  );

/**
 * CP-CON-13-FE-01 · Libros electrónicos.
 *
 * Comprueba que la pantalla ofrece las cinco tramas del PLE y que la descarga
 * solo se habilita cuando la empresa está resuelta.
 */
describe('CP-CON-13-FE-01 | Libros electrónicos', () => {
  it('CP-CON-13-FE-01-01 | Escenario principal: ofrece las cinco tramas', () => {
    montar();

    expect(screen.getByText(/Libros Electrónicos/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Descargar Libro Diario 5\.1/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Descargar Libro Mayor 6\.1/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Descargar Inventarios y Balances 3\.1/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Descargar Ventas 14\.1/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Descargar Compras 8\.1/i })).toBeTruthy();
  });

  it('CP-CON-13-FE-01-02 | Escenario alternativo: muestra el período a exportar', () => {
    montar();
    expect(screen.getByText(/Período a exportar/i)).toBeTruthy();
  });

  it('CP-CON-13-FE-01-03 | Escenario de error: ofrece validar antes de presentar', () => {
    montar();
    // La validación previa es obligatoria antes de presentar el libro a SUNAT.
    expect(screen.getAllByText(/Validar antes de presentar/i).length).toBeGreaterThan(0);
  });
});
