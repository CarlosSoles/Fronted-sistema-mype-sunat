import React, { useEffect, useState } from 'react';
import { Card, Button, Badge, Alert, AlertTitle, AlertDescription, Input } from '@/components/ui';
import { CheckCircle2, ShieldCheck, FileCheck, Truck, UserCheck, AlertCircle, ArrowRight } from 'lucide-react';
import { goodsReceiptApi } from '../services/goodsReceiptApi';
import { useAuthStore } from '@/stores/authStore';
import { type GoodsReceiptRecord } from '../types';

export interface ReceiptItemState {
  seriesOrder: number;
  productCode: string;
  description: string;
  unitCode: string;
  destinationType: 'MERCADERIA' | 'ACTIVO_FIJO';
  declaredQty: number;
  receivedQty: number;
  conformingQty: number;
  damagedQty: number;
  discrepancyReason: string;
}

interface GoodsReceiptTabContentProps {
  shipmentId: string;
  shipmentNumber?: string;
  declarationId?: string;
  duaNumber?: string;
  warehouses?: Array<{ warehouse_code: string; description: string }>;
  existingReceipt?: GoodsReceiptRecord | null;
  initialItems?: ReceiptItemState[];
  onReceiptConfirmed?: (receipt: GoodsReceiptRecord) => void;
  onGoToCosting?: () => void;
}

const blockInvalidNumberKeys = (e: React.KeyboardEvent<HTMLInputElement>) => {
  if (['-', '+', 'e', 'E'].includes(e.key)) {
    e.preventDefault();
  }
};

