import { roundDetraccion } from './invoiceRetentions';
import { round2 } from './invoiceTaxes';
import type { MedioPagoVenta } from '../types/invoiceEmision.types';

export const NOMBRES_MEDIO_PAGO: Record<MedioPagoVenta, string> = {
  EFECTIVO: 'Efectivo',
  YAPE: 'Yape',
  PLIN: 'Plin',
  TARJETA: 'Tarjeta',
  TRANSFERENCIA: 'Transferencia',
  DEPOSITO: 'Depósito',
  CHEQUE: 'Cheque',
};

export function etiquetaMedioPago(medio?: string | null): string | null {
  if (!medio) return null;
  const clave = medio.trim().toUpperCase() as MedioPagoVenta;
  return NOMBRES_MEDIO_PAGO[clave] ?? medio;
}

export function etiquetaFormaPago(
  formaPago?: 'Contado' | 'Credito' | null,
  cuotasCount = 0,
  medioPago?: string | null,
  singularPluralCuotas = false,
): string {
  if (formaPago === 'Credito') {
    const sufijo = singularPluralCuotas && cuotasCount === 1 ? 'cuota' : 'cuotas';
    return `Crédito (${cuotasCount} ${sufijo})`;
  }
  if (formaPago === 'Contado') {
    const medio = etiquetaMedioPago(medioPago);
    return medio ? `Contado · ${medio}` : 'Contado';
  }
  return 'Forma de pago no registrada';
}

/** Solo presentación bancaria; nunca usar para cuotas, payload o XML. */
export function pagoSegunDeposito(total: number, detraccion: number, retencion = 0) {
 const depositoBn = roundDetraccion(detraccion);
 return { depositoBn, pagoDirecto: round2(total - depositoBn - retencion) };
}
