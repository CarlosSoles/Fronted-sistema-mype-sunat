/**
 * Utilidad robusta para extracción y formateo de mensajes de error de la API.
 * Garantiza que NUNCA se retorne un objeto a React (evitando 'Objects are not valid as a React child').
 */
export const RATE_LIMIT_MESSAGE = 'Demasiados intentos, espera un momento e inténtalo de nuevo';

/** Aviso específico del formulario de login cuando el servidor limita intentos. */
export const LOGIN_RATE_LIMIT_MESSAGE =
  'Has intentado iniciar sesión demasiadas veces. Por favor, espera unos minutos e intenta de nuevo.';

export function getApiErrorStatus(error: unknown): number | undefined {
  const status = (error as { response?: { status?: unknown } } | null)?.response?.status;
  return typeof status === 'number' ? status : undefined;
}

/** Retry-After admite segundos o una fecha HTTP; sin valor válido se esperan 60 s. */
export function getApiRetryAfterMs(error: unknown, now = Date.now()): number {
  const headers = (error as { response?: { headers?: Record<string, unknown> & { get?: (name: string) => unknown } } } | null)?.response?.headers;
  const value = headers?.get?.('retry-after') ?? Object.entries(headers ?? {}).find(([key]) => key.toLowerCase() === 'retry-after')?.[1];
  if (typeof value !== 'string' && typeof value !== 'number') return 60_000;
  const text = String(value).trim();
  if (/^\d+(?:\.\d+)?$/.test(text)) {
    const delay = Number(text) * 1000;
    return Number.isFinite(delay) ? Math.max(1000, delay) : 60_000;
  }
  const date = /^[A-Za-z]{3},/.test(text) ? Date.parse(text) : NaN;
  return Number.isFinite(date) ? Math.max(1000, date - now) : 60_000;
}

export interface ApiValidationErrorItem {
  field?: string;
  property?: string;
  rule?: string;
  reason?: string;
  message?: unknown;
  constraints?: Record<string, unknown>;
}

export interface ExtractedApiFieldError {
  field?: string;
  rule?: string;
  message: string;
}

const formatValidationItem = (item: unknown): ExtractedApiFieldError | null => {
  if (typeof item === 'string') {
    const text = item.trim();
    return text ? { message: text } : null;
  }
  if (typeof item !== 'object' || item === null) return null;

  const v = item as ApiValidationErrorItem;
  const field = typeof v.field === 'string' && v.field.trim()
    ? v.field.trim()
    : typeof v.property === 'string' && v.property.trim()
      ? v.property.trim()
      : undefined;
  const rule = typeof v.rule === 'string' && v.rule.trim() ? v.rule.trim() : undefined;

  if (typeof v.message === 'string' && v.message.trim()) {
    return { field, rule, message: v.message.trim() };
  }
  if (Array.isArray(v.message)) {
    const nested = v.message
      .map((entry) => formatValidationItem(entry)?.message)
      .filter((msg): msg is string => Boolean(msg));
    if (nested.length > 0) return { field, rule, message: nested.join(' • ') };
  }
  if (v.constraints && typeof v.constraints === 'object') {
    const constraintMessages = Object.values(v.constraints)
      .filter((msg): msg is string => typeof msg === 'string' && msg.trim().length > 0)
      .map((msg) => msg.trim());
    if (constraintMessages.length > 0) {
      return { field, rule, message: constraintMessages.join(' • ') };
    }
  }
  if (typeof v.reason === 'string' && v.reason.trim()) {
    return { field, rule, message: v.reason.trim() };
  }
  if (field) {
    return { field, rule, message: `${field}: ${rule || 'inválido'}` };
  }
  return null;
};

export const extractApiFieldErrors = (error: unknown): ExtractedApiFieldError[] => {
  if (!error || typeof error !== 'object') return [];
  const data = (error as {
    response?: {
      data?: {
        message?: unknown;
        invalidParams?: unknown;
        errors?: unknown;
      };
    };
  }).response?.data;

  const results: ExtractedApiFieldError[] = [];
  const collect = (source: unknown) => {
    if (Array.isArray(source)) {
      for (const item of source) {
        const parsed = formatValidationItem(item);
        if (parsed) results.push(parsed);
      }
    } else if (source && typeof source === 'object') {
      const parsed = formatValidationItem(source);
      if (parsed) results.push(parsed);
    }
  };

  collect(data?.message);
  if (results.length === 0) collect(data?.invalidParams);
  if (results.length === 0) collect(data?.errors);
  return results;
};

export const extractApiErrorMessage = (
  error: unknown,
  fallback = 'Ha ocurrido un error inesperado al procesar la solicitud.'
): string => {
  if (getApiErrorStatus(error) === 429) return RATE_LIMIT_MESSAGE;
  if (!error) return fallback;

  if (typeof error === 'string') return error;

  const err = error as {
    response?: {
      data?: {
        message?: unknown;
        detail?: unknown;
        invalidParams?: unknown;
        errors?: unknown;
        title?: unknown;
      };
    };
    message?: unknown;
  };

  const data = err.response?.data;

  // 1. Array u objeto de validación del backend: [{ field, rule, message }] / [{ property, constraints }]
  if (Array.isArray(data?.message) || (data?.message && typeof data.message === 'object')) {
    const items = extractApiFieldErrors({ response: { data: { message: data.message } } });
    if (items.length > 0) {
      return items.map((item) => item.message).join(' • ');
    }
  }

  // 2. Cadena en response.data.message
  if (typeof data?.message === 'string' && data.message.trim().length > 0) {
    return data.message;
  }

  // 3. RFC 7807 Problem Details (detail)
  if (typeof data?.detail === 'string' && data.detail.trim().length > 0) {
    return data.detail;
  }

  // 4. RFC 7807 invalidParams o errors
  for (const list of [data?.invalidParams, data?.errors]) {
    if (Array.isArray(list)) {
      const messages = list
        .map((item) => formatValidationItem(item)?.message)
        .filter((msg): msg is string => Boolean(msg));
      if (messages.length > 0) {
        return messages.join(' • ');
      }
    }
  }

  // 5. Mensaje en error JS nativo
  if (typeof err.message === 'string' && err.message.trim().length > 0 && !/^Request failed with status code \d+$/i.test(err.message)) {
    return err.message;
  }

  return fallback;
};
