import React, { useState } from 'react';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Copy, Check, CreditCard } from 'lucide-react';
import { type CustomsSettlementRecord } from '../types';

interface PendingSettlementsTableProps {
  settlements: CustomsSettlementRecord[];
  onOpenPayModal: (settlement: CustomsSettlementRecord) => void;
}

export const PendingSettlementsTable: React.FC<PendingSettlementsTableProps> = ({
  settlements,
  onOpenPayModal,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyCdaToClipboard = (id: string, cda: string) => {
    void navigator.clipboard?.writeText(cda);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
  };

  return (
    <div className="rounded-lg border border-border/60 overflow-hidden bg-card">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/40 hover:bg-muted/40">
            <TableHead className="w-[155px] text-xs font-semibold">DAM / Cuota</TableHead>
            <TableHead className="text-xs font-semibold">Código CDA (14 dígitos)</TableHead>
            <TableHead className="w-[115px] text-xs font-semibold">Monto (USD)</TableHead>
            <TableHead className="w-[125px] text-xs font-semibold">Monto (PEN)</TableHead>
            <TableHead className="w-[110px] text-xs font-semibold">Vencimiento</TableHead>
            <TableHead className="w-[100px] text-xs font-semibold">Estado</TableHead>
            <TableHead className="w-[175px] text-right text-xs font-semibold">Acción</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {settlements.length === 0 ? (
            <TableRow>
              <TableCell colSpan={7} className="h-24 text-center text-xs text-muted-foreground">
                No existen liquidaciones aduaneras registradas para este filtro.
              </TableCell>
            </TableRow>
          ) : (
            settlements.map((s) => {
              const cda = s.cda_number || s.settlement_number || '—';
              return (
                <TableRow key={s.id} className="hover:bg-muted/30">
                  <TableCell className="font-semibold text-xs space-y-0.5">
                    {s.declaration?.dua_number && (
                      <div className="font-mono text-[11px] text-primary font-bold">
                        {s.declaration.dua_number}
                      </div>
                    )}
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {s.settlement_type.includes('0010')
                        ? '0010 TRIBUTOS'
                        : s.settlement_type.includes('0026')
                        ? '0026 PERCEPCION'
                        : '0027 MULTA'}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs font-bold text-foreground">
                    <div className="flex items-center gap-1.5">
                      <span>{cda}</span>
                      {cda !== '—' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
                          title="Copiar CDA para banca por internet"
                          onClick={() => copyCdaToClipboard(s.id, cda)}
                        >
                          {copiedId === s.id ? (
                            <Check className="h-3 w-3 text-emerald-500" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </Button>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    ${Number(s.amount_usd ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </TableCell>
                  <TableCell className="font-mono text-xs font-bold text-primary">
                    S/ {Number(s.amount_pen ?? 0).toLocaleString('es-PE', { minimumFractionDigits: 2 })}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground font-mono">
                    {new Date(s.due_date).toLocaleDateString('es-PE')}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        s.status === 'PAGADA'
                          ? 'default'
                          : s.status === 'VENCIDA'
                            ? 'destructive'
                            : 'secondary'
                      }
                      className={`text-[10px] uppercase font-medium ${
                        s.status === 'GARANTIZADA'
                          ? 'bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-500/30'
                          : ''
                      }`}
                    >
                      {s.status === 'GARANTIZADA' ? 'EN CXP COMPRAS' : s.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {s.status === 'GARANTIZADA' ? (
                      <div className="flex flex-col items-end gap-1">
                        <span className="text-[10px] font-mono text-sky-600 dark:text-sky-400">
                          {s.bank_operation_number || 'CXP-SUNAT'} (Pendiente en Compras)
                        </span>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-6 text-[10px] px-2"
                          onClick={() => onOpenPayModal(s)}
                        >
                          Pago Directo Alternativo
                        </Button>
                      </div>
                    ) : s.status !== 'PAGADA' && s.status !== 'ANULADA' ? (
                      <Button
                        size="sm"
                        className="h-7 text-xs gap-1 px-2.5 font-bold"
                        onClick={() => onOpenPayModal(s)}
                      >
                        <CreditCard className="h-3 w-3" />
                        Pagar / Enviar a Compras
                      </Button>
                    ) : (
                      <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                        {s.bank_operation_number ? `OP: ${s.bank_operation_number}` : 'Cancelada'}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
    </div>
  );
};
