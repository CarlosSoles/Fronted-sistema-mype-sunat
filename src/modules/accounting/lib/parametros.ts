/** Parámetros tributarios usados por la guía contable. */

/**
 * Tasa de IGV vigente.
 *
 * Vive aquí, en un solo lugar, para que la guía no repita «18 %» en cada texto.
 * Cuando el sistema tenga configuración tributaria por empresa, este es el
 * único punto que habrá que cambiar por una lectura del backend.
 */
export const TASA_IGV = 0.18;

/** Importe con el que arranca el simulador de la guía. */
export const IMPORTE_EJEMPLO = 118;
/** Costo con el que arranca el simulador (independiente del precio de venta). */
export const COSTO_EJEMPLO = 70;
