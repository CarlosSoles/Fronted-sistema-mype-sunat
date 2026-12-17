/**
 * Tipos para el Libro de Inventario Permanente Valorizado (PLE 13.1 y 12.1).
 */

export type KardexOperationType =
  | '02' // Compra / Importación definitiva
  | '01' // Venta
  | '17' // Ajustes de inventario
  | '99'; // Otros

export type VoucherTypeCode = '50' | '52' | '01' | '03';
