import { useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Page, PageHeader, Button, Alert, AlertTitle, AlertDescription, Badge } from '@/components/ui';
import {
  CustomsSubNav,
  DuaWizardStepper,
  DuaStep1Header,
  DuaStep2SeriesTable,
  DuaStep3Valuation,
  DuaStep4Confirmation,
} from '../components';
import { useDuaWizard } from '../hooks/useDuaWizard';
import { customsShipmentsApi } from '../services/customsShipmentsApi';
import type { RegisterDuaWizardPayload } from '../types/customsDeclaration.types';
import {
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  CheckCircle2,
  CreditCard,
  AlertCircle,
  Ship,
} from 'lucide-react';

const getLocalTodayInput = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export default function DuaRegistrationWizardPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const shipmentId = searchParams.get('shipmentId') || '';
  const orderId = searchParams.get('orderId');
  const [stepError, setStepError] = useState('');

  const {
    currentStep,
    setCurrentStep,
    nextStep,
    prevStep,
    formData,
    updateFormData,
    clearDraft,
    calculatedInsurance,
    submitDuaWizard,
    isSubmitting,
    submitError,
    isSuccess,
    declarationResult,
  } = useDuaWizard(shipmentId, orderId);

  const shipmentsQuery = useQuery({
    queryKey: ['customs-shipments', 'eligible-for-dam'],
    queryFn: () => customsShipmentsApi.getShipments(),
    enabled: !shipmentId,
    staleTime: 1000 * 60 * 2,
  });

  const eligibleShipments = (shipmentsQuery.data || []).filter(
    (s) =>
      (s.status === 'ARRIBADO' || s.status === 'EN_DESPACHO') &&
      (s.declarations_count ?? 0) === 0 &&
      Boolean(s.customs_broker_id || s.broker_name)
  );

  const validateCurrentStep = (step: number): string | null => {
    if (step === 1) {
      if (!formData.shipment_id) {
        return 'Debes seleccionar un expediente arribado con agente aduanero antes de continuar.';
      }
      if (!formData.customs_code || formData.customs_code.trim().length !== 3) {
        return 'Selecciona una Aduana Operativa válida de 3 dígitos (ej. 118).';
      }
      const mode = String(formData.transport_mode || '').toUpperCase();
      if (mode === 'MARITIMO' && formData.customs_code === '235') {
        return 'La Aduana 235 (Aérea del Callao) no corresponde a un embarque marítimo.';
      }
      if (mode === 'AEREO' && formData.customs_code === '118') {
        return 'La Aduana 118 (Marítima del Callao) no corresponde a un embarque aéreo.';
      }
      const declYear = Number(formData.declaration_year || 0);
      const maxYear = new Date().getFullYear() + 1;
      if (!Number.isInteger(declYear) || declYear < 2020 || declYear > maxYear) {
        return `El Año de Declaración debe estar entre 2020 y ${maxYear}.`;
      }
      const correlative = String(formData.correlative_number || '').trim();
      if (!/^\d{6}$/.test(correlative) || correlative === '000000') {
        return 'El N° Correlativo DAM debe tener 6 dígitos numéricos y ser distinto de 000000 (ej. 004200).';
      }
      if (formData.shipment_status === 'ARRIBADO' && formData.dispatch_mode === '10') {
        return 'La carga ya se encuentra ARRIBADA en terminal: selecciona Despacho Diferido (00) o Urgente (01).';
      }
      if (!formData.numeration_date) {
        return 'La fecha de numeración es obligatoria.';
      }
      if (formData.numeration_date > getLocalTodayInput()) {
        return 'La fecha de numeración no puede ser futura.';
      }
      if (formData.etd_date && formData.numeration_date < formData.etd_date) {
        return `La fecha de numeración (${formData.numeration_date}) no puede ser anterior a la fecha de salida ETD (${formData.etd_date}).`;
      }
      const dateYear = Number(String(formData.numeration_date).slice(0, 4));
      if (dateYear !== declYear) {
        return `El Año de Declaración (${declYear}) debe coincidir con el año de la Fecha de Numeración (${dateYear}).`;
      }
      const tcVal = Number(formData.exchange_rate || 0);
      if (!tcVal || tcVal < 1 || tcVal > 20) {
        return 'El Tipo de Cambio SBS debe ser mayor a 0 (rango válido 1.000 – 20.000 PEN/USD).';
      }
      const cleanBl = String(formData.transport_doc_number || '').trim();
      if (!/^[A-Za-z0-9-/]{6,40}$/.test(cleanBl)) {
        return 'El N° Documento de Transporte (B/L o AWB) debe tener entre 6 y 40 caracteres sin espacios.';
      }
      const cleanManifest = String(formData.manifest_number || '').trim();
      if (formData.shipment_status === 'ARRIBADO' && !cleanManifest) {
        return 'El N° de Manifiesto de Carga es obligatorio para mercancía arribada.';
      }
      if (cleanManifest && !/^[A-Za-z0-9-/]{6,30}$/.test(cleanManifest)) {
        return 'El N° de Manifiesto debe tener entre 6 y 30 caracteres alfanuméricos o guiones, sin espacios.';
      }
    }

    if (step === 2) {
      const items = formData.items || [];
      if (items.length === 0) {
        return 'La declaración DAM debe incluir al menos una serie arancelaria.';
      }
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const sNum = it.series_order || i + 1;
        if (!/^\d{10}$/.test(String(it.hs_code || '').trim())) {
          return `Serie N° ${sNum}: la Subpartida Nacional (SPN) debe tener exactamente 10 dígitos numéricos.`;
        }
        const desc = (it.commercial_description || '').trim();
        if (desc.length < 5 || desc.length > 250) {
          return `Serie N° ${sNum}: la descripción comercial debe tener entre 5 y 250 caracteres.`;
        }
        if (!it.physical_quantity || it.physical_quantity <= 0) {
          return `Serie N° ${sNum}: la cantidad física debe ser mayor a 0.`;
        }
        if (!it.fob_usd || it.fob_usd <= 0) {
          return `Serie N° ${sNum}: el valor FOB USD debe ser mayor a 0.`;
        }
        if (!it.net_weight_kg || it.net_weight_kg <= 0 || !it.gross_weight_kg || it.gross_weight_kg <= 0) {
          return `Serie N° ${sNum}: el peso neto y el peso bruto deben ser mayores a 0 kg.`;
        }
        if (it.gross_weight_kg < it.net_weight_kg) {
          return `Serie N° ${sNum}: el peso bruto debe ser mayor o igual al peso neto.`;
        }
        if (it.tpi_code && !/^\d{3,4}$/.test(it.tpi_code.trim())) {
          return `Serie N° ${sNum}: el código TPI (TLC) debe contener 3 o 4 dígitos numéricos (ej. 800).`;
        }
        if ((it.ad_valorem_rate ?? 0) < 0 || (it.ad_valorem_rate ?? 0) > 100) {
          return `Serie N° ${sNum}: la tasa Ad-Valorem debe estar entre 0% y 100%.`;
        }
      }
    }

    if (step === 3) {
      if ((formData.freight_total_usd ?? 0) < 0 || (formData.insurance_total_usd ?? 0) < 0) {
        return 'El flete y el seguro internacional no pueden ser negativos.';
      }
      if ((formData.fob_total_usd ?? 0) <= 0) {
        return 'El valor FOB total debe ser mayor a 0 USD.';
      }
    }

    return null;
  };

  const handleNextStep = () => {
    const err = validateCurrentStep(currentStep);
    if (err) {
      setStepError(err);
      return;
    }
    setStepError('');
    nextStep();
  };

  const handleStepClick = (targetStep: number) => {
    if (targetStep <= currentStep) {
      setStepError('');
      setCurrentStep(targetStep);
      return;
    }
    for (let s = currentStep; s < targetStep; s++) {
      const err = validateCurrentStep(s);
      if (err) {
        setStepError(err);
        return;
      }
    }
    setStepError('');
    setCurrentStep(targetStep);
  };

  const handleFinalSubmit = async () => {
    for (const s of [1, 2, 3]) {
      const err = validateCurrentStep(s);
      if (err) {
        setStepError(err);
        setCurrentStep(s);
        return;
      }
    }
    setStepError('');
    try {
      await submitDuaWizard(formData as unknown as RegisterDuaWizardPayload);
    } catch {
      // Manejado por submitError
    }
  };

  const apiErrorMessage = (() => {
    if (!submitError) return '';
    const err = submitError as any;
    const msg = err?.response?.data?.message;
    if (Array.isArray(msg)) return msg.join('. ');
    if (typeof msg === 'string') return msg;
    return submitError.message || 'No se pudo numerar la DAM ante SUNAT.';
  })();

  if (isSuccess && declarationResult) {
    return (
      <Page>
        <CustomsSubNav />
        <div className="max-w-2xl mx-auto py-8 text-center space-y-4">
          <div className="h-14 w-14 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto">
            <CheckCircle2 className="h-8 w-8" />
          </div>

          <h2 className="text-xl font-bold">¡Declaración Aduanera (DAM) Numerada con Éxito!</h2>
          <p className="text-xs text-muted-foreground font-mono">
            Número Oficial SUNAT:{' '}
            <span className="font-bold text-primary">{declarationResult.dua_number}</span>
          </p>

          <Alert className="text-left bg-emerald-500/5 border-emerald-500/30 text-xs">
            <AlertTitle className="font-bold text-emerald-700 dark:text-emerald-300">
              Canal de Control SUNAT: {declarationResult.channel || 'PENDIENTE'}
            </AlertTitle>
            <AlertDescription className="text-muted-foreground mt-1">
              Se numeró la DAM (Etapa 7 sincronizada) y se generaron las liquidaciones CDA (Cuota 0010 Derechos DAM y Cuota 0026 Percepción IGV). Ahora debes asignar el Canal SUNAT en Despacho y DAM (Etapa 8) y pagar las cuotas CDA (Etapa 9).
            </AlertDescription>
          </Alert>

          <div className="flex justify-center gap-3 pt-2 flex-wrap">
            <Button
              onClick={() => navigate('/customs/declarations')}
              className="gap-2 text-xs"
            >
              Ir a Despacho y DAM (Asignar Canal)
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              onClick={() => navigate(`/customs/settlements?declarationId=${declarationResult.id}`)}
              className="gap-2 text-xs"
            >
              <CreditCard className="h-4 w-4" />
              Pagar Tributos CDA
            </Button>
            {shipmentId && (
              <Button
                variant="ghost"
                onClick={() => navigate(`/customs/shipments/${shipmentId}`)}
                className="text-xs"
              >
                Ver Expediente 360°
              </Button>
            )}
          </div>
        </div>
      </Page>
    );
  }

  return (
    <Page>
      <CustomsSubNav />

      <PageHeader
        title="4. Despacho y Declaración Aduanera (DAM / DUA)"
        description="Declaración Aduanera de Mercancías (Formatos A, B y C), series arancelarias y numeración oficial ante SUNAT."
      >
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setStepError('');
              clearDraft();
            }}
            className="text-xs gap-1.5 h-8 text-muted-foreground"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reiniciar Borrador
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/customs/declarations')}
            className="text-xs gap-1.5 h-8"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Salir
          </Button>
        </div>
      </PageHeader>

      <div className="space-y-4 max-w-4xl mx-auto">
        {/* Selector cuando se ingresa sin ?shipmentId */}
        {!shipmentId && (
          <div className="p-3.5 rounded-xl border border-primary/30 bg-primary/5 text-xs space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="font-semibold text-primary flex items-center gap-1.5">
                <Ship className="h-4 w-4" />
                Seleccionar Expediente Arribado (con Agente Aduanero) *
              </label>
              <Button
                type="button"
                variant="link"
                size="sm"
                onClick={() => navigate('/customs/shipments')}
                className="h-auto p-0 text-[11px]"
              >
                Ir a Tránsito y Arribo →
              </Button>
            </div>
            {eligibleShipments.length === 0 ? (
              <p className="text-amber-500 text-xs">
                No hay expedientes arribados con agente aduanero pendientes de DAM. Confirma el arribo y asigna un agente en el Apartado 3.
              </p>
            ) : (
              <select
                value={shipmentId}
                onChange={(e) => {
                  if (e.target.value) {
                    navigate(`/customs/declarations/new?shipmentId=${e.target.value}`, {
                      replace: true,
                    });
                  }
                }}
                aria-label="Seleccionar Expediente Arribado"
                className="w-full h-8 px-2 text-xs rounded-md border border-input bg-background font-medium"
              >
                <option value="">— Seleccionar expediente listo para DAM —</option>
                {eligibleShipments.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.shipment_number} · {s.supplier_name || 'Proveedor'} · BL:{' '}
                    {s.transport_doc_number || '—'} · Agente: {s.broker_name || '—'}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        {/* Contexto real del Expediente vinculado */}
        {(formData.shipment_number || formData.supplier_name) && (
          <div className="p-3 rounded-xl border border-border/70 bg-muted/20 text-xs flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="outline" className="font-mono font-bold text-primary">
                {formData.shipment_number || formData.shipment_id}
              </Badge>
              <span className="font-medium text-foreground">
                {formData.supplier_name || 'Proveedor del exterior'}
              </span>
              {formData.order_number && (
                <span className="text-muted-foreground font-mono">
                  · Orden: {formData.order_number}
                </span>
              )}
            </div>
            {formData.broker_name && (
              <span className="text-[11px] text-emerald-500 font-medium">
                Agente: {formData.broker_name}
              </span>
            )}
          </div>
        )}

        <DuaWizardStepper currentStep={currentStep} onStepClick={handleStepClick} />

        {(stepError || apiErrorMessage) && (
          <div className="p-3 rounded-lg border border-red-500/40 bg-red-500/10 text-red-400 text-xs flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{stepError || apiErrorMessage}</span>
          </div>
        )}

        {/* Pasos Reactivos */}
        {currentStep === 1 && (
          <DuaStep1Header data={formData} onChange={updateFormData} />
        )}

        {currentStep === 2 && (
          <DuaStep2SeriesTable
            items={formData.items || []}
            hasLinkedOrderItems={Boolean(formData.has_order_items)}
            onChangeItems={(items) => {
              const fobTotal = items.reduce((acc, i) => acc + (i.fob_usd || 0), 0);
              updateFormData({ items, fob_total_usd: Number(fobTotal.toFixed(2)) });
            }}
          />
        )}

        {currentStep === 3 && (
          <DuaStep3Valuation
            data={formData}
            onChange={updateFormData}
            calculatedTppsInsurance={calculatedInsurance}
          />
        )}

        {currentStep === 4 && (
          <DuaStep4Confirmation
            data={formData}
            calculatedTppsInsurance={calculatedInsurance}
            isSubmitting={isSubmitting}
            onConfirm={handleFinalSubmit}
          />
        )}

        {/* Barra de Navegación del Wizard */}
        <div className="flex items-center justify-between pt-2 border-t border-border">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setStepError('');
              prevStep();
            }}
            disabled={currentStep === 1 || isSubmitting}
            className="text-xs gap-1.5"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Paso Anterior
          </Button>

          {currentStep < 4 && (
            <Button
              size="sm"
              onClick={handleNextStep}
              className="text-xs gap-1.5"
            >
              Siguiente Paso
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>
    </Page>
  );
}
