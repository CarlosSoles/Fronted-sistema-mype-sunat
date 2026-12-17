/**
 * Primitivos de formulario para el modal de emisión (M1).
 *
 * Envoltorios delgados sobre los primitivos de `@/components/ui` que evitan
 * repetir el marcado de etiqueta, input y select en cada campo.
 */
import {
  PageField,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui';

export const CLASE_INPUT = 'h-9 rounded-md border bg-background px-3 text-sm';

export interface CampoTextoProps {
  id: string;
  label: string;
  value: string | number;
  onChange: (valor: string) => void;
  type?: 'text' | 'number';
  placeholder?: string;
  error?: string;
  ayuda?: string;
  list?: string;
}

export interface OpcionSelect<T extends string> {
  value: T;
  label: string;
}

export interface CampoSelectProps<T extends string> {
  id: string;
  label: string;
  value: T | string;
  onChange: (valor: string) => void;
  opciones: readonly OpcionSelect<T>[];
  disabled?: boolean;
}

/** Select con etiqueta construido sobre los primitivos de `@/components/ui`. */
export const CampoSelect = <T extends string>({
  id,
  label,
  value,
  onChange,
  opciones,
  disabled = false,
}: CampoSelectProps<T>) => (
  <PageField label={label} htmlFor={id}>
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger id={id}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {opciones.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  </PageField>
);