export const GoodsReceiptTabContent: React.FC<GoodsReceiptTabContentProps> = ({
  shipmentId,
  shipmentNumber,
  declarationId = '',
  duaNumber = '',
  warehouses = [],
  existingReceipt = null,
  initialItems,
  onReceiptConfirmed,
  onGoToCosting,
}) => {
  const user = useAuthStore((s) => s.user);
  const userName = user?.fullName || user?.name || 'Responsable de Almacén Central';

  const warehouseOptions =
    warehouses.length > 0
      ? warehouses
      : [{ warehouse_code: 'ALM-01', description: 'Almacén Principal' }];

  const [isSigned, setIsSigned] = useState(Boolean(existingReceipt));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [warehouseCode, setWarehouseCode] = useState(
    existingReceipt?.warehouseCode || warehouseOptions[0]?.warehouse_code || 'ALM-01'
  );
  const [sealNumber, setSealNumber] = useState(existingReceipt?.sealNumber || '');
  const [sealStatus, setSealStatus] = useState<'INTACTO' | 'VIOLADO' | 'SIN_PRECINTO'>('INTACTO');
  const [items, setItems] = useState<ReceiptItemState[]>(
    initialItems && initialItems.length > 0 ? initialItems : []
  );

  useEffect(() => {
    setErrorMessage(null);
    if (existingReceipt) {
      setIsSigned(true);
      setWarehouseCode(existingReceipt.warehouseCode || warehouseOptions[0]?.warehouse_code || 'ALM-01');
      setSealNumber(existingReceipt.sealNumber || '');
      const obs = String(existingReceipt.observations || '').toUpperCase();
      if (obs.includes('VIOLADO')) setSealStatus('VIOLADO');
      else if (obs.includes('SIN_PRECINTO')) setSealStatus('SIN_PRECINTO');
      else setSealStatus('INTACTO');

      if (existingReceipt.items && existingReceipt.items.length > 0) {
        setItems(
          existingReceipt.items.map((it, idx) => {
            const received = Number(it.receivedQuantity ?? 0);
            const damaged = Number(it.damagedQuantity ?? 0);
            return {
              seriesOrder: idx + 1,
              productCode: it.productCode,
              description: it.commercialDescription,
              unitCode: it.unitCode || 'NIU',
              destinationType: it.destinationType || 'MERCADERIA',
              declaredQty: Number(it.declaredQuantity ?? 0),
              receivedQty: received,
              conformingQty: Math.max(0, received - damaged),
              damagedQty: damaged,
              discrepancyReason: it.discrepancyReason || '',
            };
          })
        );
      }
      return;
    }

    setIsSigned(false);
    setSealNumber('');
    setSealStatus('INTACTO');
    setWarehouseCode(warehouseOptions[0]?.warehouse_code || 'ALM-01');
    if (initialItems && initialItems.length > 0) {
      setItems(initialItems);
    } else {
      setItems([]);
    }
  }, [shipmentId, existingReceipt?.id]);

  useEffect(() => {
    if (!existingReceipt && initialItems && initialItems.length > 0) {
      setItems(initialItems);
    }
  }, [initialItems, existingReceipt]);

  const handleReceivedChange = (index: number, rawValue: string) => {
    const val = Math.max(0, Number(rawValue) || 0);
    setItems((prev) => {
      const copy = [...prev];
      const cur = copy[index];
      const safeDamaged = Math.min(val, cur.damagedQty);
      copy[index] = {
        ...cur,
        receivedQty: val,
        damagedQty: safeDamaged,
        conformingQty: Math.max(0, val - safeDamaged),
      };
      return copy;
    });
  };

  const handleDamagedChange = (index: number, rawValue: string) => {
    const val = Math.max(0, Number(rawValue) || 0);
    setItems((prev) => {
      const copy = [...prev];
      const cur = copy[index];
      const clampedDamaged = Math.min(val, cur.receivedQty);
      copy[index] = {
        ...cur,
        damagedQty: clampedDamaged,
        conformingQty: Math.max(0, cur.receivedQty - clampedDamaged),
      };
      return copy;
    });
  };

  const handleReasonChange = (index: number, value: string) => {
    setItems((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], discrepancyReason: value.slice(0, 200) };
      return copy;
    });
  };

  const shortExpCode = shipmentNumber || `EXP-${shipmentId.slice(0, 8).toUpperCase()}`;
  const receiptNumberOfficial =
    existingReceipt?.receiptNumber || `REC-${shortExpCode}`;

  const validateReceipt = (): string | null => {
    if (!declarationId) {
      return 'El expediente seleccionado no tiene una DAM/DUA vinculada.';
    }
    if (items.length === 0) {
      return 'No hay ítems aduaneros declarados en la DAM para recepcionar.';
    }
    if (sealStatus === 'INTACTO' && sealNumber.trim() && sealNumber.trim().length < 4) {
      return 'El N° de precinto debe tener al menos 4 caracteres.';
    }
    for (const it of items) {
      if (it.receivedQty < 0 || it.damagedQty < 0) {
        return `Ítem ${it.productCode}: las cantidades no pueden ser negativas.`;
      }
      if (it.damagedQty > it.receivedQty) {
        return `Ítem ${it.productCode}: la merma (${it.damagedQty}) no puede superar a lo recibido (${it.receivedQty}).`;
      }
      const hasDiscrepancy =
        it.receivedQty !== it.declaredQty || it.damagedQty > 0 || sealStatus === 'VIOLADO';
      if (hasDiscrepancy && it.discrepancyReason.trim().length < 5) {
        return `Ítem ${it.productCode}: debes ingresar una observación en rampa (mín. 5 caracteres) al existir faltante, sobrante, merma o precinto violado.`;
      }
    }
    return null;
  };

  const handleConfirm = async () => {
    const err = validateReceipt();
    if (err) {
      setErrorMessage(err);
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    const hasAnyDiff = items.some(
      (it) => it.receivedQty < it.declaredQty || it.damagedQty > 0
    );
    try {
      const created = await goodsReceiptApi.confirmReceipt({
        receiptNumber: receiptNumberOfficial,
        shipmentId,
        declarationId,
        warehouseCode,
        responsibleName: `${userName} (Almacén)`,
        sealNumber: sealNumber.trim().toUpperCase() || undefined,
        receptionType: hasAnyDiff ? 'PARCIAL' : 'TOTAL',
        observations: `Precinto: ${sealStatus}${sealNumber.trim() ? ` (${sealNumber.trim().toUpperCase()})` : ''}`,
        items: items.map((it) => ({
          productCode: it.productCode,
          commercialDescription: it.description,
          declaredQuantity: it.declaredQty,
          receivedQuantity: Number(it.receivedQty),
          damagedQuantity: Number(it.damagedQty),
          discrepancyReason: it.discrepancyReason.trim() || undefined,
          unitCode: it.unitCode || 'NIU',
          destinationType: it.destinationType,
        })),
      });
      setIsSigned(true);
      onReceiptConfirmed?.(created);
    } catch (err: any) {
      setErrorMessage(
        err?.response?.data?.message ||
          err?.message ||
          'No se pudo guardar el Acta de Recepción en la base de datos.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 text-xs">
      {errorMessage && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle className="font-bold">Validación de Recepción Física</AlertTitle>
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}

      {/* Alerta Normativa de Recepción Física */}
      <Alert className="bg-primary/5 border-primary/20">
        <ShieldCheck className="h-4 w-4 text-primary" />
        <AlertTitle className="font-bold text-foreground">
          Paso 5.1 — Conformidad Física en Almacén (Etapas 11 y 12)
        </AlertTitle>
        <AlertDescription className="text-muted-foreground mt-0.5">
          Confirma cuántas unidades llegaron en buen estado y cuántas presentaron merma o avería. Solo
          las unidades <strong>Conformes (Stock)</strong> ingresarán luego al Kardex al aprobar el
          costeo en el paso 5.2.
        </AlertDescription>
      </Alert>

      {/* Cabecera del Acta de Recepción Física */}
      <Card className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-card border-border">
        <div>
          <span className="text-[10px] text-muted-foreground uppercase font-semibold block">
            N° Acta Oficial:
          </span>
          <span className="font-mono font-bold text-primary text-sm">{receiptNumberOfficial}</span>
        </div>
        <div>
          <span className="text-[10px] text-muted-foreground uppercase font-semibold block">
            DAM / DUA Vinculada:
          </span>
          <span className="font-mono font-bold text-foreground">
            {duaNumber || (declarationId ? `${declarationId.slice(0, 8)}...` : 'Sin DAM')}
          </span>
        </div>
        <div>
          <label className="text-[10px] text-muted-foreground uppercase font-semibold block mb-1">
            Almacén Receptor *:
          </label>
          <select
            value={warehouseCode}
            onChange={(e) => setWarehouseCode(e.target.value)}
            disabled={isSigned}
            aria-label="Almacén Receptor"
            className="w-full h-7 text-xs border rounded px-1.5 bg-background font-semibold"
          >
            {warehouseOptions.map((w) => (
              <option key={w.warehouse_code} value={w.warehouse_code}>
                {w.warehouse_code} - {w.description}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-[10px] text-muted-foreground uppercase font-semibold block mb-1">
            N° Precinto (Opcional):
          </label>
          <Input
            value={sealNumber}
            disabled={isSigned}
            onChange={(e) =>
              setSealNumber(e.target.value.replace(/\s+/g, '').toUpperCase().slice(0, 25))
            }
            placeholder="Ej. SEAL-984512"
            aria-label="N° Precinto"
            className="h-7 text-xs font-mono uppercase"
          />
        </div>
        <div>
          <label className="text-[10px] text-muted-foreground uppercase font-semibold block mb-1">
            Estado de Precinto *:
          </label>
          <select
            value={sealStatus}
            onChange={(e) =>
              setSealStatus(e.target.value as 'INTACTO' | 'VIOLADO' | 'SIN_PRECINTO')
            }
            disabled={isSigned}
            aria-label="Estado de Precinto"
            className="w-full h-7 text-xs border rounded px-1.5 bg-background font-mono font-semibold"
          >
            <option value="INTACTO">INTACTO (Conforme)</option>
            <option value="VIOLADO">VIOLADO (Observado)</option>
            <option value="SIN_PRECINTO">SIN PRECINTO</option>
          </select>
        </div>
      </Card>

      {/* Grilla de Inspección Física por Serie */}
      <Card className="p-0 border overflow-hidden">
        <div className="p-3 bg-muted/40 border-b flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Truck className="h-4 w-4 text-primary" />
            <span className="font-bold uppercase tracking-wider text-[11px]">
              Conteo Físico en Rampa y Clasificación de Mermas
            </span>
          </div>
          {isSigned && (
            <Badge className="bg-emerald-600 text-white gap-1 text-[10px]">
              <CheckCircle2 className="h-3 w-3" /> Acta Firmada ({existingReceipt?.status || 'CONFORME'})
            </Badge>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted text-[11px] font-semibold text-muted-foreground border-b">
              <tr>
                <th className="p-2.5">Serie / SKU</th>
                <th className="p-2.5">Descripción Mercancía</th>
                <th className="p-2.5">Destino</th>
                <th className="p-2.5 text-right">Cant. Declarada</th>
                <th className="p-2.5 text-right">Recibida Hoy</th>
                <th className="p-2.5 text-right">Averiada (Merma)</th>
                <th className="p-2.5 text-right">Conforme (Stock)</th>
                <th className="p-2.5">Diferencia</th>
                <th className="p-2.5">Observaciones de Rampa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-6 text-center text-muted-foreground">
                    Cargando ítems de la DAM vinculada...
                  </td>
                </tr>
              ) : (
                items.map((it, idx) => {
                  const diff = Number(it.receivedQty) - Number(it.declaredQty);
                  const conforming = Math.max(0, Number(it.receivedQty) - Number(it.damagedQty));
                  return (
                    <tr key={`${it.productCode}-${idx}`} className="hover:bg-muted/30">
                      <td className="p-2.5 font-mono font-bold text-primary">{it.productCode}</td>
                      <td className="p-2.5 max-w-[200px] truncate">{it.description}</td>
                      <td className="p-2.5">
                        <Badge variant="outline" className="text-[10px] py-0">
                          {it.destinationType}
                        </Badge>
                      </td>
                      <td className="p-2.5 text-right font-mono font-semibold">
                        {it.declaredQty} {it.unitCode || 'NIU'}
                      </td>
                      <td className="p-2.5 text-right">
                        <input
                          type="number"
                          min={0}
                          step="any"
                          disabled={isSigned}
                          value={it.receivedQty}
                          onKeyDown={blockInvalidNumberKeys}
                          onChange={(e) => handleReceivedChange(idx, e.target.value)}
                          aria-label={`Recibida Hoy ${it.productCode}`}
                          className="w-16 h-7 text-right px-1 border rounded bg-background font-mono"
                        />
                      </td>
                      <td className="p-2.5 text-right">
                        <input
                          type="number"
                          min={0}
                          max={it.receivedQty}
                          step="any"
                          disabled={isSigned}
                          value={it.damagedQty}
                          onKeyDown={blockInvalidNumberKeys}
                          onChange={(e) => handleDamagedChange(idx, e.target.value)}
                          aria-label={`Averiada ${it.productCode}`}
                          className="w-16 h-7 text-right px-1 border rounded bg-background font-mono text-rose-600 font-bold"
                        />
                      </td>
                      <td className="p-2.5 text-right font-mono font-bold text-emerald-600">
                        {conforming} {it.unitCode || 'NIU'}
                      </td>
                      <td className="p-2.5">
                        {diff === 0 && it.damagedQty === 0 ? (
                          <Badge className="bg-emerald-600 text-white text-[10px]">Conforme (0)</Badge>
                        ) : diff < 0 ? (
                          <Badge className="bg-rose-600 text-white text-[10px]">Faltante ({diff})</Badge>
                        ) : diff > 0 ? (
                          <Badge className="bg-amber-600 text-white text-[10px]">Sobrante (+{diff})</Badge>
                        ) : (
                          <Badge className="bg-amber-600 text-white text-[10px]">
                            Merma ({it.damagedQty})
                          </Badge>
                        )}
                      </td>
                      <td className="p-2.5">
                        <input
                          type="text"
                          disabled={isSigned}
                          maxLength={200}
                          value={it.discrepancyReason}
                          onChange={(e) => handleReasonChange(idx, e.target.value)}
                          placeholder={
                            diff !== 0 || it.damagedQty > 0 || sealStatus === 'VIOLADO'
                              ? 'Motivo obligatorio...'
                              : 'Observación opcional...'
                          }
                          aria-label={`Observaciones ${it.productCode}`}
                          className="w-full h-7 px-1.5 text-xs border rounded bg-background"
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Botón de Firma de Acta / Siguiente Paso */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-muted/40 rounded-lg border">
        <div className="flex items-center gap-2">
          <UserCheck className="h-4 w-4 text-primary" />
          <span className="text-muted-foreground">
            Responsable: <strong className="text-foreground">{userName}</strong> · Fecha:{' '}
            {new Date().toLocaleDateString('es-PE')}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {!isSigned ? (
            <Button
              size="sm"
              className="gap-1.5 font-bold"
              onClick={handleConfirm}
              disabled={isSubmitting || items.length === 0}
            >
              <FileCheck className="h-3.5 w-3.5" />
              {isSubmitting ? 'Registrando Acta...' : 'Firmar y Confirmar Recepción Física'}
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={onGoToCosting}
              className="gap-1.5 font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              Continuar a Paso 5.2: Hoja de Costeo NIC 2
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
