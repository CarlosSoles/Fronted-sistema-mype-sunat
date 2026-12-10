import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Page, Button } from '@/components/ui';
import {
  CustomsSubNav,
  ShipmentHeaderCard,
  VuceDocumentList,
  AddDocumentModal,
  CustomsTimelineWidget,
  AddEventModal,
  EditShipmentLogisticsModal,
} from '../components';
import { useShipmentDetail } from '../hooks/useShipmentDetail';
import { useRolePermissions } from '@/hooks/useRolePermissions';
import {
  ArrowLeft,
  FileText,
  Calculator,
  RefreshCw,
  ArrowRight,
  Clock,
  CheckCircle2,
  Ship,
  Upload,
} from 'lucide-react';

export default function ShipmentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { isReadOnly } = useRolePermissions();

  const [isDocModalOpen, setIsDocModalOpen] = useState(false);
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [isLogisticsModalOpen, setIsLogisticsModalOpen] = useState(false);

  const {
    shipment,
    isLoading,
    refetch,
    updateShipment,
    addDocument,
    addEvent,
  } = useShipmentDetail(id || 'demo');

  if (isLoading || !shipment) {
    return (
      <Page>
        <CustomsSubNav />
        <div className="h-64 flex flex-col items-center justify-center gap-2 text-xs text-muted-foreground">
          <RefreshCw className="h-5 w-5 animate-spin text-primary" />
          <span>Cargando expediente aduanero 360°...</span>
        </div>
      </Page>
    );
  }

  return (
    <Page>
      <CustomsSubNav />

      <div className="flex items-center justify-between mb-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/customs/shipments')}
          className="text-xs gap-1.5 pl-0 hover:pl-1 transition-all"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Volver a Expedientes
        </Button>

        <div className="flex items-center gap-2 flex-wrap">
          {!isReadOnly && (
            <>
              {shipment.status === 'CON_LEVANTE' ||
              shipment.status === 'COSTEADO' ||
              shipment.status === 'CERRADO' ? (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => navigate(`/customs/declarations`)}
                    className="text-xs gap-1.5 h-8"
                  >
                    <FileText className="h-3.5 w-3.5 text-primary" />
                    Ver DAM Numerada (Paso 4)
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => navigate(`/customs/landed-cost`)}
                    className="text-xs gap-1.5 h-8 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-xs"
                  >
                    <Calculator className="h-3.5 w-3.5" />
                    Continuar a Recojo y Kardex (Paso 5)
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </>
              ) : shipment.status === 'ARRIBADO' || shipment.status === 'EN_DESPACHO' ? (
                shipment.customs_broker_id ||
                shipment.customs_broker?.id ||
                shipment.broker_name ? (
                  <Button
                    size="sm"
                    onClick={() => navigate(`/customs/declarations/new?shipmentId=${shipment.id}`)}
                    className="text-xs gap-1.5 h-8 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold shadow-xs"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Numerar DAM y Pasar a Despacho (Paso 4)
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setIsLogisticsModalOpen(true)}
                    className="text-xs gap-1.5 h-8 border-amber-500/50 text-amber-400 hover:bg-amber-500/10 font-semibold"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Asignar Agente para Numerar DAM (Paso 4)
                  </Button>
                )
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border/60 bg-muted/40 text-[11px] text-muted-foreground">
                  <Clock className="h-3.5 w-3.5 text-primary" />
                  Registra el Arribo en la Bitácora para habilitar DAM (Paso 4)
                </span>
              )}
            </>
          )}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => refetch()}
            className="h-8 text-xs"
            title="Actualizar datos"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div className="space-y-4">
        {/* Cabecera Técnica del Expediente */}
        <ShipmentHeaderCard
          shipment={shipment}
          hasLogisticsCompleted={Boolean(
            (shipment.documents?.some((d) => d.document_type === 'TRA') ||
              shipment.transport_doc_number) &&
              shipment.eta_date
          )}
          onEditLogistics={
            !isReadOnly ? () => setIsLogisticsModalOpen(true) : undefined
          }
        />

        {/* Guía Visual del Flujo del Apartado 3 */}
        {(() => {
          const hasBl = Boolean(
            shipment.documents?.some((d) => d.document_type === 'TRA') ||
              shipment.transport_doc_number
          );
          const hasEta = Boolean(shipment.eta_date);
          const hasBroker = Boolean(
            shipment.customs_broker_id || shipment.customs_broker?.id || shipment.broker_name
          );
          const step1Done = hasBl && hasEta && hasBroker;
          const hasFac = Boolean(shipment.documents?.some((d) => d.document_type === 'FAC'));
          const step3Arrived = !['BORRADOR', 'EN_TRANSITO', 'CANCELADO'].includes(
            shipment.status
          );
          const canEditThisShipment =
            !isReadOnly && !['COSTEADO', 'CERRADO', 'CANCELADO'].includes(shipment.status);

          return (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Paso 1 */}
              <div
                className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                  step1Done
                    ? 'border-emerald-500/30 bg-emerald-500/5'
                    : 'border-primary/40 bg-primary/5'
                }`}
              >
                <div className="flex items-start gap-2 min-w-0">
                  <span
                    className={`h-5 w-5 rounded-full flex items-center justify-center shrink-0 text-[11px] font-bold ${
                      step1Done
                        ? 'bg-emerald-500/20 text-emerald-500'
                        : 'bg-primary text-primary-foreground'
                    }`}
                  >
                    {step1Done ? <CheckCircle2 className="h-3.5 w-3.5" /> : '1'}
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground">1. Datos de Travesía y Agente</p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {step1Done
                        ? 'B/L, ETA y Agente registrados'
                        : hasBl && hasEta
                          ? 'Falta asignar Agente Aduanero'
                          : 'Registra B/L, ETD/ETA y Agente'}
                    </p>
                  </div>
                </div>
                {canEditThisShipment && !step1Done && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setIsLogisticsModalOpen(true)}
                    className="h-7 text-[11px] shrink-0"
                  >
                    {hasBl && hasEta ? 'Asignar Agente' : 'Completar'}
                  </Button>
                )}
              </div>

              {/* Paso 2 */}
              <div
                className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                  hasFac
                    ? 'border-emerald-500/30 bg-emerald-500/5'
                    : 'border-border bg-card'
                }`}
              >
                <div className="flex items-start gap-2 min-w-0">
                  <span
                    className={`h-5 w-5 rounded-full flex items-center justify-center shrink-0 text-[11px] font-bold ${
                      hasFac
                        ? 'bg-emerald-500/20 text-emerald-500'
                        : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {hasFac ? <CheckCircle2 className="h-3.5 w-3.5" /> : '2'}
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground">2. Documentos VUCE / FAC</p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {hasFac ? 'Factura Comercial adjunta' : 'Sube Factura Comercial y B/L'}
                    </p>
                  </div>
                </div>
                {canEditThisShipment && !hasFac && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setIsDocModalOpen(true)}
                    className="h-7 text-[11px] gap-1 shrink-0"
                  >
                    <Upload className="h-3 w-3" />
                    Adjuntar
                  </Button>
                )}
              </div>

              {/* Paso 3 */}
              <div
                className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                  step3Arrived
                    ? 'border-emerald-500/30 bg-emerald-500/5'
                    : 'border-amber-500/40 bg-amber-500/5'
                }`}
              >
                <div className="flex items-start gap-2 min-w-0">
                  <span
                    className={`h-5 w-5 rounded-full flex items-center justify-center shrink-0 text-[11px] font-bold ${
                      step3Arrived
                        ? 'bg-emerald-500/20 text-emerald-500'
                        : 'bg-amber-500 text-black'
                    }`}
                  >
                    {step3Arrived ? <CheckCircle2 className="h-3.5 w-3.5" /> : '3'}
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground">3. Confirmar Arribo</p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {step3Arrived
                        ? 'Arribado — DAM Paso 4 listo'
                        : 'Registra llegada para pasar a DAM'}
                    </p>
                  </div>
                </div>
                {canEditThisShipment && !step3Arrived && (
                  <Button
                    size="sm"
                    onClick={() => setIsEventModalOpen(true)}
                    className="h-7 text-[11px] gap-1 shrink-0"
                  >
                    <Ship className="h-3 w-3" />
                    Confirmar Arribo
                  </Button>
                )}
              </div>
            </div>
          );
        })()}

        {/* Contenedor bivariado: Documentos VUCE/Despacho vs. Bitácora de Trazabilidad */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Columna Izquierda (6/12): Documentos Probatorios y VUCE */}
          <div className="lg:col-span-6">
            <VuceDocumentList
              documents={shipment.documents || []}
              onOpenAddModal={() => setIsDocModalOpen(true)}
            />
          </div>

          {/* Columna Derecha (6/12): Cronología y Trazabilidad de Hitos */}
          <div className="lg:col-span-6">
            <CustomsTimelineWidget
              events={shipment.events || []}
              onOpenAddEvent={() => setIsEventModalOpen(true)}
              canAddEvent={
                !isReadOnly && ['ARRIBADO', 'EN_DESPACHO'].includes(shipment.status)
              }
            />
          </div>
        </div>
      </div>

      {/* Modales Atómicos */}
      <EditShipmentLogisticsModal
        isOpen={isLogisticsModalOpen}
        onClose={() => setIsLogisticsModalOpen(false)}
        shipment={shipment}
        onSubmit={updateShipment}
      />

      <AddDocumentModal
        isOpen={isDocModalOpen}
        onClose={() => setIsDocModalOpen(false)}
        existingDocuments={shipment.documents || []}
        defaultSupplierName={shipment.supplier?.business_name || shipment.supplier_name || ''}
        defaultCarrierName={
          shipment.documents?.find((d) => d.document_type === 'TRA')?.issuer_name || ''
        }
        onSubmit={async (doc) => {
          await addDocument(doc);
          setIsDocModalOpen(false);
        }}
      />

      <AddEventModal
        isOpen={isEventModalOpen}
        onClose={() => setIsEventModalOpen(false)}
        currentStatus={shipment.status}
        existingEvents={shipment.events || []}
        etdDate={shipment.etd_date}
        hasTransportDoc={Boolean(
          shipment.documents?.some((d) => d.document_type === 'TRA') ||
            shipment.transport_doc_number
        )}
        onSubmit={async (event) => {
          await addEvent(event);
          setIsEventModalOpen(false);
        }}
      />
    </Page>
  );
}
