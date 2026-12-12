import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { DoubleEntryBalanceCard } from '@/modules/accounting/components/DoubleEntryBalanceCard';

afterEach(cleanup);

/**
 * CP-CON-02-FE-03 · Indicador de partida doble.
 *
 * Comprueba el componente que avisa si un asiento está cuadrado. Es la única
 * validación visual que el contador ve antes de registrar.
 */
describe('CP-CON-02-FE-03 | Indicador de partida doble', () => {
  it('CP-CON-02-FE-03-01 | Escenario principal: asiento cuadrado', () => {
    render(<DoubleEntryBalanceCard totalDebe={500} totalHaber={500} />);
    expect(screen.getByText(/correctamente balanceado/i)).toBeTruthy();
    expect(screen.queryByText(/Descuadre detectado/i)).toBeNull();
  });

  it('CP-CON-02-FE-03-02 | Escenario de error: asiento descuadrado', () => {
    render(<DoubleEntryBalanceCard totalDebe={500} totalHaber={400} />);
    expect(screen.getByText(/Descuadre detectado/i)).toBeTruthy();
    expect(screen.queryByText(/correctamente balanceado/i)).toBeNull();
  });

  it('CP-CON-02-FE-03-03 | Escenario de borde: ambos totales en cero', () => {
    render(<DoubleEntryBalanceCard totalDebe={0} totalHaber={0} />);
    expect(screen.getByText(/correctamente balanceado/i)).toBeTruthy();
  });
});
