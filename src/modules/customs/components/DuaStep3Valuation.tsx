import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ShieldCheck, Calculator, AlertTriangle } from 'lucide-react';
import { type RegisterDuaWizardPayload } from '../types';

interface DuaStep3ValuationProps {
  data: Partial<RegisterDuaWizardPayload>;
  onChange: (partial: Partial<RegisterDuaWizardPayload>) => void;
  calculatedTppsInsurance: number;
}

const blockNonNumericKeys = (e: React.KeyboardEvent<HTMLInputElement>) => {
  if (['-', '+', 'e', 'E'].includes(e.key)) {
    e.preventDefault();
  }
};

export const DuaStep3Valuation: React.FC<DuaStep3ValuationProps> = ({
  data,
  onChange,
  calculatedTppsInsurance,
}) => {
  const fob = data.fob_total_usd || 0;
  const freight = Math.max(0, data.freight_total_usd || 0);
  const rawInsurance = Math.max(0, data.insurance_total_usd ?? 0);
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
  const totalDuties = Number((adValorem + igv + ipm).toFixed(2));
  const basePerception = cifPen + totalDuties;
  const perception = Number((basePerception * 0.035).toFixed(2));
  const totalPayable = Number((totalDuties + perception).toFixed(2));

  const disproportionateFreight = fob > 0 && freight > fob;
  const disproportionateInsurance = fob > 0 && rawInsurance > fob * 0.25;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
      <Card className="border-border/60 shadow-xs bg-card">
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-semibold text-foreground flex items-center gap-2">
              <Calculator className="h-4 w-4 text-primary" />
              Parámetros de Flete y Seguro Internacional
            </h4>
            {data.order_number && (
              <Badge variant="outline" className="text-[10px] font-mono">
                Ref: {data.order_number}
              </Badge>
            )}
          </div>

          <div>
            <label className="font-semibold text-foreground block mb-1">
              Flete Internacional Total (USD) *
            </label>
            <Input
              type="number"
              min={0}
              max={1000000}
              step="0.01"
              value={data.freight_total_usd === undefined ? '' : data.freight_total_usd}
              onKeyDown={blockNonNumericKeys}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                onChange({ freight_total_usd: Number.isFinite(val) ? Math.max(0, val) : 0 });
              }}
              className="h-8 text-xs font-mono font-bold"
            />
            {disproportionateFreight && (
              <p className="text-[11px] text-amber-500 flex items-center gap-1 mt-1">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                El flete ingresado (${freight.toFixed(2)}) supera el valor FOB (${fob.toFixed(2)}). Verifica el monto.
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-semibold text-foreground">
                Prima de Seguro Internacional (USD)
              </label>
              {(data.insurance_total_usd ?? 0) === 0 && (
                <Badge variant="secondary" className="text-[10px] gap-1 font-mono">
                  <ShieldCheck className="h-3 w-3 text-emerald-600" />
                  TPPS SUNAT: ${calculatedTppsInsurance}
                </Badge>
              )}
            </div>
            <Input
              type="number"
              min={0}
              max={500000}
              step="0.01"
              value={data.insurance_total_usd === undefined ? '' : data.insurance_total_usd}
              onKeyDown={blockNonNumericKeys}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                onChange({ insurance_total_usd: Number.isFinite(val) ? Math.max(0, val) : 0 });
              }}
              placeholder="0 para aplicar seguro de tabla"
              className="h-8 text-xs font-mono"
            />
            {disproportionateInsurance && (
              <p className="text-[11px] text-amber-500 flex items-center gap-1 mt-1">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                Prima de seguro inusualmente alta respecto al FOB (&gt; 25%).
              </p>
            )}
            <p className="text-[11px] text-muted-foreground mt-1">
              Si se declara $0.00, SUNAT aplica automáticamente la alícuota supletoria TPPS (0.75%).
            </p>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/60 shadow-xs bg-primary/5 border-primary/20">
        <CardContent className="p-4 space-y-2">
          <h4 className="font-bold text-foreground text-sm border-b border-border/40 pb-2">
            Liquidación Tributaria SUNAT Proyectada
          </h4>

          <div className="space-y-1.5 font-mono">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Valor FOB (USD):</span>
              <span className="font-semibold text-foreground">${fob.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Flete + Seguro (USD):</span>
              <span className="font-semibold text-foreground">
                ${(freight + insurance).toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Valor CIF (USD):</span>
              <span className="font-bold text-foreground">${cifUsd.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Valor CIF (PEN) a TC {tc.toFixed(3)}:</span>
              <span className="font-bold text-foreground">S/ {cifPen.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Ad-Valorem ({highestRate}%):</span>
              <span>S/ {adValorem.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">IGV (16%):</span>
              <span>S/ {igv.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">IPM (2%):</span>
              <span>S/ {ipm.toFixed(2)}</span>
            </div>
            <div className="flex justify-between pt-1 border-t border-border/40 font-bold text-primary">
              <span>Cuota 0010 (Tributos):</span>
              <span>S/ {totalDuties.toFixed(2)}</span>
            </div>
            <div className="flex justify-between font-bold text-amber-600 dark:text-amber-400">
              <span>Cuota 0026 (Percepción 3.5%):</span>
              <span>S/ {perception.toFixed(2)}</span>
            </div>
            <div className="flex justify-between pt-1 border-t border-border/40 font-bold text-foreground text-sm">
              <span>Total Tributos CDA (PEN):</span>
              <span>S/ {totalPayable.toFixed(2)}</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
