import React from 'react';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui';
import { CheckCircle2, ArrowRight, Layers, AlertTriangle } from 'lucide-react';
import { type LandedCostSheetRecord, type CustomsDeclarationRecord } from '../types';

interface LandedCostComparisonTableProps {
  sheet?: LandedCostSheetRecord | null;
  activeDeclaration?: CustomsDeclarationRecord | null;
  totalLocalExpensesPen?: number;
  fallbackDescription?: string;
  hasSignedReceipt?: boolean;
  conformingQtyBySku?: Record<string, number>;
  targetWarehouseCode?: string;
  onApproveLandedCost?: () => Promise<unknown>;
  onGoToReceipt?: () => void;
  onGoToKardex?: () => void;
  isApplying: boolean;
}

export const LandedCostComparisonTable: React.FC<LandedCostComparisonTableProps> = ({
  sheet,
  activeDeclaration,
  totalLocalExpensesPen = 0,
  fallbackDescription,
  hasSignedReceipt = false,
  conformingQtyBySku = {},
  targetWarehouseCode,
  onApproveLandedCost,
  onGoToReceipt,
  onGoToKardex,
  isApplying,
}) => {
  const isApproved = Boolean(
    sheet?.approved_by_accountant && sheet?.status === 'DEFINITIVO'
  );

  let breakdown = sheet?.series_breakdown || [];
  let totalCifPen = Number(sheet?.total_cif_pen) || 0;
  let totalExpensesPen =
    Number(sheet?.total_local_expenses_pen) || Number(totalLocalExpensesPen) || 0;
  let totalAdValoremPen = breakdown.reduce(
    (acc, r) => acc + (Number(r.ad_valorem_pen) || 0),
    0
  );
  let totalCostPen =
    Number(sheet?.total_inventory_cost_pen) ||
    Number((totalCifPen + totalAdValoremPen + totalExpensesPen).toFixed(2));

  if (
    breakdown.length === 0 &&
    activeDeclaration?.series &&
    activeDeclaration.series.length > 0
  ) {
    const totalFob = activeDeclaration.fob_total_usd || 1;
    totalCifPen = activeDeclaration.cif_total_pen || 0;

    breakdown = activeDeclaration.series.map((s, idx) => {
      const fobRatio = (s.fob_usd || 0) / totalFob;
      const sCifPen = Number((totalCifPen * fobRatio).toFixed(2));
      const sAdValoremPen = Number(
        (sCifPen * ((s.ad_valorem_rate || 0) / 100)).toFixed(2)
      );
      const sExpPen = Number((totalExpensesPen * fobRatio).toFixed(2));
      const sTotalPen = sCifPen + sAdValoremPen + sExpPen;
      const qty = s.physical_quantity || 1;
      const unitCost = Number((sTotalPen / qty).toFixed(3));

      return {
        series_id: `series-${s.series_order || idx + 1}`,
        series_order: s.series_order || idx + 1,
        product_code: s.product_code || `SKU-${idx + 1}`,
        commercial_description:
          s.commercial_description || fallbackDescription || 'Mercancía nacionalizada',
        physical_quantity: qty,
        cif_pen: sCifPen,
        ad_valorem_pen: sAdValoremPen,
        allocated_local_expenses_pen: sExpPen,
        total_landed_cost_pen: sTotalPen,
        final_landed_cost_unit_pen: unitCost,
      };
    });

    totalAdValoremPen = Number(
      breakdown.reduce((acc, r) => acc + (Number(r.ad_valorem_pen) || 0), 0).toFixed(2)
    );
    totalCostPen = Number((totalCifPen + totalAdValoremPen + totalExpensesPen).toFixed(2));
  }

  return (
    <div className="space-y-4">
      {!hasSignedReceipt && !isApproved && (
        <Alert className="bg-amber-500/10 border-amber-500/30 text-xs">
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          <AlertTitle className="font-bold text-amber-600 dark:text-amber-400">
            Acta de Recepción Pendiente (Paso 5.1)
          </AlertTitle>
          <AlertDescription className="mt-1 flex flex-wrap items-center justify-between gap-2 text-muted-foreground">
            <span>
              Debes firmar el Acta de Recepción en Rampa antes de aprobar el costeo e ingresar el
              stock al Kardex.
            </span>
            {onGoToReceipt && (
              <Button
                size="sm"
                variant="outline"
                onClick={onGoToReceipt}
                className="h-7 text-xs border-amber-500/40"
              >
                Ir a Paso 5.1: Acta de Recepción
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}

      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h4 className="text-xs font-semibold text-foreground flex items-center gap-1.5">
            <Layers className="h-4 w-4 text-primary" />
            Desglose Analítico de Adquisición Final (Landed Cost NIC 2)
            {isApproved && (
              <Badge className="bg-emerald-600 text-white text-[10px] ml-1">
                Aprobado · En Kardex
              </Badge>
            )}
          </h4>
          <p className="text-[11px] text-muted-foreground">
            Costo total capitalizable: <strong>S/ {totalCostPen.toFixed(2)}</strong> · Excluye 100%
            créditos fiscales de IGV aduanero y local (NIC 2).
          </p>
        </div>

        {isApproved ? (
          <Button
            size="sm"
            variant="outline"
            className="h-8 text-xs gap-1.5 font-bold border-emerald-500/40 text-emerald-600 dark:text-emerald-400"
            onClick={onGoToKardex}
          >
            Consultar Ingreso en Kardex
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        ) : (
          <Button
            size="sm"
            className="h-8 text-xs gap-1.5 font-bold bg-primary text-primary-foreground hover:bg-primary/90"
            onClick={onApproveLandedCost}
            disabled={isApplying || breakdown.length === 0 || !hasSignedReceipt}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {isApplying
              ? 'Aprobando y Transmitiendo...'
              : 'Aprobar Costeo e Ingresar a Kardex'}
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <div className="rounded-lg border border-border/50 bg-muted/20 px-3 py-2">
          <span className="text-[10px] text-muted-foreground block">CIF Base (PEN)</span>
          <span className="font-mono font-semibold text-foreground">
            S/ {totalCifPen.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>
        <div className="rounded-lg border border-border/50 bg-muted/20 px-3 py-2">
          <span className="text-[10px] text-muted-foreground block">+ Ad-Valorem (PEN)</span>
          <span className="font-mono font-semibold text-foreground">
            S/ {totalAdValoremPen.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>
        <div className="rounded-lg border border-border/50 bg-muted/20 px-3 py-2">
          <span className="text-[10px] text-muted-foreground block">+ Gastos Locales Netos</span>
          <span className="font-mono font-semibold text-foreground">
            S/ {totalExpensesPen.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>
        <div className="rounded-lg border border-primary/30 bg-primary/5 px-3 py-2">
          <span className="text-[10px] text-muted-foreground block">
            = Total Kardex {targetWarehouseCode ? `(${targetWarehouseCode})` : ''}
          </span>
          <span className="font-mono font-bold text-primary">
            S/ {totalCostPen.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>
      </div>

      <div className="rounded-lg border border-border/60 overflow-hidden bg-card">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="w-[70px] text-xs font-semibold">Serie</TableHead>
              <TableHead className="text-xs font-semibold">Producto Declarado</TableHead>
              <TableHead className="w-[100px] text-right text-xs font-semibold">
                Stock Ingreso
              </TableHead>
              <TableHead className="w-[120px] text-right text-xs font-semibold">
                CIF Base (PEN)
              </TableHead>
              <TableHead className="w-[100px] text-right text-xs font-semibold">
                Ad-Valorem
              </TableHead>
              <TableHead className="w-[115px] text-right text-xs font-semibold">
                Gastos Locales
              </TableHead>
              <TableHead className="w-[140px] text-right text-xs font-semibold text-primary">
                Costo Unit. Real (NIC 2)
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {breakdown.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="p-8 text-center text-xs text-muted-foreground">
                  No hay series aduaneras cargadas para costeo. Verifica la DAM vinculada.
                </TableCell>
              </TableRow>
            ) : (
              breakdown.map((row) => {
                const conformingQty =
                  conformingQtyBySku[row.product_code] ?? row.physical_quantity;
                const unitCode =
                  activeDeclaration?.series?.find(
                    (s) => s.product_code === row.product_code || s.series_order === row.series_order
                  )?.physical_unit || 'NIU';
                return (
                  <TableRow key={row.series_id} className="hover:bg-muted/30">
                    <td className="p-3 font-mono text-xs font-semibold">
                      N° {row.series_order}
                    </td>
                    <TableCell className="text-xs text-foreground">
                      <span className="font-semibold block">{row.commercial_description}</span>
                      <span className="text-[10px] text-muted-foreground font-mono">
                        SKU: {row.product_code}
                      </span>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-right font-medium">
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">
                        {conformingQty} {unitCode}
                      </span>
                      {conformingQty !== row.physical_quantity && (
                        <span className="block text-[10px] text-amber-500">
                          de {row.physical_quantity} {unitCode} decl.
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-right text-muted-foreground">
                      S/{' '}
                      {Number(row.cif_pen || 0).toLocaleString('es-PE', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-right text-muted-foreground">
                      S/ {Number(row.ad_valorem_pen || 0).toFixed(2)}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-right text-muted-foreground">
                      S/{' '}
                      {Number(row.allocated_local_expenses_pen || 0).toLocaleString('es-PE', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-right font-bold text-primary">
                      <div className="flex items-center justify-end gap-1">
                        <ArrowRight className="h-3 w-3 text-muted-foreground" />
                        <span className="text-sm">
                          S/ {Number(row.final_landed_cost_unit_pen || 0).toFixed(3)}
                        </span>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};
