import { useActionPermissions } from '@/modules/auth/hooks/useActionPermissions';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui';
import { apiClient } from '@/lib/axios';
import {
  errorCodigoSerie,
  errorCorrelativoInicial,
  MAX_CORRELATIVO_SERIE,
} from '../lib/invoiceConfigurationValidation';
import { invoiceConfigError } from '../lib/invoiceConfigError';
import { InlineInvoiceError } from './InvoiceFormFeedback';

export function InvoiceSeriesForm({ onSaved }: { onSaved?: () => Promise<unknown> }) {
  const admin = useActionPermissions().can('INVOICE_CONFIG_EDIT');
  const [tipo, setTipo] = useState('01');
  const [serie, setSerie] = useState('');
  const [inicial, setInicial] = useState('0');
  const [serieTocada, setSerieTocada] = useState(false);
  const [inicialTocado, setInicialTocado] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');

  if (!admin) return null;

  const errorNombreSerie = serieTocada || enviado ? errorCodigoSerie(tipo, serie) : undefined;
  const errorInicial = inicialTocado || enviado ? errorCorrelativoInicial(inicial) : undefined;
  const correlativoValido = !errorCorrelativoInicial(inicial);
  const siguienteCorrelativo =
    correlativoValido && Number(inicial.trim()) < MAX_CORRELATIVO_SERIE
      ? Number(inicial.trim()) + 1
      : null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setEnviado(true);
    setSerieTocada(true);
    setInicialTocado(true);

    const errSerie = errorCodigoSerie(tipo, serie);
    const errInicial = errorCorrelativoInicial(inicial);
    if (errSerie || errInicial) return;

    setSaving(true);
    try {
      await apiClient.post('/invoices/series', {
        document_type: tipo,
        series: serie.trim().toUpperCase(),
        correlativo_inicial: Number(inicial.trim()),
      });
      await onSaved?.();
      setSuccess('Serie guardada; lista actualizada. Reactivar conserva la numeración.');
      setSerie('');
      setSerieTocada(false);
      setEnviado(false);
    } catch (err) {
      setError(invoiceConfigError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form noValidate aria-label="Crear serie" onSubmit={(e) => void submit(e)} className="space-y-3 rounded border p-3">
      <h3>Crear o reactivar serie</h3>
      <div>
        <label className="block">
          Tipo *
          <select
            aria-label="Tipo de la serie"
            required
            value={tipo}
            onChange={(e) => setTipo(e.target.value)}
          >
            {[
              ['01', 'Factura'],
              ['03', 'Boleta'],
              ['07', 'Nota de crédito'],
              ['08', 'Nota de débito'],
            ].map(([v, l]) => (
              <option key={v} value={v}>
                {v} - {l}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div>
        <label className="block">
          Serie *
          <input
            aria-label="Nueva serie"
            required
            maxLength={4}
            aria-invalid={Boolean(errorNombreSerie)}
            aria-describedby={errorNombreSerie ? 'serie-codigo-error' : undefined}
            value={serie}
            onChange={(e) => {
              setSerieTocada(true);
              setSerie(e.target.value);
            }}
            onBlur={() => setSerieTocada(true)}
          />
        </label>
        <InlineInvoiceError id="serie-codigo-error" mensaje={errorNombreSerie} />
      </div>
      <div>
        <label className="block">
          Último correlativo usado *
          <input
            aria-label="Último correlativo usado"
            type="number"
            required
            min="0"
            max={String(MAX_CORRELATIVO_SERIE)}
            step="1"
            aria-invalid={Boolean(errorInicial)}
            aria-describedby={errorInicial ? 'serie-correlativo-error' : undefined}
            value={inicial}
            onChange={(e) => {
              setInicialTocado(true);
              setInicial(e.target.value);
            }}
            onBlur={() => setInicialTocado(true)}
          />
        </label>
        <InlineInvoiceError id="serie-correlativo-error" mensaje={errorInicial} />
      </div>
      <p>
        0 inicia en 1. Siguiente para una serie nueva:{' '}
        {siguienteCorrelativo !== null
          ? siguienteCorrelativo
          : 'no disponible (correlativo inválido o serie agotada)'}
        . Reactivar no reinicia el correlativo.
      </p>
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      {success && <p role="status">{success}</p>}
      <Button type="submit" disabled={saving || Boolean(errorInicial) || Boolean(errorNombreSerie)}>
        {saving ? 'Guardando…' : 'Guardar serie'}
      </Button>
    </form>
  );
}
