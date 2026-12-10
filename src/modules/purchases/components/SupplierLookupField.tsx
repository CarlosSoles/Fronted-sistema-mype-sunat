import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { masterDataApi, type BusinessPartnerRecord } from '@/modules/customs/services/masterDataApi';
import { PartnerFormDialog } from '@/modules/customs/components/PartnerFormDialog';
import { Input } from '@/components/ui/input';
import { sanearRuc } from '../validators/rucProveedor';

const ESPERA_MS = 250;
const MINIMO_CARACTERES = 2;

interface SupplierLookupFieldProps {
  documento: string;
  razonSocial: string;
  onDocumentoChange: (documento: string) => void;
  onElegir: (proveedor: BusinessPartnerRecord) => void;
  errorDocumento?: string | null;
  onBlur?: () => void;
}

/**
 * Buscador de proveedores del maestro para el alta de compra nacional.
 *
 * Antes el modal solo pedía RUC y razón social a mano: si el proveedor no
 * existía, había que salir a Clientes y proveedores o a Cuentas por pagar.
 * Aquí se busca en el maestro (rol PROVEEDOR), se autocompleta la razón social
 * y se puede registrar uno nuevo sin salir del formulario.
 */
export const SupplierLookupField = ({
  documento,
  razonSocial,
  onDocumentoChange,
  onElegir,
  errorDocumento,
  onBlur,
}: SupplierLookupFieldProps) => {
  const queryClient = useQueryClient();
  const contenedor = useRef<HTMLDivElement | null>(null);
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState('');
  const [proveedores, setProveedores] = useState<readonly BusinessPartnerRecord[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [fallo, setFallo] = useState(false);
  const [registrando, setRegistrando] = useState(false);

  const consulta = texto.trim();

  useEffect(() => {
    if (!abierto || consulta.length < MINIMO_CARACTERES) {
      setProveedores([]);
      setFallo(false);
      return;
    }
    let viva = true;
    setBuscando(true);
    const timer = window.setTimeout(() => {
      void masterDataApi
        .getPartners({ role: 'PROVEEDOR', q: consulta })
        .then((partners) => {
          if (!viva) return;
          setProveedores(
            partners.filter((p) => p.is_active && p.roles.includes('PROVEEDOR')),
          );
          setFallo(false);
        })
        .catch(() => {
          if (!viva) return;
          setProveedores([]);
          setFallo(true);
        })
        .finally(() => {
          if (viva) setBuscando(false);
        });
    }, ESPERA_MS);
    return () => {
      viva = false;
      window.clearTimeout(timer);
    };
  }, [abierto, consulta]);

  useEffect(() => {
    const cerrar = (e: MouseEvent) => {
      if (contenedor.current && !contenedor.current.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener('mousedown', cerrar);
    return () => document.removeEventListener('mousedown', cerrar);
  }, []);

  const elegir = (proveedor: BusinessPartnerRecord) => {
    onElegir(proveedor);
    setAbierto(false);
    setTexto('');
  };

  return (
    <div ref={contenedor} className="relative">
      <label htmlFor="proveedor-ruc" className="font-medium text-muted-foreground uppercase text-[11px]">
        RUC del Proveedor *
      </label>
      <Input
        id="proveedor-ruc"
        placeholder="ej: 20601234567"
        inputMode="numeric"
        autoComplete="off"
        maxLength={11}
        value={documento}
        onChange={(e) => {
          onDocumentoChange(sanearRuc(e.target.value));
          setTexto(e.target.value);
          setAbierto(true);
        }}
        onFocus={() => {
          setTexto(documento || razonSocial);
          setAbierto(true);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setAbierto(false);
        }}
        onBlur={() => onBlur?.()}
        aria-invalid={Boolean(errorDocumento)}
        aria-describedby={errorDocumento ? 'proveedor-ruc-error' : undefined}
        className="mt-1 h-8 text-xs font-mono"
        required
      />
      {abierto && consulta.length >= MINIMO_CARACTERES && (
        <div className="absolute z-30 mt-1 w-full overflow-hidden rounded-md border bg-background shadow">
          {buscando ? (
            <p role="status" className="px-3 py-2 text-[11px] text-muted-foreground">
              Buscando en el maestro…
            </p>
          ) : fallo ? (
            <p role="alert" className="px-3 py-2 text-[11px] text-destructive">
              No se pudo buscar en el maestro. Escriba el proveedor a mano.
            </p>
          ) : proveedores.length === 0 ? (
            <p className="px-3 py-2 text-[11px] text-muted-foreground">
              Sin coincidencias. Puede registrarlo abajo o escribirlo a mano.
            </p>
          ) : (
            <ul className="max-h-48 overflow-y-auto">
              {proveedores.map((proveedor) => (
                <li key={proveedor.id}>
                  <button
                    type="button"
                    data-supplier-option
                    className="w-full px-3 py-2 text-left text-xs hover:bg-muted"
                    onClick={() => elegir(proveedor)}
                  >
                    <span className="block font-medium">{proveedor.legal_name}</span>
                    <span className="block font-mono text-muted-foreground">{proveedor.doc_number}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {errorDocumento ? (
        <p id="proveedor-ruc-error" role="alert" className="mt-1 text-[10px] font-normal normal-case text-destructive">
          {errorDocumento}
        </p>
      ) : (
        <p className="mt-1 text-[10px] font-normal normal-case text-muted-foreground">
          Busque por RUC o nombre en el maestro; si no existe, regístrelo aquí.
        </p>
      )}
      <button
        type="button"
        className="mt-1 text-[11px] text-primary underline"
        onClick={() => {
          setAbierto(false);
          setRegistrando(true);
        }}
      >
        Registrar proveedor nuevo
      </button>
      {registrando && (
        <PartnerFormDialog
          initialRole="PROVEEDOR"
          requiredRole="PROVEEDOR"
          initialDocument={documento}
          initialName={razonSocial}
          onClose={() => setRegistrando(false)}
          onSaved={(partner) => {
            setRegistrando(false);
            void queryClient.invalidateQueries({ queryKey: ['master-data', 'partners'] });
            elegir(partner);
          }}
        />
      )}
    </div>
  );
};
