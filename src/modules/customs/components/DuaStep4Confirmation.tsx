import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CheckCircle2, ShieldCheck, Send } from 'lucide-react';
import { type RegisterDuaWizardPayload } from '../types';

interface DuaStep4ConfirmationProps {
  data: Partial<RegisterDuaWizardPayload>;
  calculatedTppsInsurance?: number;
  isSubmitting: boolean;
  onConfirm: () => void;
}

export const DuaStep4Confirmation: React.FC<DuaStep4ConfirmationProps> = ({
  data,
  calculatedTppsInsurance = 0,
  isSubmitting,
  onConfirm,
}) => {
  const correlative = String(data.correlative_number || '004200').padStart(6, '0');
  const duaNumber = `${data.customs_code || '118'}-${data.declaration_year || new Date().getFullYear()}-10-${correlative}`;
  const modeLabel =
    data.dispatch_mode === '00'
      ? 'Despacho Diferido (00)'
      : data.dispatch_mode === '01'
        ? 'Despacho Urgente (01)'
        : 'Despacho Anticipado (10)';

  const fob = Number(data.fob_total_usd || 0);
  const freight = Math.max(0, Number(data.freight_total_usd || 0));
  const rawInsurance = Math.max(0, Number(data.insurance_total_usd || 0));
  const insurance = rawInsurance > 0 ? rawInsurance : calculatedTppsInsurance;
  const tc = Number(data.exchange_rate || 0);
  const cifUsd = fob + freight + insurance;
  const cifPen = cifUsd * tc;
  const highestRate = Math.max(
    0,
    ...(data.items || []).map((it) => Number(it.ad_valorem_rate || 0))
  );
  const adValorem = Number((cifPen * (highestRate / 100)).toFixed(2));
  const baseIgv = cifPen + adValorem;
  const igv = Number((baseIgv * 0.16).toFixed(2));
  const ipm = Number((baseIgv * 0.02).toFixed(2));
  const cuota0010 = Number((adValorem + igv + ipm).toFixed(2));
  const cuota0026 = Number(((cifPen + cuota0010) * 0.035).toFixed(2));
  const totalPayable = Number((cuota0010 + cuota0026).toFixed(2));

  return (
    <Card className="border-border/60 shadow-xs bg-card">
      <CardContent className="p-4 space-y-4 text-xs">
        <div className="flex items-center justify-between border-b border-border/40 pb-3 flex-wrap gap-2">
          <div>
            <h4 className="font-bold text-base text-foreground">
              Confirmación y Transmisión Oficial de la DAM
            </h4>
            <p className="text-xs text-muted-foreground font-mono mt-0.5">
              Declaración Proyectada: <span className="font-bold text-primary">{duaNumber}</span>
              {data.shipment_number ? ` · Expediente ${data.shipment_number}` : ''}
            </p>
          </div>
          <Badge variant="default" className="text-xs gap-1">
            <ShieldCheck className="h-3.5 w-3.5" />
            {modeLabel}
          </Badge>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 rounded-lg border border-border/50 bg-muted/10 text-[11px]">
          <div>
            <span className="text-muted-foreground block">B/L / AWB</span>
            <span className="font-mono font-bold text-foreground">
              {data.transport_doc_number || '—'}
            </span>
          </div>
          <div>
            <span className="text-muted-foreground block">Manifiesto</span>
            <span className="font-mono font-semibold text-foreground">
              {data.manifest_number || '—'}
            </span>
          </div>
          <div>
            <span className="text-muted-foreground block">Fecha / TC SBS</span>
            <span className="font-mono font-semibold text-foreground">
              {data.numeration_date || '—'} · {tc.toFixed(3)}
            </span>
          </div>
          <div>
            <span className="text-muted-foreground block">Valor CIF (USD / PEN)</span>
            <span className="font-mono font-bold text-primary">
              ${cifUsd.toFixed(2)} · S/ {cifPen.toFixed(2)}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3 rounded-lg border border-border/50 bg-muted/20 space-y-1.5 font-mono">
            <p className="font-bold text-foreground text-xs font-sans">Cuota 0010 (Derechos DAM)</p>
            <p className="text-[11px] text-muted-foreground">
              Ad-Valorem ({highestRate}%) + IGV (16%) + IPM (2%)
            </p>
            <div className="flex justify-between text-xs pt-1 border-t border-border/40 font-bold">
              <span>Monto Proyectado:</span>
              <span className="text-primary">S/ {cuota0010.toFixed(2)}</span>
            </div>
            <p className="text-[10px] text-muted-foreground">
              FOB ${fob.toFixed(2)} · Flete ${freight.toFixed(2)} · Seguro ${insurance.toFixed(2)}
            </p>
          </div>

          <div className="p-3 rounded-lg border border-border/50 bg-muted/20 space-y-1.5 font-mono">
            <p className="font-bold text-foreground text-xs font-sans">
              Cuota 0026 (Percepción IGV 3.5%)
            </p>
            <p className="text-[11px] text-muted-foreground">
              Código Tributario: 0096 · {(data.items || []).length} serie(s) arancelaria(s)
            </p>
            <div className="flex justify-between text-xs pt-1 border-t border-border/40 font-bold">
              <span>Percepción + Total CDA:</span>
              <span className="text-amber-600 dark:text-amber-400">
                S/ {cuota0026.toFixed(2)} (Total S/ {totalPayable.toFixed(2)})
              </span>
            </div>
            <p className="text-[10px] text-muted-foreground">
              Pago exigible en Mesa de Cobranza CDA
            </p>
          </div>
        </div>

        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-xs flex items-start gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <p>
            Al confirmar, se numerará oficialmente la DAM bajo <strong>{modeLabel}</strong>, se
            generarán las cuotas CDA reales en Mesa de Cobranza, el expediente pasará a{' '}
            <strong>EN_DESPACHO</strong> y se sincronizará la <strong>Etapa 7 (DAM)</strong> en el
            Apartado 2 para luego asignar el Canal SUNAT (Etapa 8) y pagar el CDA (Etapa 9).
          </p>
        </div>

        <div className="flex justify-end pt-2">
          <Button
            type="button"
            size="sm"
            onClick={onConfirm}
            disabled={isSubmitting}
            className="gap-1.5 px-4 font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            <Send className="h-3.5 w-3.5" />
            {isSubmitting ? 'Transmitiendo a SUNAT...' : 'Confirmar y Numerar DAM'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};
