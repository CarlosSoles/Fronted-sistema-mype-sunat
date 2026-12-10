import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Page, PageHeader, Button, Card, Badge, FilterBar, FilterSearch } from '@/components/ui';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  PlusCircle,
  RefreshCw,
  Eye,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  ArrowRight,
  CreditCard,
  Ship,
  FileCheck,
  Radio,
  ShieldCheck,
} from 'lucide-react';
import { formatCurrency } from '@/lib/formatters';
import { type CustomsDeclarationRecord, type CustomsChannel } from '../types';
import { DamFormatsViewerModal } from '../components/DamFormatsViewerModal';
import { customsDeclarationsApi } from '../services/customsDeclarationsApi';
import { customsShipmentsApi } from '../services/customsShipmentsApi';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

const formatNumerationDate = (dateVal: string | undefined) => {
  if (!dateVal) return '—';
  try {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return dateVal;
    return d.toLocaleDateString('es-PE', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return dateVal;
  }
};

export default function DeclarationsListPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [channelFilter, setChannelFilter] = useState<string>('ALL');
  const [selectedDam, setSelectedDam] = useState<CustomsDeclarationRecord | null>(null);

  // Modal Asignación de Canal SUNAT
  const [channelModalDam, setChannelModalDam] = useState<CustomsDeclarationRecord | null>(null);
  const [selectedChannel, setSelectedChannel] = useState<'AUTO' | 'VERDE' | 'NARANJA' | 'ROJO'>('VERDE');
  const [channelNotes, setChannelNotes] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Modal Autorizar Levante (Naranja / Rojo o regularización tras pago)
  const [releaseModalDam, setReleaseModalDam] = useState<CustomsDeclarationRecord | null>(null);
  const [releaseNotes, setReleaseNotes] = useState('');

  const { data: declarations = [], refetch } = useQuery<CustomsDeclarationRecord[]>({
    queryKey: ['customs-declarations-list'],
    queryFn: async () => {
      const res = await customsDeclarationsApi.getDeclarations();
      return Array.isArray(res) ? res : [];
    },
  });

  const { data: allShipments = [], refetch: refetchShipments } = useQuery({
    queryKey: ['customs-shipments', 'for-dam-queue'],
    queryFn: () => customsShipmentsApi.getShipments(),
    staleTime: 1000 * 60 * 2,
  });

  const invalidateAllCustoms = () => {
    void queryClient.invalidateQueries({ queryKey: ['customs-declarations-list'] });
    void queryClient.invalidateQueries({ queryKey: ['customs-declarations'] });
    void queryClient.invalidateQueries({ queryKey: ['customs-shipments'] });
    void queryClient.invalidateQueries({ queryKey: ['customs-shipment'] });
    void queryClient.invalidateQueries({ queryKey: ['customs-settlements'] });
    void queryClient.invalidateQueries({ queryKey: ['customs', 'landed-cost', 'eligible-shipments'] });
  };

  const assignChannelMutation = useMutation({
    mutationFn: ({
      declarationId,
      channel,
      notes,
    }: {
      declarationId: string;
      channel: 'AUTO' | 'VERDE' | 'NARANJA' | 'ROJO';
      notes?: string;
    }) => customsDeclarationsApi.assignChannel(declarationId, { channel, notes }),
    onSuccess: (res) => {
      invalidateAllCustoms();
      setChannelModalDam(null);
      setChannelNotes('');
      setActionError(null);
      setActionSuccess(res.message);
    },
    onError: (err: any) => {
      setActionError(
        err?.response?.data?.message || err?.message || 'No se pudo asignar el Canal SUNAT.'
      );
    },
  });

  const grantReleaseMutation = useMutation({
    mutationFn: ({ declarationId, notes }: { declarationId: string; notes?: string }) =>
      customsDeclarationsApi.grantRelease(declarationId, { inspection_notes: notes }),
    onSuccess: (res) => {
      invalidateAllCustoms();
      setReleaseModalDam(null);
      setReleaseNotes('');
      setActionError(null);
      setActionSuccess(res.message);
    },
    onError: (err: any) => {
      setActionError(
        err?.response?.data?.message || err?.message || 'No se pudo autorizar el Levante.'
      );
    },
  });

  const pendingDamShipments = allShipments.filter(
    (s) =>
      (s.status === 'ARRIBADO' || s.status === 'EN_DESPACHO') &&
      (s.declarations_count ?? 0) === 0 &&
      !declarations.some((d) => d.shipment_id === s.id)
  );

  const filteredDams = declarations.filter((d) => {
    const term = (searchTerm || '').trim().toLowerCase();
    const duaNumber = String(d.dua_number || '').toLowerCase();
    const shipmentRef = String(d.shipment_number || d.shipment_id || '').toLowerCase();
    const supplier = String(d.supplier_name || '').toLowerCase();
    const matchesSearch =
      !term || duaNumber.includes(term) || shipmentRef.includes(term) || supplier.includes(term);
    const matchesChannel = channelFilter === 'ALL' || d.channel === channelFilter;
    return matchesSearch && matchesChannel;
  });

  const getPendingDebt = (dam: CustomsDeclarationRecord) =>
    dam.pending_debt_pen ??
    dam.total_customs_taxes_pen ??
    ((dam.total_ad_valorem_pen || 0) +
      (dam.total_igv_pen || 0) +
      (dam.total_ipm_pen || 0) +
      (dam.total_perception_pen || 0));

  const totalPendingDebtPen = declarations.reduce((acc, d) => acc + getPendingDebt(d), 0);
  const pendingChannelCount = declarations.filter(
    (d) => !d.channel || d.channel === 'PENDIENTE'
  ).length;
  const releasedCount = declarations.filter((d) =>
    ['CON_LEVANTE', 'COSTEADO', 'CERRADO'].includes(String(d.shipment_status || ''))
  ).length;

  const getChannelBadge = (ch: CustomsChannel) => {
    switch (ch) {
      case 'VERDE':
        return (
          <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1 text-[10px]">
            <CheckCircle2 className="h-3 w-3" /> Verde (Levante Inmediato)
          </Badge>
        );
      case 'NARANJA':
        return (
          <Badge className="bg-amber-500 hover:bg-amber-600 text-white gap-1 text-[10px]">
            <AlertTriangle className="h-3 w-3" /> Naranja (Doc. Aduanas)
          </Badge>
        );
      case 'ROJO':
        return (
          <Badge className="bg-rose-600 hover:bg-rose-700 text-white gap-1 text-[10px]">
            <ShieldAlert className="h-3 w-3" /> Rojo (Aforo Físico)
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="text-[10px] border-amber-500/40 text-amber-500">
            Canal Pendiente
          </Badge>
        );
    }
  };

  return (
    <Page>
      <PageHeader
        title="4. Despacho y Declaración Aduanera (DAM / DUA)"
        description="Flujo oficial SUNAT: 1) Numerar DAM desde expediente arribado, 2) Asignar Canal de Control, 3) Liquidar Tributos (CDA) y 4) Obtener Levante hacia Almacén."
      >
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigate('/customs/settlements')}
            className="text-xs gap-1.5 h-8"
          >
            <CreditCard className="h-3.5 w-3.5" />
            Mesa de Tributos CDA
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              void refetch();
              void refetchShipments();
            }}
            className="text-xs gap-1.5 h-8"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Actualizar
          </Button>
        </div>
      </PageHeader>

      <div className="space-y-4">
        {actionSuccess && (
          <Card className="p-3 border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{actionSuccess}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionSuccess(null)}
              className="text-[11px] underline"
            >
              Cerrar
            </button>
          </Card>
        )}

        {/* Resumen del flujo en Paso 4 (sin banner engañoso de una sola DAM) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <Card className="p-3 border border-border/70">
            <span className="text-[11px] text-muted-foreground uppercase font-semibold block">
              1. Por Numerar (Arribados)
            </span>
            <span className="text-lg font-bold font-mono text-primary">
              {pendingDamShipments.length} expediente(s)
            </span>
          </Card>
          <Card className="p-3 border border-border/70">
            <span className="text-[11px] text-muted-foreground uppercase font-semibold block">
              2. Canal SUNAT Pendiente
            </span>
            <span className="text-lg font-bold font-mono text-amber-500">
              {pendingChannelCount} DAM(s)
            </span>
          </Card>
          <Card className="p-3 border border-border/70">
            <span className="text-[11px] text-muted-foreground uppercase font-semibold block">
              3. Deuda CDA Exigible
            </span>
            <span className="text-lg font-bold font-mono text-foreground">
              {formatCurrency(totalPendingDebtPen, 'PEN')}
            </span>
          </Card>
          <Card className="p-3 border border-border/70">
            <span className="text-[11px] text-muted-foreground uppercase font-semibold block">
              4. Con Levante (Paso 5)
            </span>
            <span className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400">
              {releasedCount} DAM(s)
            </span>
          </Card>
        </div>

        {/* Bandeja de Expedientes Arribados Pendientes de DAM */}
        {pendingDamShipments.length > 0 && (
          <Card className="p-4 border border-primary/30 bg-primary/5 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-xs font-semibold text-primary flex items-center gap-1.5">
                <FileCheck className="h-4 w-4" />
                Expedientes Arribados Listos para Numerar DAM ({pendingDamShipments.length})
              </div>
              <span className="text-[11px] text-muted-foreground">
                Selecciona un expediente para generar su DAM y cuotas CDA ante SUNAT
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {pendingDamShipments.map((ship) => {
                const hasBroker = Boolean(ship.customs_broker_id || ship.broker_name);
                return (
                  <div
                    key={ship.id}
                    className="p-3 rounded-lg border border-border/70 bg-background/80 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-foreground">
                          {ship.shipment_number}
                        </span>
                        <Badge variant="outline" className="text-[10px]">
                          {ship.status}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {ship.supplier_name || 'Proveedor por confirmar'} · BL:{' '}
                        <span className="font-mono">{ship.transport_doc_number || '—'}</span>
                      </p>
                    </div>
                    {hasBroker ? (
                      <Button
                        size="sm"
                        onClick={() => navigate(`/customs/declarations/new?shipmentId=${ship.id}`)}
                        className="h-7 text-[11px] gap-1 shrink-0"
                      >
                        Numerar DAM
                        <ArrowRight className="h-3 w-3" />
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => navigate(`/customs/shipments/${ship.id}`)}
                        className="h-7 text-[11px] shrink-0 border-amber-500/40 text-amber-400"
                      >
                        Asignar Agente →
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        )}

        {declarations.length === 0 && pendingDamShipments.length === 0 && (
          <Card className="p-6 text-center border-dashed">
            <h3 className="text-sm font-semibold text-foreground">
              No hay declaraciones DAM ni expedientes arribados pendientes
            </h3>
            <p className="text-xs text-muted-foreground mt-1 max-w-md mx-auto">
              Confirma el arribo de un embarque y asigna un agente aduanero en el Apartado 3 para
              habilitar la numeración DAM en este paso.
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => navigate('/customs/shipments')}
              className="mt-3 text-xs gap-1.5 font-semibold"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              Ir a Tránsito y Arribo (Paso 3)
            </Button>
          </Card>
        )}

        {/* Barra de Filtros */}
        <FilterBar>
          <FilterSearch
            placeholder="Buscar por N° DAM (ej. 118-2026-10-...) o Expediente..."
            value={searchTerm}
            onChange={setSearchTerm}
            className="max-w-md"
          />
          <div className="flex gap-1.5 ml-auto text-xs flex-wrap">
            {['ALL', 'PENDIENTE', 'VERDE', 'NARANJA', 'ROJO'].map((ch) => (
              <Button
                key={ch}
                size="sm"
                variant={channelFilter === ch ? 'default' : 'ghost'}
                onClick={() => setChannelFilter(ch)}
                className="h-8 text-xs px-2.5"
              >
                {ch === 'ALL' ? 'Todos los Canales' : ch}
              </Button>
            ))}
          </div>
        </FilterBar>

        {/* Tabla de DAMs */}
        <Card className="p-0 overflow-hidden border">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted text-[11px] font-semibold text-muted-foreground border-b uppercase tracking-wider">
                <tr>
                  <th className="p-3">N° DAM Oficial</th>
                  <th className="p-3">Expediente / Proveedor</th>
                  <th className="p-3">Modalidad</th>
                  <th className="p-3">Fecha Numeración</th>
                  <th className="p-3">Canal / Estado</th>
                  <th className="p-3 text-right">CIF (USD)</th>
                  <th className="p-3 text-right">Deuda CDA (PEN)</th>
                  <th className="p-3 text-center">Acciones de Despacho</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredDams.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-xs text-muted-foreground">
                      No se encontraron declaraciones aduaneras registradas.
                    </td>
                  </tr>
                ) : (
                  filteredDams.map((dam) => {
                    const pendingDebtPen = getPendingDebt(dam);
                    const totalTaxes = Number(dam.total_customs_taxes_pen || 0);
                    const isReleased = ['CON_LEVANTE', 'COSTEADO', 'CERRADO'].includes(
                      String(dam.shipment_status || '')
                    );
                    const hasChannel = Boolean(dam.channel && dam.channel !== 'PENDIENTE');
                    const modeLabel =
                      dam.dispatch_mode === '10'
                        ? 'Anticipado (10)'
                        : dam.dispatch_mode === '00'
                          ? 'Diferido (00)'
                          : 'Urgente (01)';
                    const firstSeriesDesc = dam.series?.[0]?.commercial_description;

                    return (
                      <tr key={dam.id} className="hover:bg-muted/40 transition-colors">
                        <td className="p-3">
                          <span className="font-mono font-bold text-primary block">
                            {dam.dua_number}
                          </span>
                          <span className="text-[10px] text-muted-foreground">
                            Aduana {dam.customs_code || '118'} · Régimen {dam.regime_code || '10'}
                          </span>
                        </td>
                        <td className="p-3 max-w-[230px]">
                          <span className="font-mono font-semibold block">
                            {dam.shipment_number || dam.shipment_id || '—'}
                          </span>
                          <span className="text-[11px] text-foreground truncate block">
                            {dam.supplier_name || '—'}
                          </span>
                          <span className="text-[10px] text-muted-foreground flex items-center gap-1 truncate">
                            <Ship className="h-3 w-3 shrink-0" />
                            {dam.transport_doc_number || '—'}
                            {firstSeriesDesc ? ` · ${firstSeriesDesc}` : ''}
                          </span>
                        </td>
                        <td className="p-3">
                          <Badge variant="outline" className="text-[10px]">
                            {modeLabel}
                          </Badge>
                        </td>
                        <td className="p-3 text-muted-foreground font-medium">
                          {formatNumerationDate(dam.numeration_date)}
                        </td>
                        <td className="p-3 space-y-1">
                          <div>{getChannelBadge(dam.channel)}</div>
                          {dam.shipment_status && (
                            <Badge variant="secondary" className="text-[10px] font-mono">
                              {dam.shipment_status}
                            </Badge>
                          )}
                        </td>
                        <td className="p-3 text-right font-mono font-bold">
                          {formatCurrency(dam.cif_total_usd, 'USD')}
                        </td>
                        <td className="p-3 text-right font-mono font-bold text-foreground">
                          <span
                            className={
                              pendingDebtPen > 0
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }
                          >
                            {formatCurrency(pendingDebtPen, 'PEN')}
                          </span>
                          {pendingDebtPen > 0 ? (
                            <span className="block text-[10px] text-amber-600 dark:text-amber-400 font-normal">
                              CDA{' '}
                              {dam.settlements?.[0]?.cda_number ||
                                `CDA-${dam.correlative_number || 'SUNAT'}`}
                            </span>
                          ) : totalTaxes > 0 ? (
                            <span className="block text-[10px] text-emerald-600 dark:text-emerald-400 font-normal">
                              Pagado ({formatCurrency(totalTaxes, 'PEN')})
                            </span>
                          ) : (
                            <span className="block text-[10px] text-muted-foreground font-normal">
                              Sin liquidación pendiente
                            </span>
                          )}
                        </td>
                        <td className="p-3">
                          <div className="flex items-center justify-center gap-1.5 flex-wrap">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setSelectedDam(dam)}
                              className="h-7 text-[11px] gap-1 px-2 text-primary"
                            >
                              <Eye className="h-3 w-3" />
                              Formatos A/B/C
                            </Button>

                            {!hasChannel && (
                              <Button
                                size="sm"
                                onClick={() => {
                                  setActionError(null);
                                  setSelectedChannel('VERDE');
                                  setChannelNotes('');
                                  setChannelModalDam(dam);
                                }}
                                className="h-7 text-[11px] gap-1 px-2.5 bg-sky-600 hover:bg-sky-700 text-white"
                              >
                                <Radio className="h-3 w-3" />
                                Asignar Canal
                              </Button>
                            )}

                            {pendingDebtPen > 0 ? (
                              <Button
                                size="sm"
                                onClick={() =>
                                  navigate(`/customs/settlements?declarationId=${dam.id}`)
                                }
                                className="h-7 text-[11px] gap-1 px-2.5 bg-amber-600 hover:bg-amber-700 text-white"
                              >
                                <CreditCard className="h-3 w-3" />
                                Pagar Tributos CDA
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  navigate(`/customs/settlements?declarationId=${dam.id}`)
                                }
                                className="h-7 text-[11px] gap-1 px-2 text-muted-foreground hover:text-foreground"
                              >
                                <CreditCard className="h-3 w-3" />
                                Ver CDA
                              </Button>
                            )}

                            {hasChannel && pendingDebtPen === 0 && !isReleased && dam.shipment_id && (
                              <Button
                                size="sm"
                                onClick={() => {
                                  setActionError(null);
                                  setReleaseNotes('');
                                  setReleaseModalDam(dam);
                                }}
                                className="h-7 text-[11px] gap-1 px-2.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                              >
                                <ShieldCheck className="h-3 w-3" />
                                Autorizar Levante
                              </Button>
                            )}

                            {isReleased && (
                              <Button
                                size="sm"
                                onClick={() =>
                                  navigate(
                                    dam.shipment_id
                                      ? `/customs/shipments/${dam.shipment_id}/landed-cost`
                                      : '/customs/landed-cost'
                                  )
                                }
                                className="h-7 text-[11px] gap-1 px-2.5 font-semibold"
                              >
                                Paso 5: Recojo
                                <ArrowRight className="h-3 w-3" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Modal de Asignación / Simulación de Canal SUNAT */}
      <Dialog
        open={Boolean(channelModalDam)}
        onOpenChange={(open) => {
          if (!open) {
            setChannelModalDam(null);
            setActionError(null);
          }
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <Radio className="h-4 w-4 text-sky-500" />
              Asignar Canal de Control SUNAT
            </DialogTitle>
            <DialogDescription className="text-xs">
              DAM <strong className="font-mono">{channelModalDam?.dua_number}</strong> · Se
              sincronizará la Etapa 8 (Canal) en el Apartado 2.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 text-xs">
            {actionError && (
              <div className="p-2.5 rounded-md border border-destructive/40 bg-destructive/10 text-destructive">
                {actionError}
              </div>
            )}
            <div>
              <label className="font-semibold block mb-1.5">Canal de Control</label>
              <select
                value={selectedChannel}
                onChange={(e) =>
                  setSelectedChannel(e.target.value as 'AUTO' | 'VERDE' | 'NARANJA' | 'ROJO')
                }
                className="w-full h-9 px-2.5 rounded-md border border-input bg-background text-xs"
              >
                <option value="VERDE">VERDE — Levante Inmediato (al cancelar CDA)</option>
                <option value="NARANJA">NARANJA — Revisión Documentaria Aduanas</option>
                <option value="ROJO">ROJO — Reconocimiento Físico de Mercancía</option>
                <option value="AUTO">AUTO — Simular Sorteo Aleatorio SUNAT</option>
              </select>
            </div>
            <div>
              <label className="font-semibold block mb-1.5">
                Observación / Diligencia (Opcional)
              </label>
              <Input
                value={channelNotes}
                onChange={(e) => setChannelNotes(e.target.value.slice(0, 250))}
                placeholder="Ej. Notificación electrónica Teledespacho..."
                maxLength={250}
                className="h-8 text-xs"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setChannelModalDam(null)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={assignChannelMutation.isPending}
              onClick={() => {
                if (!channelModalDam) return;
                assignChannelMutation.mutate({
                  declarationId: channelModalDam.id,
                  channel: selectedChannel,
                  notes: channelNotes,
                });
              }}
            >
              {assignChannelMutation.isPending ? 'Asignando...' : 'Confirmar Canal SUNAT'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Autorización de Levante */}
      <Dialog
        open={Boolean(releaseModalDam)}
        onOpenChange={(open) => {
          if (!open) {
            setReleaseModalDam(null);
            setActionError(null);
          }
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              Autorizar Levante SUNAT
            </DialogTitle>
            <DialogDescription className="text-xs">
              DAM <strong className="font-mono">{releaseModalDam?.dua_number}</strong> (Canal{' '}
              <strong>{releaseModalDam?.channel}</strong>) · Pasará el expediente a{' '}
              <strong>CON_LEVANTE</strong>, sincronizará Etapa 10 (Levante) y habilitará el Paso 5.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 text-xs">
            {actionError && (
              <div className="p-2.5 rounded-md border border-destructive/40 bg-destructive/10 text-destructive">
                {actionError}
              </div>
            )}
            <div>
              <label className="font-semibold block mb-1.5">
                N° Diligencia / Acta de Revisión (Opcional)
              </label>
              <Input
                value={releaseNotes}
                onChange={(e) => setReleaseNotes(e.target.value.slice(0, 250))}
                placeholder="Ej. GED aprobada / Conforme aforo físico..."
                maxLength={250}
                className="h-8 text-xs"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setReleaseModalDam(null)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={grantReleaseMutation.isPending}
              onClick={() => {
                if (!releaseModalDam) return;
                grantReleaseMutation.mutate({
                  declarationId: releaseModalDam.id,
                  notes: releaseNotes,
                });
              }}
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {grantReleaseMutation.isPending ? 'Autorizando...' : 'Confirmar Levante Autorizado'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DamFormatsViewerModal
        declaration={selectedDam}
        isOpen={Boolean(selectedDam)}
        onClose={() => setSelectedDam(null)}
      />
    </Page>
  );
}
