import { useEffect, useState } from 'react';
import { Button, Card, Input, Badge } from '@/components/ui';
import { Download, Loader2, Scale, ShieldCheck, Boxes } from 'lucide-react';
import { inventoryApi } from '../services/inventoryApi';
import { type InventoryBookObligation } from '../types/inventory.types';
import { pleEvaluationSchema, pleExportSchema } from '../validators/pleExportSchema';

const MONTHS = [
  { value: '00', label: '00 — Consolidado Anual' },
  { value: '01', label: '01 — Enero' },
  { value: '02', label: '02 — Febrero' },
  { value: '03', label: '03 — Marzo' },
  { value: '04', label: '04 — Abril' },
  { value: '05', label: '05 — Mayo' },
  { value: '06', label: '06 — Junio' },
  { value: '07', label: '07 — Julio' },
  { value: '08', label: '08 — Agosto' },
  { value: '09', label: '09 — Septiembre' },
  { value: '10', label: '10 — Octubre' },
  { value: '11', label: '11 — Noviembre' },
  { value: '12', label: '12 — Diciembre' },
];

const statusBadgeStyle = (status: 'OBLIGATORIO' | 'EXCEPTUADO' | 'VOLUNTARIO') => {
  if (status === 'OBLIGATORIO') {
    return 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30';
  }
  if (status === 'VOLUNTARIO') {
    return 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30';
  }
  return 'bg-muted text-muted-foreground border-border';
};

