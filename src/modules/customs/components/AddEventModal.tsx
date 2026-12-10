import React, { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Info } from 'lucide-react';
import {
  type AddEventPayload,
  type CustomsEventRecord,
  type CustomsEventType,
  type ShipmentStatus,
} from '../types';

interface AddEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: AddEventPayload) => Promise<unknown>;
  currentStatus?: ShipmentStatus;
  existingEvents?: CustomsEventRecord[];
  etdDate?: string | null;
  hasTransportDoc?: boolean;
}

const MANIFEST_REGEX = /^[A-Z0-9]+([-/][A-Z0-9]+)*$/;

const getLocalDateTimeInput = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d}T${hh}:${mm}`;
};

const TRANSIT_EVENT_INFO: Partial<Record<CustomsEventType, string>> = {
  EMBARQUE:
    'Confirma que la carga zarpó / despegó desde el país de origen. El expediente pasa a estado En Tránsito.',
  LLEGADA_MEDIO_TRANSPORTE:
    'Confirma la llegada de la nave o aeronave al puerto/aeropuerto del Perú. Pasa el expediente a ARRIBADO y desbloquea Numerar DAM (Paso 4).',
  TERMINO_DESCARGA:
    'Registra el fin de la descarga en el puerto o depósito temporal para continuar con el despacho aduanero.',
};

export const AddEventModal: React.FC<AddEventModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  currentStatus,
  existingEvents = [],
  etdDate,
  hasTransportDoc = true,
}) => {
  const [eventType, setEventType] = useState<CustomsEventType>('LLEGADA_MEDIO_TRANSPORTE');
  const [timestamp, setTimestamp] = useState(getLocalDateTimeInput);
  const [eventValue, setEventValue] = useState('');
  const [refCode, setRefCode] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const alreadyEmbarked = existingEvents.some((e) =>
    ['EMBARQUE', 'ZARPE'].includes(String(e.event_type).toUpperCase())
  );
  const alreadyArrived =
    ['ARRIBADO', 'EN_DESPACHO', 'CON_LEVANTE'].includes(String(currentStatus)) ||
    existingEvents.some((e) =>
      ['LLEGADA_MEDIO_TRANSPORTE', 'ARRIBO'].includes(String(e.event_type).toUpperCase())
    );
  const alreadyDischarged = existingEvents.some(
    (e) => String(e.event_type).toUpperCase() === 'TERMINO_DESCARGA'
  );
  const arrivalEvent = existingEvents.find((e) =>
    ['LLEGADA_MEDIO_TRANSPORTE', 'ARRIBO'].includes(String(e.event_type).toUpperCase())
  );

  useEffect(() => {
    if (!isOpen) return;
    setErrorMessage('');
    setTimestamp(getLocalDateTimeInput());
    if (currentStatus === 'BORRADOR' && !alreadyEmbarked) {
      setEventType('EMBARQUE');
    } else if (!alreadyArrived) {
      setEventType('LLEGADA_MEDIO_TRANSPORTE');
    } else {
      setEventType('TERMINO_DESCARGA');
    }
  }, [isOpen, currentStatus, alreadyEmbarked, alreadyArrived]);

  const requiresArrivalDetails =
    eventType === 'LLEGADA_MEDIO_TRANSPORTE' || eventType === 'TERMINO_DESCARGA';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!timestamp) {
      setErrorMessage('La fecha y hora del hito son obligatorias.');
      return;
    }

    const eventDate = new Date(timestamp);
    if (Number.isNaN(eventDate.getTime())) {
      setErrorMessage('La fecha y hora ingresadas no son válidas.');
      return;
    }
    if (eventDate.getTime() > Date.now() + 60 * 1000) {
      setErrorMessage('La fecha y hora del hito no pueden ser futuras.');
      return;
    }

    if (eventType === 'EMBARQUE' && (alreadyEmbarked || alreadyArrived)) {
      setErrorMessage('El Zarpe / Embarque ya fue superado o registrado en este expediente.');
      return;
    }
    if (eventType === 'LLEGADA_MEDIO_TRANSPORTE') {
      if (alreadyArrived) {
        setErrorMessage('La Llegada (Arribo) ya se encuentra registrada.');
        return;
      }
      if (!hasTransportDoc) {
        setErrorMessage(
          'Primero registra el N° de B/L o Guía Aérea en Datos de Travesía (Paso 1) antes de confirmar el Arribo.'
        );
        return;
      }
    }
    if (eventType === 'TERMINO_DESCARGA') {
      if (!alreadyArrived) {
        setErrorMessage(
          'Primero debes confirmar la Llegada del Medio de Transporte (Arribo) antes de registrar el Término de la Descarga.'
        );
        return;
      }
      if (alreadyDischarged) {
        setErrorMessage('El Término de la Descarga ya se encuentra registrado en la bitácora.');
        return;
      }
      if (arrivalEvent?.event_timestamp) {
        const arrivalMs = new Date(arrivalEvent.event_timestamp).getTime();
        if (eventDate.getTime() < arrivalMs) {
          setErrorMessage(
            'La fecha y hora de Término de la Descarga no puede ser anterior a la Llegada (Arribo).'
          );
          return;
        }
      }
    }

    if (requiresArrivalDetails && etdDate) {
      const etdDay = String(etdDate).slice(0, 10);
      if (timestamp.slice(0, 10) < etdDay) {
        setErrorMessage(
          `La fecha del hito no puede ser anterior a la fecha de salida (ETD: ${etdDay}).`
        );
        return;
      }
    }

    const trimmedValue = eventValue.trim();
    const cleanedRef = refCode.trim().toUpperCase();

    if (requiresArrivalDetails) {
      if (trimmedValue.length < 10 || trimmedValue.length > 150) {
        setErrorMessage(
          'El Detalle / Observación es obligatorio y debe tener entre 10 y 150 caracteres descriptivos.'
        );
        return;
      }
      if (!/[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(trimmedValue)) {
        setErrorMessage('El Detalle / Observación debe incluir texto descriptivo válido.');
        return;
      }
      if (
        cleanedRef.length < 5 ||
        cleanedRef.length > 30 ||
        !MANIFEST_REGEX.test(cleanedRef)
      ) {
        setErrorMessage(
          'El N° de Manifiesto / Referencia es obligatorio (5–30 caracteres alfanuméricos sin espacios, ej. MAN-2026-4581).'
        );
        return;
      }
    } else if (cleanedRef && (cleanedRef.length < 5 || cleanedRef.length > 30 || !MANIFEST_REGEX.test(cleanedRef))) {
      setErrorMessage(
        'El código de referencia debe tener entre 5 y 30 caracteres alfanuméricos sin espacios.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        event_type: eventType,
        event_timestamp: eventDate.toISOString(),
        event_value: trimmedValue || undefined,
        reference_code: cleanedRef || undefined,
      });
      setEventValue('');
      setRefCode('');
      onClose();
    } catch (err: any) {
      const apiMsg = err?.response?.data?.message;
      const normalized = Array.isArray(apiMsg) ? apiMsg.join('. ') : apiMsg;
      setErrorMessage(
        normalized ||
          (err instanceof Error ? err.message : 'No se pudo registrar el hito logístico.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base font-bold">
            Registrar Hito de Travesía o Arribo
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Registra el avance real de la carga internacional para habilitar el despacho aduanero (Paso 4).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3 py-2 text-xs" noValidate>
          {errorMessage && (
            <div className="p-2.5 rounded-md border border-red-500/40 bg-red-500/10 text-red-400 text-xs">
              {errorMessage}
            </div>
          )}

          <div>
            <label className="font-medium text-foreground block mb-1">Hito de Tránsito / Arribo</label>
            <select
              value={eventType}
              onChange={(e) => setEventType(e.target.value as CustomsEventType)}
              aria-label="Hito de Tránsito / Arribo"
              className="w-full h-8 px-2 text-xs rounded-md border border-input bg-background"
            >
              <option value="EMBARQUE" disabled={alreadyEmbarked || alreadyArrived}>
                1. Zarpe / Embarque en Origen {alreadyEmbarked || alreadyArrived ? '(Ya superado)' : '(→ En Tránsito)'}
              </option>
              <option value="LLEGADA_MEDIO_TRANSPORTE" disabled={alreadyArrived}>
                2. Llegada del Medio de Transporte — Arribo {alreadyArrived ? '(Ya registrado)' : '(→ Habilita Paso 4 DAM)'}
              </option>
              <option value="TERMINO_DESCARGA" disabled={!alreadyArrived || alreadyDischarged}>
                3. Término de la Descarga en Puerto / Terminal {!alreadyArrived ? '(Requiere Arribo previo)' : alreadyDischarged ? '(Ya registrado)' : ''}
              </option>
            </select>
          </div>

          {TRANSIT_EVENT_INFO[eventType] && (
            <div className="p-2.5 rounded-md border border-primary/25 bg-primary/5 text-[11px] text-muted-foreground flex items-start gap-2">
              <Info className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
              <span>{TRANSIT_EVENT_INFO[eventType]}</span>
            </div>
          )}

          <div>
            <label className="font-medium text-foreground block mb-1">Fecha y Hora del Hito *</label>
            <Input
              type="datetime-local"
              value={timestamp}
              max={getLocalDateTimeInput()}
              onChange={(e) => setTimestamp(e.target.value)}
              aria-label="Fecha y Hora del Hito"
              className="h-8 text-xs font-mono"
            />
          </div>

          <div>
            <label className="font-medium text-foreground block mb-1">
              Detalle / Observación {requiresArrivalDetails ? '*' : ''}
            </label>
            <Input
              value={eventValue}
              onChange={(e) => setEventValue(e.target.value)}
              placeholder="Ej. Nave arribada al Muelle Callao sin incidencias"
              maxLength={150}
              aria-label="Detalle / Observación"
              className="h-8 text-xs"
            />
            <p className="text-[10px] text-muted-foreground mt-0.5">
              {requiresArrivalDetails
                ? 'Obligatorio: 10–150 caracteres descriptivos.'
                : 'Opcional (5–150 caracteres).'}
            </p>
          </div>

          <div>
            <label className="font-medium text-foreground block mb-1">
              N° de Manifiesto / Referencia {requiresArrivalDetails ? '*' : ''}
            </label>
            <Input
              value={refCode}
              onChange={(e) => {
                const cleaned = e.target.value.toUpperCase().replace(/[^A-Z0-9-/]/g, '');
                setRefCode(cleaned);
              }}
              placeholder="Ej. MAN-2026-4581 o 118-2026-004120"
              maxLength={30}
              aria-label="N° de Manifiesto / Referencia"
              className="h-8 text-xs font-mono uppercase"
            />
            <p className="text-[10px] text-muted-foreground mt-0.5">
              5–30 caracteres alfanuméricos sin espacios (letras, números, - o /).
            </p>
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" size="sm" disabled={isSubmitting}>
              {isSubmitting ? 'Guardando...' : 'Registrar Hito'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
