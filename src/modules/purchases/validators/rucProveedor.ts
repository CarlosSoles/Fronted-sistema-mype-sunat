/**
 * Validación del RUC del proveedor nacional (Operación 02 SUNAT).
 *
 * La aritmética del módulo 11 no se reimplementa aquí: se delega en
 * `validateRucModulo11` (auth/validators), que es la copia que ya usa el
 * registro de empresas y el módulo SIRE. Este archivo aporta lo que faltaba
 * para el formulario de compras:
 *
 *  - `sanearRuc`: la entrada del usuario nunca puede contener letras ni pasar
 *    de 11 caracteres (hoy el campo aceptaba "asasasassa").
 *  - `getRucProveedorError`: un mensaje por causa (vacío, longitud, prefijo,
 *    dígito verificador) en lugar de un único "RUC inválido".
 *
 * Prefijos vigentes en SUNAT según el tipo de contribuyente:
 *   10 → persona natural con DNI
 *   15 → persona natural con documento distinto al DNI (carné de extranjería)
 *   16 → persona natural no domiciliada
 *   17 → persona natural / sujeto asignado por normativa específica
 *   20 → persona jurídica (empresa, sociedad, asociación, etc.)
 */

import { validateRucModulo11 } from '@/modules/auth/validators/rucValidator';

/** Longitud oficial del RUC peruano. */
export const RUC_LONGITUD = 11;

/** Prefijos iniciales admitidos por SUNAT. */
export const PREFIJOS_RUC_VALIDOS = ['10', '15', '16', '17', '20'] as const;

/**
 * Normaliza lo que escribe el usuario: sólo dígitos y como máximo 11.
 * Se aplica en cada `onChange`, de modo que pegar "20-100-070-970" también
 * funcione y una letra no llegue nunca al estado del formulario.
 */
export const sanearRuc = (valor: string): string =>
  valor.replace(/\D/g, '').slice(0, RUC_LONGITUD);

/**
 * Devuelve el motivo por el que el RUC no es válido, o `null` si lo es.
 * El orden de las comprobaciones es el que necesita el usuario para corregir:
 * primero presencia, luego caracteres, longitud, prefijo y por último el
 * dígito verificador.
 */
export const getRucProveedorError = (valor: string): string | null => {
  const ruc = valor.trim();

  if (!ruc) {
    return 'El RUC del proveedor es obligatorio (11 dígitos numéricos).';
  }
  if (/\D/.test(ruc)) {
    return 'El RUC sólo admite números: sin letras, guiones ni espacios.';
  }
  if (ruc.length < RUC_LONGITUD) {
    const faltan = RUC_LONGITUD - ruc.length;
    return `El RUC debe tener 11 dígitos; faltan ${faltan}.`;
  }
  if (ruc.length > RUC_LONGITUD) {
    return 'El RUC debe tener exactamente 11 dígitos.';
  }
  if (!PREFIJOS_RUC_VALIDOS.includes(ruc.slice(0, 2) as (typeof PREFIJOS_RUC_VALIDOS)[number])) {
    return 'El RUC debe empezar con 10, 15, 16, 17 o 20 según el tipo de contribuyente.';
  }
  if (!validateRucModulo11(ruc)) {
    return 'El RUC no supera la validación del dígito verificador (Módulo 11).';
  }
  return null;
};

/** Atajo booleano para habilitar/deshabilitar acciones del formulario. */
export const rucProveedorValido = (valor: string): boolean =>
  getRucProveedorError(valor) === null;
