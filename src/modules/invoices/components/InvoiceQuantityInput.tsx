import { useState, type InputHTMLAttributes } from 'react';

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> {
  value: number;
  onValue: (value: number) => void;
}

/**
 * Entrada numérica para la cantidad de cada línea en Emisión y Notas.
 * Conserva exactamente lo escrito por el usuario (negativos, cero, decimales o
 * valores por encima del stock) sin convertir ni truncar en silencio, de modo
 * que la validación informe el error junto al campo.
 */
export function InvoiceQuantityInput({ value, onValue, onBlur, onFocus, ...props }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const [prevExternal, setPrevExternal] = useState<number>(value);

  if (!Object.is(prevExternal, value)) {
    setPrevExternal(value);
    const parsedDraft =
      draft !== null && draft.trim() !== ''
        ? Number(draft.trim().replace(',', '.'))
        : NaN;
    if (draft !== null && !Object.is(parsedDraft, value)) {
      setDraft(null);
    }
  }

  const visible = draft !== null ? draft : Number.isFinite(value) ? String(value) : '';

  return (
    <input
      {...props}
      type="number"
      inputMode="decimal"
      value={visible}
      onFocus={(e) => {
        onFocus?.(e);
      }}
      onChange={(e) => {
        const raw = e.currentTarget.value;
        setDraft(raw);
        const limpio = raw.trim().replace(',', '.');
        if (
          limpio === '' ||
          limpio === '-' ||
          limpio === '+' ||
          limpio === '.' ||
          limpio === '-.' ||
          limpio === '+.'
        ) {
          onValue(NaN);
          return;
        }
        const numero = Number(limpio);
        onValue(Number.isFinite(numero) ? numero : NaN);
      }}
      onBlur={(e) => {
        onBlur?.(e);
      }}
    />
  );
}
