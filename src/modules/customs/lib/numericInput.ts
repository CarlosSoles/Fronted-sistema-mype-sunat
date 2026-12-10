import type React from 'react';

/**
 * Límites numéricos sincronizados con los DTOs de Aduanas y la precisión Decimal de PostgreSQL.
 */
export const CUSTOMS_NUMERIC_LIMITS = {
  MAX_QUANTITY: 9_999_999,
  MAX_UNIT_PRICE: 9_999_999.99,
  MAX_FREIGHT_INSURANCE: 99_999_999.99,
  MAX_TOTAL_FOB: 999_999_999.99,
  MAX_LEAD_TIME_DAYS: 365,
} as const;

export interface SanitizeNumericOptions {
  maxIntegerDigits: number;
  maxDecimals?: number;
  max?: number;
  integerOnly?: boolean;
}

/**
 * Bloquea teclas que producen signos negativos, positivos o notación científica en inputs numéricos.
 */
export function blockInvalidNumericKeys(
  e: React.KeyboardEvent<HTMLInputElement>,
  integerOnly = false,
): void {
  const blocked = integerOnly ? ['-', '+', 'e', 'E', '.', ','] : ['-', '+', 'e', 'E'];
  if (blocked.includes(e.key)) {
    e.preventDefault();
  }
}

/**
 * Impide pegar cadenas no numéricas, signos negativos o notación científica.
 */
export function blockInvalidNumericPaste(
  e: React.ClipboardEvent<HTMLInputElement>,
  integerOnly = false,
): void {
  const raw = e.clipboardData.getData('text').trim();
  const pattern = integerOnly ? /^\d+$/ : /^\d+([.,]\d*)?$/;
  if (!raw || !pattern.test(raw)) {
    e.preventDefault();
  }
}

/**
 * Normaliza una entrada numérica positiva limitando dígitos enteros, decimales y tope máximo.
 */
export function sanitizePositiveNumericString(
  raw: string,
  { maxIntegerDigits, maxDecimals = 2, max, integerOnly = false }: SanitizeNumericOptions,
): string {
  const withoutSigns = raw.replace(/[-+eE\s]/g, '').replace(/,/g, '.');
  const cleaned = integerOnly
    ? withoutSigns.replace(/\D/g, '')
    : withoutSigns.replace(/[^0-9.]/g, '');

  if (!cleaned) return '';

  const [rawInt = '', ...rest] = cleaned.split('.');
  let intPart = rawInt.slice(0, maxIntegerDigits);
  if (intPart.length > 1) {
    intPart = intPart.replace(/^0+/, '') || '0';
  }

  let result = intPart;
  if (!integerOnly && (cleaned.includes('.') || rest.length > 0)) {
    const decimals = rest.join('').slice(0, maxDecimals);
    result = `${intPart || '0'}.${decimals}`;
  }

  if (max !== undefined) {
    const numeric = parseFloat(result);
    if (Number.isFinite(numeric) && numeric > max) {
      return String(max);
    }
  }

  return result;
}

export function parseNumericText(raw: string, integerOnly = false): number {
  if (!raw) return 0;
  const parsed = integerOnly ? parseInt(raw, 10) : parseFloat(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}
