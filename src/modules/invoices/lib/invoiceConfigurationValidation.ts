const series: Record<string, RegExp> = {
  '01': /^(?:F|E)(?![CD])(?:[A-Z0-9]{3})$/,
  '03': /^(?:B[A-Z0-9]{3}|EB[A-Z0-9]{2})$/,
  '07': /^(?:FC|BC)[A-Z0-9]{2}$/,
  '08': /^(?:FD|BD)[A-Z0-9]{2}$/,
};

export const MAX_CORRELATIVO_SERIE = 99_999_999;

export function errorRucEmisor(ruc: string): string | undefined {
  if (ruc === '') return undefined;
  if (!/^[0-9]{11}$/.test(ruc)) {
    return 'El RUC emisor debe tener exactamente 11 dígitos o quedar vacío para limpiar.';
  }
  return undefined;
}

export function errorCodigoSerie(tipo: string, serie: string): string | undefined {
  if (!series[tipo]?.test(serie.trim().toUpperCase())) {
    return 'La serie no corresponde al tipo de comprobante.';
  }
  return undefined;
}

export function errorCorrelativoInicial(inicial: string): string | undefined {
  const texto = inicial.trim();
  if (!texto) {
    return `Indique el último correlativo usado (entero entre 0 y ${MAX_CORRELATIVO_SERIE}).`;
  }
  if (/^-/.test(texto)) {
    return 'El último correlativo debe ser un número entero mayor o igual a 0.';
  }
  if (!/^\d+$/.test(texto)) {
    return 'El último correlativo debe ser un número entero mayor o igual a 0 (sin decimales ni símbolos).';
  }
  const valor = Number(texto);
  if (!Number.isSafeInteger(valor) || valor < 0 || valor > MAX_CORRELATIVO_SERIE) {
    return `El último correlativo debe ser un entero entre 0 y ${MAX_CORRELATIVO_SERIE}.`;
  }
  return undefined;
}

export function errorSerie(tipo: string, serie: string, inicial: string): string | undefined {
  return errorCodigoSerie(tipo, serie) ?? errorCorrelativoInicial(inicial);
}

export function errorConfiguracionFiscal(fiscal: Record<string, string>): string | undefined {
  for (const [campo, maximo] of [['domicilio_fiscal', 200], ['departamento_fiscal', 30], ['provincia_fiscal', 30], ['distrito_fiscal', 30]] as const) {
    if ((fiscal[campo] ?? '').length > maximo) return `${campo}: máximo ${maximo} caracteres.`;
  }
  for (const [campo, digitos] of [['ubigeo_fiscal', 6], ['local_anexo', 4], ['cuenta_banco_nacion', 11]] as const) {
    const valor = fiscal[campo]?.trim();
    if (valor && !new RegExp(`^[0-9]{${digitos}}$`).test(valor)) return `${campo}: debe contener ${digitos} dígitos.`;
  }
}
