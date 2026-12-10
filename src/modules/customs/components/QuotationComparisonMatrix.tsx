import React, { useState } from 'react';
import { Card, CardHeader, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  importQuotationsApi,
  type ImportQuotationRecord,
  type ProformaRecord,
} from '../services/importQuotationsApi';
import { useAwardProforma, useDeleteProforma } from '../hooks/useImportQuotations';
import {
  Trophy,
  CheckCircle2,
  Ship,
  Trash2,
  Archive,
  Package,
  Plus,
  Pencil,
  Paperclip,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';

interface QuotationComparisonMatrixProps {
  quotation: ImportQuotationRecord;
  onOpenAddProforma: () => void;
  onEditProforma?: (proforma: ProformaRecord) => void;
  onOfferAccepted?: (result: {
    quotationId: string;
    supplierName: string;
    proformaNumber: string;
    orderNumber?: string | null;
    orderId?: string | null;
    reason: string;
  }) => void;
  onOrderCreated?: (orderId: string) => void;
}

export const QuotationComparisonMatrix: React.FC<QuotationComparisonMatrixProps> = ({
  quotation,
  onOpenAddProforma,
  onEditProforma,
  onOfferAccepted,
  onOrderCreated,
}) => {
  const awardMutation = useAwardProforma();
  const deleteMutation = useDeleteProforma();

  const [acceptingProforma, setAcceptingProforma] = useState<ProformaRecord | null>(null);
  const [acceptStep, setAcceptStep] = useState<'confirm' | 'reason'>('confirm');
  const [acceptReason, setAcceptReason] = useState('');
  const [acceptError, setAcceptError] = useState<string | null>(null);

  const openAcceptDialog = (proforma: ProformaRecord) => {
    setAcceptingProforma(proforma);
    setAcceptStep('confirm');
    setAcceptReason('');
    setAcceptError(null);
  };

  const closeAcceptDialog = () => {
    if (awardMutation.isPending) return;
    setAcceptingProforma(null);
    setAcceptStep('confirm');
    setAcceptReason('');
    setAcceptError(null);
  };

  const handleConfirmReason = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!acceptingProforma) return;

    const cleanReason = acceptReason.trim();
    if (!cleanReason) {
      setAcceptError('Debes escribir el motivo de tu elección antes de aceptar la oferta.');
      return;
    }
    if (cleanReason.length > 250) {
      setAcceptError('El motivo de elección no puede superar los 250 caracteres.');
      return;
    }

    setAcceptError(null);
    try {
      const res = await awardMutation.mutateAsync({
        quotationId: quotation.id,
        proformaId: acceptingProforma.id,
        reason: cleanReason,
      });
      const accepted = acceptingProforma;
      setAcceptingProforma(null);
      setAcceptStep('confirm');
      setAcceptReason('');
      if (onOfferAccepted) {
        onOfferAccepted({
          quotationId: quotation.id,
          supplierName: accepted.supplierName,
          proformaNumber: accepted.proformaNumber,
          orderNumber: res.generatedOrder?.orderNumber ?? null,
          orderId: res.generatedOrder?.id ?? null,
          reason: cleanReason,
        });
      } else if (onOrderCreated) {
        onOrderCreated(res.generatedOrder?.id || '');
      }
    } catch (err: any) {
      setAcceptError(err?.response?.data?.message || 'Error al aceptar la oferta.');
    }
  };

  const handleOpenDocument = async (proformaId: string) => {
    try {
      const blob = await importQuotationsApi.getProformaDocumentBlob(quotation.id, proformaId);
      const url = window.URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      window.setTimeout(() => window.URL.revokeObjectURL(url), 60_000);
    } catch {
      alert('No se pudo abrir el documento adjunto de esta proforma.');
    }
  };

  const handleDelete = async (proformaId: string) => {
    if (!window.confirm('¿Seguro de eliminar esta oferta de la mesa de negociación?')) return;
    try {
      await deleteMutation.mutateAsync({ quotationId: quotation.id, proformaId });
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Error al eliminar la proforma.');
    }
  };

  const proformas = quotation.proformas || [];
  const requestedItems = quotation.items || [];
  const isAwarded = quotation.status === 'ADJUDICADA';
  const canAddProforma = !isAwarded && quotation.status !== 'CANCELADA';

  return (
    <div className="space-y-4">
      {/* Banner del Requerimiento General */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-card border rounded-lg">
        <div>
          <span className="text-xs text-muted-foreground block font-medium">Mesa de Negociación Activa:</span>
          <span className="text-base font-bold text-foreground">{quotation.title}</span>
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <Badge variant="outline" className="font-mono text-[10px]">
              {quotation.quotationNumber}
            </Badge>
            <Badge
              variant={
                quotation.status === 'ADJUDICADA'
                  ? 'default'
                  : quotation.status === 'CANCELADA'
                  ? 'destructive'
                  : 'secondary'
              }
              className="text-[10px]"
            >
              {quotation.status === 'ADJUDICADA'
                ? '✅ Negociación Adjudicada'
                : quotation.status === 'CANCELADA'
                ? 'Cancelada'
                : '🟡 En Negociación / Evaluación'}
            </Badge>
            <span className="text-xs text-muted-foreground font-medium">
              Incoterm Obj.: <b>{quotation.targetIncoterm || 'FOB'}</b> · Moneda: <b>{quotation.targetCurrency || 'USD'}</b>
            </span>
            {quotation.order && (
              <button
                type="button"
                onClick={() => onOrderCreated?.(quotation.order!.id)}
                className="text-xs text-primary font-bold hover:underline inline-flex items-center gap-1"
              >
                Orden Vinculada: {quotation.order.orderNumber} <ExternalLink className="h-3 w-3" />
              </button>
            )}
          </div>
          {isAwarded && quotation.awardReason && (
            <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1.5 font-medium">
              Motivo de elección: {quotation.awardReason}
            </p>
          )}
        </div>

        {canAddProforma && proformas.length > 0 && (
          <Button onClick={onOpenAddProforma} size="sm" className="font-semibold gap-1.5 text-xs shadow-xs">
            <Plus className="h-3.5 w-3.5" />
            Registrar Otra Oferta
          </Button>
        )}
      </div>

      {/* Sección: Productos e Ítems Solicitados en esta Negociación */}
      <Card className="border shadow-xs">
        <CardHeader className="p-3 pb-2 border-b bg-muted/20">
          <div className="flex items-center justify-between">
            <span className="font-bold text-xs flex items-center gap-1.5 text-foreground">
              <Package className="h-3.5 w-3.5 text-primary" />
              Productos Requeridos del Inventario para esta Importación ({requestedItems.length})
            </span>
            {quotation.notes && (
              <span className="text-[11px] text-muted-foreground italic truncate max-w-md">
                Notas: {quotation.notes}
              </span>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {requestedItems.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/40 text-muted-foreground text-[10px] uppercase font-semibold">
                  <tr>
                    <th className="p-2.5">SKU</th>
                    <th className="p-2.5">Descripción del Producto</th>
                    <th className="p-2.5 text-right">Cant. Solicitada</th>
                    <th className="p-2.5 text-center">Unidad</th>
                    <th className="p-2.5 text-right">Precio Target Est.</th>
                    <th className="p-2.5">Partida Arancelaria</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {requestedItems.map((item, idx) => (
                    <tr key={idx} className="hover:bg-muted/20">
                      <td className="p-2.5 font-mono font-semibold text-primary">{item.sku || 'S/N'}</td>
                      <td className="p-2.5 font-medium">{item.description}</td>
                      <td className="p-2.5 text-right font-mono font-bold">{item.quantity}</td>
                      <td className="p-2.5 text-center text-muted-foreground">{item.unitCode || 'NIU'}</td>
                      <td className="p-2.5 text-right font-mono">
                        {item.targetPrice ? `$${Number(item.targetPrice).toFixed(2)}` : 'N/A'}
                      </td>
                      <td className="p-2.5 font-mono text-[11px] text-muted-foreground">{item.hsCode || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-3 text-center text-xs text-muted-foreground">
              {quotation.title} (Requerimiento general sin desglose detallado de ítems).
            </div>
          )}
        </CardContent>
      </Card>

      {/* Sección: Mesa de Proveedores Competidores */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="font-bold text-xs text-foreground flex items-center gap-1.5">
              <Ship className="h-4 w-4 text-primary" />
              Mesa Comparativa de Proveedores Extranjeros ({proformas.length} cotizaciones)
            </h4>
            <p className="text-[10px] text-muted-foreground">
              Compara precios FOB, costos de flete y seguro (CIF estimado), plazos de entrega y términos comerciales.
            </p>
          </div>
        </div>

        {proformas.length === 0 ? (
          <div className="p-8 text-center border-2 border-dashed rounded-lg bg-muted/10 space-y-3">
            <Ship className="h-10 w-10 text-muted-foreground mx-auto" />
            <h4 className="font-bold text-sm text-foreground">Aún no hay ofertas registradas en esta negociación</h4>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              Para seleccionar la mejor opción comercial, registra las cotizaciones de mínimo 3 a 4 proveedores extranjeros que suministren estos productos.
            </p>
            {canAddProforma && (
              <Button onClick={onOpenAddProforma} size="sm" className="font-semibold gap-1.5 mt-2">
                <Plus className="h-3.5 w-3.5" />
                Registrar Oferta de Proveedor
              </Button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {proformas.map((p) => {
              const isWinner = p.status === 'GANADORA';
              const isDiscarded = p.status === 'DESCARTADA_EN_CARTERA';

              return (
                <Card
                  key={p.id}
                  className={`border-2 transition-shadow text-xs flex flex-col justify-between ${
                    isWinner
                      ? 'border-emerald-500 bg-emerald-500/5 shadow-md'
                      : isDiscarded
                      ? 'border-border/60 opacity-85 bg-muted/20'
                      : 'border-border hover:border-primary/50'
                  }`}
                >
                  <CardHeader className="p-3.5 pb-2 border-b border-border/40">
                    <div className="flex items-start justify-between gap-1.5">
                      <div>
                        <span className="font-bold text-xs text-foreground block line-clamp-1">
                          {p.supplierName}
                        </span>
                        <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                          País: <b>{p.supplierCountry}</b> · Proforma: <b className="font-mono">{p.proformaNumber}</b>
                        </span>
                      </div>
                      {isWinner ? (
                        <Badge className="bg-emerald-600 text-white text-[9px] gap-1 shrink-0">
                          <Trophy className="h-3 w-3" /> GANADOR
                        </Badge>
                      ) : isDiscarded ? (
                        <Badge variant="secondary" className="text-[9px] shrink-0">
                          <Archive className="h-3 w-3 mr-0.5" /> En Cartera
                        </Badge>
                      ) : null}
                    </div>
                  </CardHeader>

                  <CardContent className="p-3.5 space-y-3 flex-1 flex flex-col justify-between">
                    <div className="space-y-2">
                      {/* Resumen Financiero */}
                      <div className="p-2 rounded bg-muted/40 space-y-1">
                        <div className="flex justify-between items-center">
                          <span className="text-muted-foreground text-[11px]">Total FOB:</span>
                          <span className="font-mono font-bold text-sm text-foreground">
                            ${p.totalFob.toFixed(2)} {p.currencyCode}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-[11px]">
                          <span className="text-muted-foreground">Flete + Seguro Est.:</span>
                          <span className="font-mono">${(p.estimatedFreight + p.estimatedInsurance).toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between items-center text-[11px] pt-1 border-t border-border/50">
                          <span className="font-semibold text-primary">Total CIF Est.:</span>
                          <span className="font-mono font-bold text-primary">
                            ${p.totalCif.toFixed(2)} {p.currencyCode}
                          </span>
                        </div>
                      </div>

                      {/* Condiciones Logísticas */}
                      <div className="space-y-1 text-[11px]">
                        <div className="flex justify-between py-0.5 border-b border-border/30">
                          <span className="text-muted-foreground">Incoterm:</span>
                          <span className="font-bold text-foreground">{p.incoterm}</span>
                        </div>
                        <div className="flex justify-between py-0.5 border-b border-border/30">
                          <span className="text-muted-foreground">Puerto Origen:</span>
                          <span className="font-medium">{p.originPort || 'No esp.'}</span>
                        </div>
                        <div className="flex justify-between py-0.5 border-b border-border/30">
                          <span className="text-muted-foreground">Plazo Entrega:</span>
                          <span className="font-medium font-mono">{p.leadTimeDays ?? 30} días</span>
                        </div>
                        <div className="py-0.5">
                          <span className="text-muted-foreground block text-[10px]">Pago:</span>
                          <span className="font-medium text-[11px] line-clamp-2">{p.paymentTerms || 'Contado / T/T'}</span>
                        </div>
                      </div>

                      {/* Desglose de Ítems Cotizados por este Proveedor */}
                      <div className="pt-2 border-t border-border/40">
                        <span className="text-[10px] font-semibold text-muted-foreground uppercase block mb-1">
                          Productos Cotizados ({p.items?.length || 0}):
                        </span>
                        <ul className="space-y-1 text-[11px]">
                          {(p.items || []).slice(0, 3).map((it, idx) => (
                            <li key={idx} className="flex justify-between text-muted-foreground">
                              <span className="truncate max-w-[130px]">{it.description}</span>
                              <span className="font-mono shrink-0">
                                {it.quantity} x ${it.unitPrice.toFixed(2)}
                              </span>
                            </li>
                          ))}
                          {(p.items || []).length > 3 && (
                            <li className="text-[10px] text-muted-foreground italic">
                              + {p.items.length - 3} ítems adicionales...
                            </li>
                          )}
                        </ul>
                      </div>

                      {(p.hasDocument || p.documentName) && (
                        <div className="pt-2 border-t border-border/40">
                          <button
                            type="button"
                            onClick={() => void handleOpenDocument(p.id)}
                            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-primary hover:underline"
                          >
                            <Paperclip className="h-3 w-3 shrink-0" />
                            <span className="truncate max-w-[200px]">
                              Ver documento: {p.documentName || 'proforma.pdf'}
                            </span>
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Acciones */}
                    <div className="pt-3 border-t border-border/40 space-y-1.5">
                      {!isAwarded && !isDiscarded && (
                        <Button
                          size="sm"
                          onClick={() => openAcceptDialog(p)}
                          disabled={awardMutation.isPending}
                          className="w-full font-bold gap-1 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Aceptar oferta
                        </Button>
                      )}

                      {!isAwarded && !isDiscarded && (
                        <div className="grid grid-cols-2 gap-1.5">
                          {onEditProforma && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => onEditProforma(p)}
                              className="h-7 text-[11px] gap-1"
                            >
                              <Pencil className="h-3 w-3" /> Editar
                            </Button>
                          )}
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDelete(p.id)}
                            disabled={deleteMutation.isPending}
                            className={`h-7 text-[11px] text-destructive hover:bg-destructive/10 ${
                              onEditProforma ? '' : 'col-span-2'
                            }`}
                          >
                            <Trash2 className="h-3 w-3 mr-1" /> Descartar
                          </Button>
                        </div>
                      )}

                      {isWinner && (
                        <div className="space-y-1.5">
                          <div className="text-center p-2 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-semibold">
                            {quotation.order
                              ? `Oferta Aceptada · Orden ${quotation.order.orderNumber}`
                              : 'Oferta Aceptada · Pendiente de Pedido'}
                          </div>
                          {!quotation.order && onOrderCreated && (
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => onOrderCreated('')}
                              className="w-full h-7 text-[11px] font-semibold bg-primary text-primary-foreground"
                            >
                              Ir a Registrar Pedido (Apartado 2)
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal 2 pasos: Confirmación y Motivo obligatorio (máx. 250 caracteres) */}
      <Dialog open={Boolean(acceptingProforma)} onOpenChange={(open) => !open && closeAcceptDialog()}>
        <DialogContent className="max-w-md text-xs">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-primary flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              {acceptStep === 'confirm' ? 'Confirmar Aceptación de Oferta' : 'Oferta Aceptada · Sustento de Elección'}
            </DialogTitle>
          </DialogHeader>

          {acceptingProforma && acceptStep === 'confirm' && (
            <div className="space-y-4 py-1">
              <p className="text-sm text-foreground leading-relaxed">
                ¿Estás seguro de aceptar la oferta de{' '}
                <strong className="text-primary">{acceptingProforma.supplierName}</strong>?
              </p>
              <div className="p-3 rounded-md bg-muted/30 border text-[11px] space-y-1 text-muted-foreground">
                <div>
                  Proforma: <strong className="text-foreground font-mono">{acceptingProforma.proformaNumber}</strong>
                </div>
                <div>
                  Total FOB: <strong className="text-foreground font-mono">{acceptingProforma.currencyCode} {acceptingProforma.totalFob.toFixed(2)}</strong> · Total CIF Est.:{' '}
                  <strong className="text-foreground font-mono">{acceptingProforma.currencyCode} {acceptingProforma.totalCif.toFixed(2)}</strong>
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" size="sm" onClick={closeAcceptDialog}>
                  Cancelar
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setAcceptStep('reason')}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                >
                  Sí
                </Button>
              </DialogFooter>
            </div>
          )}

          {acceptingProforma && acceptStep === 'reason' && (
            <form onSubmit={handleConfirmReason} className="space-y-3 py-1">
              <div className="p-2.5 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-[11px] font-medium">
                Se acepta la oferta de <strong>{acceptingProforma.supplierName}</strong>. Indica el motivo de elección para luego registrar el Pedido en el Apartado 2.
              </div>

              {acceptError && (
                <div className="flex items-center gap-2 p-2.5 rounded bg-destructive/10 text-destructive text-xs">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{acceptError}</span>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold block">¿Por qué elegiste esta oferta? *</label>
                  <span
                    className={`text-[10px] font-mono ${
                      acceptReason.length > 250 ? 'text-destructive font-bold' : 'text-muted-foreground'
                    }`}
                  >
                    {acceptReason.length}/250
                  </span>
                </div>
                <textarea
                  rows={3}
                  aria-label="Motivo de elección de la oferta"
                  placeholder="Ej. Mejor equilibrio entre tiempo de entrega, condiciones de pago y disponibilidad de stock..."
                  value={acceptReason}
                  onChange={(e) => setAcceptReason(e.target.value.slice(0, 250))}
                  maxLength={250}
                  required
                  className="w-full p-2.5 text-xs rounded-md border border-input bg-background resize-none"
                />
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={closeAcceptDialog}
                  disabled={awardMutation.isPending}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={awardMutation.isPending}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold gap-1.5"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {awardMutation.isPending ? 'Confirmando...' : 'Confirmar Aceptación'}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