export function InventoryPleBooksSection() {
  const currentYear = new Date().getFullYear();
  const [fiscalYear, setFiscalYear] = useState<number>(currentYear);
  const [month, setMonth] = useState<string>('00');
  const [annualRevenueUit, setAnnualRevenueUit] = useState<string>('0');
  const [taxRegime, setTaxRegime] = useState<'MYPE_TRIBUTARIO' | 'GENERAL' | 'RER'>('MYPE_TRIBUTARIO');

  const [obligation, setObligation] = useState<InventoryBookObligation | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [exportingBook, setExportingBook] = useState<'12.1' | '13.1' | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    inventoryApi
      .getObligationByYear(fiscalYear)
      .then((res) => {
        if (!active || !res) return;
        setObligation(res);
        setAnnualRevenueUit(String(res.annualRevenueUit ?? 0));
        if (res.taxRegime === 'RER' || res.taxRegime === 'GENERAL' || res.taxRegime === 'MYPE_TRIBUTARIO') {
          setTaxRegime(res.taxRegime);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [fiscalYear]);

  const handleEvaluate = async () => {
    setFeedback(null);
    const parsedUit = Number(annualRevenueUit);
    const check = pleEvaluationSchema.safeParse({
      fiscal_year: fiscalYear,
      annual_revenue_uit: Number.isFinite(parsedUit) ? parsedUit : -1,
      tax_regime: taxRegime,
    });
    if (!check.success) {
      setFeedback({ type: 'error', text: check.error.issues[0]?.message || 'Parámetros inválidos.' });
      return;
    }

    setIsEvaluating(true);
    try {
      const saved = await inventoryApi.evaluateObligation(check.data);
      setObligation(saved);
      setFeedback({
        type: 'success',
        text: `Evaluación Art. 35 LIR guardada para el ejercicio ${fiscalYear}.`,
      });
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err?.response?.data?.message || err?.message || 'No se pudo evaluar la obligatoriedad.',
      });
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleExportInventoryPle = async (bookType: '12.1' | '13.1') => {
    setFeedback(null);
    const check = pleExportSchema.safeParse({
      book_type: bookType,
      fiscal_year: fiscalYear,
      month,
    });
    if (!check.success) {
      setFeedback({ type: 'error', text: check.error.issues[0]?.message || 'Parámetros de exportación inválidos.' });
      return;
    }

    setExportingBook(bookType);
    try {
      const { blob, fileName, recordsCount } = await inventoryApi.exportPleBook(check.data);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setFeedback({
        type: 'success',
        text:
          recordsCount > 0
            ? `Archivo ${fileName} descargado correctamente con ${recordsCount} registro(s).`
            : `Archivo ${fileName} descargado sin movimientos registrados en el período seleccionado (libro vacío conforme a PLE).`,
      });
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err?.response?.data?.message || err?.message || `No se pudo generar el libro PLE ${bookType}.`,
      });
    } finally {
      setExportingBook(null);
    }
  };

  return (
    <div className="space-y-4 mt-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-5">
        <div>
          <h2 className="text-lg font-bold tracking-tight flex items-center gap-2">
            <Boxes className="h-5 w-5 text-primary" />
            Existencias e Inventario Permanente (PLE 12.1 y 13.1)
          </h2>
          <p className="text-xs text-muted-foreground">
            Evaluación de obligatoriedad según Art. 35 Reglamento LIR / RS 239-2008 SUNAT y descarga oficial de archivos planos `.txt`.
          </p>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-md border p-3 text-xs ${
            feedback.type === 'error'
              ? 'border-destructive/30 bg-destructive/10 text-destructive'
              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Parámetros PLE Inventario y Evaluador Art. 35 LIR */}
      <Card className="p-4 space-y-4 border">
        <div className="flex items-center gap-2">
          <Scale className="h-4 w-4 text-primary" />
          <h3 className="font-semibold text-sm">Evaluador de Obligatoriedad (Art. 35 LIR) y Período de Inventario</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-medium text-muted-foreground mb-1">Ejercicio Fiscal *</label>
            <Input
              type="number"
              min={2020}
              max={2050}
              value={fiscalYear}
              onKeyDown={(e) => ['-', '+', 'e', 'E'].includes(e.key) && e.preventDefault()}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                if (Number.isFinite(v)) setFiscalYear(v);
              }}
              className="h-9 text-xs font-mono"
            />
          </div>

          <div>
            <label className="block font-medium text-muted-foreground mb-1">Mes PLE Inventarios</label>
            <select
              aria-label="Mes PLE Inventarios"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
            >
              {MONTHS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-medium text-muted-foreground mb-1">Régimen Tributario *</label>
            <select
              aria-label="Régimen Tributario"
              value={taxRegime}
              onChange={(e) => setTaxRegime(e.target.value as 'MYPE_TRIBUTARIO' | 'GENERAL' | 'RER')}
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value="MYPE_TRIBUTARIO">Régimen MYPE Tributario (RMT)</option>
              <option value="GENERAL">Régimen General (RG)</option>
              <option value="RER">Régimen Especial de Renta (RER)</option>
            </select>
          </div>

          <div>
            <label className="block font-medium text-muted-foreground mb-1">Ingresos Brutos Anuales (UIT) *</label>
            <div className="flex gap-2">
              <Input
                type="number"
                min={0}
                step="0.01"
                value={annualRevenueUit}
                onKeyDown={(e) => ['-', '+', 'e', 'E'].includes(e.key) && e.preventDefault()}
                onChange={(e) => setAnnualRevenueUit(e.target.value)}
                className="h-9 text-xs font-mono"
                placeholder="ej: 1200"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleEvaluate}
                disabled={isEvaluating}
                className="h-9 shrink-0 gap-1"
              >
                {isEvaluating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                Evaluar
              </Button>
            </div>
          </div>
        </div>

        {obligation && (
          <div className="rounded-md border bg-muted/30 p-3 text-xs space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">Resultado {obligation.fiscalYear}:</span>
              <Badge variant="outline" className={statusBadgeStyle(obligation.ple12_1Status)}>
                PLE 12.1: {obligation.ple12_1Status}
              </Badge>
              <Badge variant="outline" className={statusBadgeStyle(obligation.ple13_1Status)}>
                PLE 13.1: {obligation.ple13_1Status}
              </Badge>
            </div>
            {obligation.legalBasisNotes && (
              <p className="text-[11px] text-muted-foreground leading-relaxed">{obligation.legalBasisNotes}</p>
            )}
          </div>
        )}
      </Card>

      {/* Tarjetas de Descarga PLE 12.1 y PLE 13.1 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-5 space-y-3 border">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold text-base">Inventario Permanente Unidades Físicas 12.1</h3>
            {obligation && (
              <Badge variant="outline" className={`text-[10px] ${statusBadgeStyle(obligation.ple12_1Status)}`}>
                {obligation.ple12_1Status}
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Registro físico de entradas, salidas y saldo por almacén y SKU (20 campos oficiales SUNAT, entre 500 y 1,500 UIT).
          </p>
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() => handleExportInventoryPle('12.1')}
            disabled={exportingBook !== null}
          >
            {exportingBook === '12.1' ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Download className="w-4 h-4 mr-2" />
            )}
            {exportingBook === '12.1' ? 'Generando Trama...' : 'Descargar PLE 12.1 (Unidades Físicas)'}
          </Button>
        </Card>

        <Card className="p-5 space-y-3 border">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold text-base">Inventario Permanente Valorizado 13.1</h3>
            {obligation && (
              <Badge variant="outline" className={`text-[10px] ${statusBadgeStyle(obligation.ple13_1Status)}`}>
                {obligation.ple13_1Status}
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Kardex valorizado con costo unitario, método activo (Promedio o PEPS/FIFO) y saldos valuados en soles (27 campos oficiales SUNAT, &gt; 1,500 UIT).
          </p>
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() => handleExportInventoryPle('13.1')}
            disabled={exportingBook !== null}
          >
            {exportingBook === '13.1' ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Download className="w-4 h-4 mr-2" />
            )}
            {exportingBook === '13.1' ? 'Generando Trama...' : 'Descargar PLE 13.1 (Kardex Valorizado)'}
          </Button>
        </Card>
      </div>
    </div>
  );
}
