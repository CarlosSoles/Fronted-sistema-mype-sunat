import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Ship, Clock, DollarSign, ShieldCheck } from 'lucide-react';
import { type CustomsDeclarationRecord, type CustomsShipmentSummary } from '../types';

interface CustomsKpiGridProps {
  shipments: CustomsShipmentSummary[];
  declarations?: CustomsDeclarationRecord[];
  pendingSettlementsCount?: number;
  pendingSettlementsAmountPen?: number;
  totalCifUsd?: number;
  totalCifPen?: number;
  exchangeRate?: number;
}

export const CustomsKpiGrid: React.FC<CustomsKpiGridProps> = ({
  shipments,
  declarations = [],
  pendingSettlementsCount = 0,
  pendingSettlementsAmountPen = 0,
  totalCifUsd = 0,
  totalCifPen = 0,
  exchangeRate = 0,
}) => {
  const inProgressShipments = shipments.filter(
    (s) => !['COSTEADO', 'CERRADO', 'CANCELADO'].includes((s.status || '').toUpperCase())
  ).length;

  const costedShipments = shipments.filter((s) =>
    ['COSTEADO', 'CERRADO'].includes((s.status || '').toUpperCase())
  ).length;

  const computedCifPen =
    totalCifPen > 0 ? totalCifPen : Number((totalCifUsd * (exchangeRate || 0)).toFixed(2));

  const verdeCount = declarations.filter(
    (d) => (d.channel || '').toUpperCase() === 'VERDE'
  ).length;
  const naranjaCount = declarations.filter(
    (d) => (d.channel || '').toUpperCase() === 'NARANJA'
  ).length;
  const rojoCount = declarations.filter(
    (d) => (d.channel || '').toUpperCase() === 'ROJO'
  ).length;
  const pendienteCount = declarations.filter(
    (d) => !d.channel || (d.channel || '').toUpperCase() === 'PENDIENTE'
  ).length;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <Card className="border-border/60 shadow-xs">
        <CardContent className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Total CIF Importado</p>
            <h4 className="text-lg font-bold tracking-tight mt-1">
              ${totalCifUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </h4>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              ≈ S/ {computedCifPen.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
          </div>
          <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <DollarSign className="h-5 w-5" />
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/60 shadow-xs">
        <CardContent className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Embarques en Curso</p>
            <h4 className="text-lg font-bold tracking-tight mt-1">{inProgressShipments}</h4>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {costedShipments} {costedShipments === 1 ? 'nacionalizado en Kardex' : 'nacionalizados en Kardex'}
            </p>
          </div>
          <div className="h-10 w-10 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Ship className="h-5 w-5" />
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/60 shadow-xs">
        <CardContent className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Liquidaciones CDA Pendientes</p>
            <h4 className="text-lg font-bold tracking-tight mt-1">{pendingSettlementsCount}</h4>
            <p
              className={`text-[11px] font-medium mt-0.5 ${
                pendingSettlementsCount > 0
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {pendingSettlementsCount > 0
                ? `S/ ${pendingSettlementsAmountPen.toLocaleString('es-PE', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })} por cancelar`
                : 'Al día con SUNAT'}
            </p>
          </div>
          <div className="h-10 w-10 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Clock className="h-5 w-5" />
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/60 shadow-xs">
        <CardContent className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Canales de Control SUNAT</p>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <span className="font-bold text-xs text-emerald-600 dark:text-emerald-400">
                🟢 {verdeCount} Verde
              </span>
              <span className="font-bold text-xs text-amber-600 dark:text-amber-400">
                🟠 {naranjaCount} Naranja
              </span>
              <span className="font-bold text-xs text-rose-600 dark:text-rose-400">
                🔴 {rojoCount} Rojo
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {declarations.length === 0
                ? 'Sin DAM numeradas'
                : pendienteCount > 0
                ? `${declarations.length} DAM · ${pendienteCount} sin canal`
                : `Sobre ${declarations.length} DAM registradas`}
            </p>
          </div>
          <div className="h-10 w-10 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <ShieldCheck className="h-5 w-5" />
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
