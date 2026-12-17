import { describe, expect, it } from 'vitest';
import {
  RUC_LONGITUD,
  getRucProveedorError,
  rucProveedorValido,
  sanearRuc,
} from '@/modules/purchases/validators/rucProveedor';

describe('sanearRuc', () => {
  it('elimina letras, guiones y espacios (lo que el campo aceptaba antes)', () => {
    expect(sanearRuc('asasasassa')).toBe('');
    expect(sanearRuc('20-100-070-970')).toBe('20100070970');
    expect(sanearRuc(' 20100070970 ')).toBe('20100070970');
    expect(sanearRuc('abc2010x0070970')).toBe('20100070970');
  });

  it('recorta a 11 dígitos sin perder el prefijo', () => {
    expect(sanearRuc('201000709709999')).toBe('20100070970');
    expect(sanearRuc('201000709709999')).toHaveLength(RUC_LONGITUD);
  });
});

describe('getRucProveedorError', () => {
  it('exige el RUC cuando está vacío', () => {
    expect(getRucProveedorError('')).toContain('obligatorio');
    expect(getRucProveedorError('   ')).toContain('obligatorio');
  });

  it('rechaza letras en lugar de dígitos', () => {
    expect(getRucProveedorError('asasasassa')).toContain('sólo admite números');
    expect(getRucProveedorError('2010007097O')).toContain('sólo admite números');
  });

  it('informa cuántos dígitos faltan', () => {
    expect(getRucProveedorError('123')).toContain('faltan 8');
    expect(getRucProveedorError('2010007097')).toContain('faltan 1');
  });

  it('rechaza longitudes mayores a 11', () => {
    expect(getRucProveedorError('201000709701')).toContain('exactamente 11');
  });

  it('rechaza prefijos que SUNAT no asigna a contribuyentes', () => {
    expect(getRucProveedorError('30100070970')).toContain('empezar con 10, 15, 16, 17 o 20');
    expect(getRucProveedorError('99100070970')).toContain('empezar con 10, 15, 16, 17 o 20');
  });

  it('rechaza un RUC con prefijo válido pero dígito verificador incorrecto', () => {
    expect(getRucProveedorError('20601012342')).toContain('Módulo 11');
    expect(getRucProveedorError('20100070971')).toContain('Módulo 11');
  });

  it.each([
    '20100070970', // persona jurídica (SUNAT)
    '20601012341', // persona jurídica (SUNAT)
    '20553510661', // persona jurídica (SUNAT)
    '10123456781', // persona natural con DNI
    '10426026495', // persona natural con DNI
  ])('acepta el RUC peruano válido %s', (ruc) => {
    expect(getRucProveedorError(ruc)).toBeNull();
    expect(rucProveedorValido(ruc)).toBe(true);
  });

  it('acepta los prefijos 10, 15, 16, 17 y 20', () => {
    const prefijos = ['10', '15', '16', '17', '20'];
    for (const prefijo of prefijos) {
      // Los 10 primeros dígitos parten del prefijo y el módulo 11 se recalcula
      // aquí mismo para no atar el test a un número concreto.
      const primerosDiez = `${prefijo}00000000`;
      const verificador = digitoVerificador(primerosDiez);
      const ruc = `${primerosDiez}${verificador}`;
      expect(ruc).toHaveLength(RUC_LONGITUD);
      expect(getRucProveedorError(ruc)).toBeNull();
    }
  });
});

/** Dígito verificador módulo 11 calculado al margen del código de producción. */
function digitoVerificador(primerosDiez: string): number {
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const suma = [...primerosDiez].reduce((acc, d, i) => acc + Number(d) * pesos[i], 0);
  const resto = 11 - (suma % 11);
  if (resto === 10) return 0;
  if (resto === 11) return 1;
  return resto;
}
