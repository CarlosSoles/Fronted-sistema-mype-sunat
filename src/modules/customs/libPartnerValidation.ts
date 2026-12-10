import { esCodigoPaisIso2 } from './lib/isoCountries';

export type PartnerFieldKey =
  | 'docNumber'
  | 'legalName'
  | 'tradeName'
  | 'countryCode'
  | 'email'
  | 'phone'
  | 'roles';

export interface PartnerValidationInput {
  docType: string;
  docNumber: string;
  legalName: string;
  tradeName: string;
  countryCode: string;
  email: string;
  phone?: string;
}

const PREFIJOS_RUC_VALIDOS = new Set(['10', '15', '16', '17', '20']);
const NOMBRE_PERMITIDO_RE = /^[\p{L}\s.,&'’-]+$/u;
const SIMBOLO_AJENO_NOMBRE_RE = /[^\p{L}\s.,&'’\d-]/u;
const LOCAL_EMAIL_RE = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/;
const ETIQUETA_DOMINIO_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/;
const TLD_EMAIL_RE = /^[A-Za-z]{2,}$/;

export function validarNombreTercero(
  valor: string,
  etiqueta: string,
  opciones: { requerido?: boolean; min?: number; max?: number; mensajeVacio?: string } = {},
): string | undefined {
  const { requerido = true, min = 2, max = 200, mensajeVacio } = opciones;
  const trimmed = valor.trim();

  if (!trimmed) {
    if (requerido) return mensajeVacio ?? `Indique ${etiqueta.toLowerCase()}.`;
    if (valor.length > 0) return `${etiqueta} no puede contener solo espacios.`;
    return undefined;
  }

  const longitud = Array.from(trimmed).length;
  if (longitud < min || longitud > max) {
    return `${etiqueta} debe contener entre ${min} y ${max} caracteres.`;
  }

  const tieneDigitos = /\d/.test(trimmed);
  const tieneSimbolosAjenos = SIMBOLO_AJENO_NOMBRE_RE.test(trimmed);
  if (tieneDigitos && tieneSimbolosAjenos) {
    return `${etiqueta} no debe contener dígitos ni símbolos ajenos a un nombre.`;
  }
  if (tieneDigitos) {
    return `${etiqueta} no debe contener dígitos.`;
  }
  if (!NOMBRE_PERMITIDO_RE.test(trimmed)) {
    return `${etiqueta} contiene símbolos ajenos a un nombre.`;
  }
  if (!/\p{L}/u.test(trimmed)) {
    return `${etiqueta} debe contener al menos una letra.`;
  }
  return undefined;
}

export function errorEmailTercero(email: string): string | undefined {
  const trimmed = email.trim();
  if (!trimmed) return undefined;

  if (/\s/.test(trimmed)) {
    return 'El correo electrónico no puede contener espacios.';
  }

  const partes = trimmed.split('@');
  if (partes.length !== 2) {
    return 'El correo electrónico debe contener un solo «@».';
  }

  const [local, dominio] = partes;
  if (!local || !dominio) {
    return 'El correo electrónico debe incluir usuario, dominio y extensión (ej. nombre@empresa.com).';
  }
  if (local.startsWith('.') || local.endsWith('.')) {
    return 'El correo electrónico no puede empezar ni terminar con un punto antes del «@».';
  }
  if (trimmed.includes('..')) {
    return 'El correo electrónico no puede contener puntos dobles («..»).';
  }
  if (!LOCAL_EMAIL_RE.test(local)) {
    return 'El correo electrónico contiene caracteres no válidos antes del «@».';
  }
  if (!dominio.includes('.') || dominio.startsWith('.') || dominio.endsWith('.')) {
    return 'El correo electrónico debe incluir un dominio y una extensión válidos (ej. nombre@empresa.com).';
  }

  const etiquetas = dominio.split('.');
  const tld = etiquetas[etiquetas.length - 1];
  if (etiquetas.some((etiqueta) => !ETIQUETA_DOMINIO_RE.test(etiqueta)) || !TLD_EMAIL_RE.test(tld)) {
    return 'El correo electrónico debe incluir un dominio y una extensión válidos (ej. nombre@empresa.com).';
  }

  return undefined;
}

export function emailTerceroValido(email: string): boolean {
  return Boolean(email.trim()) && !errorEmailTercero(email);
}

export function errorTelefonoTercero(phone: string): string | undefined {
  const trimmed = phone.trim();
  if (!trimmed) return undefined;

  if (!/^\+?\d[\d\s]*$/.test(trimmed)) {
    return 'El teléfono solo puede contener dígitos y un «+» inicial opcional.';
  }
  const soloDigitos = trimmed.replace(/[^\d]/g, '');
  if (soloDigitos.length < 6 || soloDigitos.length > 15) {
    return 'El teléfono debe tener entre 6 y 15 dígitos.';
  }
  return undefined;
}

export function errorPaisTercero(countryCode: string): string | undefined {
  const codigo = countryCode.trim().toUpperCase();
  if (!codigo) return 'Seleccione un país de la lista ISO 3166-1 alfa-2.';
  if (!esCodigoPaisIso2(codigo)) {
    return 'Seleccione un país válido de la lista ISO 3166-1 alfa-2 (ej. PE, US, CN).';
  }
  return undefined;
}

export function documentoTerceroValido(tipo: string, numero: string): boolean {
  const limpio = numero.trim();
  if (!limpio || limpio.length > 20) return false;
  if (tipo === '1') return /^\d{8}$/.test(limpio);
  if (tipo !== '6') return tipo === '0' || tipo === '4';
  if (!/^\d{11}$/.test(limpio)) return false;
  if (!PREFIJOS_RUC_VALIDOS.has(limpio.slice(0, 2))) return false;
  const suma = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2].reduce((s, peso, i) => s + Number(limpio[i]) * peso, 0);
  const diferencia = 11 - (suma % 11);
  return Number(limpio[10]) === (diferencia === 10 ? 0 : diferencia === 11 ? 1 : diferencia);
}

export function errorDocumentoTercero(tipo: string, numero: string): string | undefined {
  const limpio = numero.trim();
  if (!limpio) return 'Indique el número de documento.';

  if (tipo === '1') {
    if (/\D/.test(limpio)) {
      return 'Documento inválido: el DNI de 8 dígitos solo admite números, sin letras ni símbolos.';
    }
    if (limpio.length !== 8) {
      return 'Documento inválido: el DNI de 8 dígitos debe tener exactamente 8 dígitos.';
    }
    return undefined;
  }

  if (tipo === '6') {
    if (/\D/.test(limpio)) {
      return 'Documento inválido: el RUC de 11 dígitos solo admite números, sin letras ni símbolos.';
    }
    if (!/^[12]/.test(limpio)) {
      return 'Documento inválido: el RUC debe iniciar con 1 o 2 (10, 15, 16, 17 o 20).';
    }
    if (limpio.length >= 2 && !PREFIJOS_RUC_VALIDOS.has(limpio.slice(0, 2))) {
      return 'Documento inválido: el prefijo del RUC debe ser 10, 15, 16, 17 o 20.';
    }
    if (limpio.length !== 11) {
      return 'Documento inválido: el RUC debe tener exactamente 11 dígitos.';
    }
    if (!documentoTerceroValido('6', limpio)) {
      return 'Documento inválido: el RUC de 11 dígitos no pasa la validación de dígito verificador (módulo 11).';
    }
    return undefined;
  }

  if (tipo !== '0' && tipo !== '4') {
    return 'Documento inválido: seleccione un tipo de documento válido.';
  }
  if (limpio.length > 20) {
    return 'Documento inválido: el número de documento admite como máximo 20 caracteres.';
  }
  return undefined;
}

export function erroresCamposTercero(
  form: PartnerValidationInput,
  editar = false,
  original?: { docType: string; docNumber: string },
  opciones: { omitirDocumento?: boolean; roles?: readonly string[]; requerirRoles?: boolean } = {},
): Partial<Record<PartnerFieldKey, string>> {
  const errores: Partial<Record<PartnerFieldKey, string>> = {};
  const identidadSinCambios =
    editar && original && form.docType === original.docType && form.docNumber === original.docNumber;

  if (!opciones.omitirDocumento && !identidadSinCambios) {
    const errDoc = errorDocumentoTercero(form.docType, form.docNumber);
    if (errDoc) errores.docNumber = errDoc;
  }

  const errLegalName = validarNombreTercero(form.legalName, 'La razón social', {
    requerido: true,
    min: 2,
    max: 200,
    mensajeVacio: 'Indique la razón social o nombre.',
  });
  if (errLegalName) errores.legalName = errLegalName;

  const errTradeName = validarNombreTercero(form.tradeName, 'El nombre comercial', {
    requerido: false,
    min: 1,
    max: 200,
  });
  if (errTradeName) errores.tradeName = errTradeName;

  const errPais = errorPaisTercero(form.countryCode);
  if (errPais) errores.countryCode = errPais;

  const errEmail = errorEmailTercero(form.email);
  if (errEmail) errores.email = errEmail;

  if (form.phone !== undefined) {
    const errPhone = errorTelefonoTercero(form.phone);
    if (errPhone) errores.phone = errPhone;
  }

  if (opciones.requerirRoles && (!opciones.roles || opciones.roles.length === 0)) {
    errores.roles = 'Seleccione al menos un rol.';
  }

  return errores;
}

export function errorDatosTercero(
  form: PartnerValidationInput,
  editar = false,
  original?: { docType: string; docNumber: string },
): string | undefined {
  const errores = erroresCamposTercero(form, editar, original);
  return (
    errores.docNumber ??
    errores.legalName ??
    errores.tradeName ??
    errores.countryCode ??
    errores.email ??
    errores.phone
  );
}
