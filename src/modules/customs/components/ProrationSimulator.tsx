import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Sliders, Scale } from 'lucide-react';
import { type LocalExpenseInvoiceRecord } from '../types';

interface ProrationSimulatorProps {
  expenses?: LocalExpenseInvoiceRecord[];
  totalExpensePen: number;
  totalWeightKg?: number;
  totalFobUsd?: number;
  totalUnits?: number;
}

export const ProrationSimulator: React.FC<ProrationSimulatorProps> = ({
  expenses = [],
  totalExpensePen,
  totalWeightKg = 0,
  totalFobUsd = 0,
  totalUnits = 0,
}) => {
  const safeTotalPen = Number(totalExpensePen) || 0;

  const weightExpensePen = expenses
    .filter((e) => e.proration_method === 'PESO_BRUTO')
    .reduce((acc, e) => acc + (Number(e.net_amount_pen) || 0), 0);
  const fobExpensePen = expenses
    .filter((e) => e.proration_method === 'VALOR_FOB')
    .reduce((acc, e) => acc + (Number(e.net_amount_pen) || 0), 0);
  const unitsExpensePen = expenses
    .filter((e) => e.proration_method === 'UNIDADES')
    .reduce((acc, e) => acc + (Number(e.net_amount_pen) || 0), 0);

  const factorByWeight = totalWeightKg > 0 ? weightExpensePen / totalWeightKg : 0;
  const factorByFob = totalFobUsd > 0 ? fobExpensePen / totalFobUsd : 0;
  const factorByUnits = totalUnits > 0 ? unitsExpensePen / totalUnits : 0;

  return (
    <Card className="border-border/60 shadow-xs bg-card">
      <CardHeader className="p-4 pb-2">
        <CardTitle className="text-sm font-semibold flex items-center justify-between flex-wrap gap-2">
          <span className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-primary" />
            Factores Reales de Prorrateo (NIC 2 — Párrafo 11)
          </span>
          <Badge
            variant="outline"
            className="text-[10px] gap-1 font-mono text-emerald-600 border-emerald-300"
          >
            <Scale className="h-3 w-3" />
            Base Capitalizable: S/ {safeTotalPen.toFixed(2)}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 pt-2 space-y-3 text-xs">
        {safeTotalPen === 0 ? (
          <div className="p-3 text-center text-muted-foreground bg-muted/10 rounded-lg border border-dashed text-xs">
            No has vinculado facturas locales opcionales. Si tuviste gastos de almacenaje, agente de
            aduanas o transporte local, pulsa <strong>+ Registrar Factura Local</strong>; de lo contrario,
            puedes aprobar directamente el costeo con el valor CIF + Ad-Valorem.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-lg border border-border/40 bg-muted/20 space-y-1">
              <div className="flex justify-between items-center">
                <p className="font-bold text-foreground">Por Peso Bruto (kg)</p>
                <Badge variant="secondary" className="text-[9px]">
                  S/ {weightExpensePen.toFixed(2)}
                </Badge>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Base ÷ {totalWeightKg > 0 ? `${totalWeightKg.toFixed(2)} kg` : 'sin peso'}
              </p>
              <p className="text-sm font-mono font-bold text-primary pt-1">
                S/ {factorByWeight.toFixed(4)} / kg
              </p>
            </div>

            <div className="p-3 rounded-lg border border-border/40 bg-muted/20 space-y-1">
              <div className="flex justify-between items-center">
                <p className="font-bold text-foreground">Por Valor FOB ($)</p>
                <Badge variant="secondary" className="text-[9px]">
                  S/ {fobExpensePen.toFixed(2)}
                </Badge>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Base ÷ ${Number(totalFobUsd || 0).toLocaleString()} USD
              </p>
              <p className="text-sm font-mono font-bold text-primary pt-1">
                S/ {factorByFob.toFixed(6)} / USD
              </p>
            </div>

            <div className="p-3 rounded-lg border border-border/40 bg-muted/20 space-y-1">
              <div className="flex justify-between items-center">
                <p className="font-bold text-foreground">Por Unidades</p>
                <Badge variant="secondary" className="text-[9px]">
                  S/ {unitsExpensePen.toFixed(2)}
                </Badge>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Base ÷ {totalUnits} unid.
              </p>
              <p className="text-sm font-mono font-bold text-primary pt-1">
                S/ {factorByUnits.toFixed(4)} / unid.
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
