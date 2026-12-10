import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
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
import { Badge } from '@/components/ui/badge';
import { catalogsApi } from '../services/catalogsApi';
import { type CustomsShipmentDetail, type UpdateShipmentPayload } from '../types';
import { AlertTriangle, Lock, Pencil, Search, Ship, UserCheck } from 'lucide-react';

interface EditShipmentLogisticsModalProps {
  isOpen: boolean;
  onClose: () => void;
  shipment: CustomsShipmentDetail;
  onSubmit: (payload: UpdateShipmentPayload) => Promise<unknown>;
}

const BL_REGEX = /^[A-Z0-9]+(-[A-Z0-9]+)*$/;
const AWB_STRICT_REGEX = /^\d{3}-\d{8}$/;
const CARRIER_REGEX = /^[A-Za-z0-9ÁÉÍÓÚáéíóúÑñ\s.&/-]{3,100}$/;

const AIRLINE_ONLY_KEYWORDS = [
  'latam',
  'avianca',
  'american airlines',
  'air france',
  'lufthansa',
  'klm',
  'copa airlines',
  'iberia',
  'delta',
  'cargolux',
  'emirates skycargo',
  'qatar airways',
  'fedex express',
];

const MARITIME_ONLY_KEYWORDS = [
  'maersk',
  'hapag',
  'msc',
  'cosco',
  'cma cgm',
  'evergreen',
  'yang ming',
  'zim',
  'oocl',
  'ocean network',
  'hmm',
  'wan hai',
];

const isBrokerJurisdictionCompatible = (
  jurisdiction: string | undefined,
  destinationCustoms: string | undefined
): boolean => {
  if (!jurisdiction || !destinationCustoms) return true;
  const jur = jurisdiction.toUpperCase();
  if (jur.includes('NACIONAL') || jur.includes('TODAS')) return true;
  if (destinationCustoms === '118') {
    return jur.includes('CALLAO') || jur.includes('LIMA') || jur.includes('MARITIM');
  }
  if (destinationCustoms === '235') {
    return jur.includes('CALLAO') || jur.includes('LIMA') || jur.includes('AERE');
  }
  if (destinationCustoms === '019') return jur.includes('TUMBES');
  if (destinationCustoms === '172') return jur.includes('TACNA');
  return true;
};

const toDateInput = (value?: string | null): string => {
  if (!value) return '';
  return String(value).slice(0, 10);
};

export const EditShipmentLogisticsModal: React.FC<EditShipmentLogisticsModalProps> = ({
  isOpen,
  onClose,
  shipment,
  onSubmit,
}) => {
  const [blNumber, setBlNumber] = useState(shipment.transport_doc_number || '');
  const [issuerName, setIssuerName] = useState('');
  const [destinationCustoms, setDestinationCustoms] = useState(shipment.destination_customs || '118');
  const [customsBrokerId, setCustomsBrokerId] = useState(shipment.customs_broker_id || '');
  const [brokerSearch, setBrokerSearch] = useState('');
  const [etdDate, setEtdDate] = useState(toDateInput(shipment.etd_date));
  const [etaDate, setEtaDate] = useState(toDateInput(shipment.eta_date));
  const [unlockTransportEdit, setUnlockTransportEdit] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isAir = shipment.transport_mode === 'AEREO';
  const isMaritime = shipment.transport_mode === 'MARITIMO';
  const existingBlDoc = shipment.documents?.find((d) => d.document_type === 'TRA');
  const hasExistingTransport = Boolean(
    existingBlDoc?.document_number || shipment.transport_doc_number
  );
  const isArrivedOrLater = ['ARRIBADO', 'EN_DESPACHO'].includes(shipment.status);
  const transportFieldsLocked =
    hasExistingTransport && (isArrivedOrLater || !unlockTransportEdit);

  const officesQuery = useQuery({
    queryKey: ['customs', 'catalogs', 'offices'],
    queryFn: catalogsApi.getCustomsOffices,
    enabled: isOpen,
    staleTime: 1000 * 60 * 10,
  });

  const brokersQuery = useQuery({
    queryKey: ['customs', 'catalogs', 'brokers', brokerSearch.trim()],
    queryFn: () => catalogsApi.searchBrokers(brokerSearch.trim() || undefined),
    enabled: isOpen,
    staleTime: 1000 * 60 * 5,
  });

  const brokerOptions = React.useMemo(() => {
    const list = brokersQuery.data || [];
    if (
      shipment.customs_broker &&
      !list.some((b) => b.id === shipment.customs_broker?.id)
    ) {
      return [shipment.customs_broker, ...list];
    }
    return list;
  }, [brokersQuery.data, shipment.customs_broker]);

  useEffect(() => {
    if (isOpen) {
      const blDoc = shipment.documents?.find((d) => d.document_type === 'TRA');
      setBlNumber(blDoc?.document_number || shipment.transport_doc_number || '');
      setIssuerName(blDoc?.issuer_name || '');
      setDestinationCustoms(shipment.destination_customs || '118');
      setCustomsBrokerId(shipment.customs_broker_id || shipment.customs_broker?.id || '');
      setBrokerSearch('');
      setEtdDate(toDateInput(shipment.etd_date));
      setEtaDate(toDateInput(shipment.eta_date));
      setUnlockTransportEdit(false);
      setErrorMessage('');
    }
  }, [isOpen, shipment]);

  const normalizedBl = blNumber.trim().toUpperCase();
  const normalizedIssuer = issuerName.trim();
  const initialBrokerId = shipment.customs_broker_id || shipment.customs_broker?.id || '';
  const brokerChanged = customsBrokerId !== initialBrokerId;
  const selectedBroker = brokerOptions.find((b) => b.id === customsBrokerId);

  const durationDays =
    etdDate && etaDate
      ? Math.round(
          (new Date(etaDate).getTime() - new Date(etdDate).getTime()) / (1000 * 60 * 60 * 24)
        )
      : null;
  const transitWarning =
    durationDays !== null && durationDays >= 0
      ? isMaritime && durationDays === 0
        ? 'Aviso: En vía marítima internacional, la fecha de salida y arribo no suelen coincidir el mismo día.'
        : isAir && durationDays > 25
          ? `Aviso: La travesía aérea marca ${durationDays} días. Verifica que el mes/año de ETD y ETA sean correctos.`
          : ''
      : '';

  const validateForm = (): string | null => {
    if (
      !normalizedBl &&
      !normalizedIssuer &&
      !etdDate &&
      !etaDate &&
      !brokerChanged &&
      destinationCustoms === (shipment.destination_customs || '118')
    ) {
      return 'Debes completar o modificar al menos un dato de travesía o agente aduanero para guardar.';
    }

    if (!transportFieldsLocked) {
      if (normalizedBl) {
        if (/\s/.test(normalizedBl)) {
          return 'El documento de embarque no puede contener espacios (ej. COSU6349123450 o 074-12345678).';
        }
        if (normalizedBl.length < 6 || normalizedBl.length > 40 || !BL_REGEX.test(normalizedBl)) {
          return 'El documento de embarque debe tener entre 6 y 40 caracteres alfanuméricos válidos (solo letras, números y guiones).';
        }
        if (isMaritime && (!/[A-Z]/.test(normalizedBl) || AWB_STRICT_REGEX.test(normalizedBl))) {
          return 'En embarques marítimos, el N° de B/L debe incluir el código alfabético de la naviera (no formato aéreo AWB).';
        }
        if (isAir && !AWB_STRICT_REGEX.test(normalizedBl) && normalizedBl.length < 8) {
          return 'En embarques aéreos, la Guía Aérea (AWB) debe tener formato XXX-XXXXXXXX o mínimo 8 caracteres.';
        }
        if (!normalizedIssuer) {
          return `Debes indicar la ${isAir ? 'Aerolínea' : 'Naviera'} emisora cuando registras el documento de embarque.`;
        }
        if (!etdDate || !etaDate) {
          return 'Al registrar el documento de embarque debes indicar tanto la Fecha de Salida (ETD) como el Arribo Estimado (ETA).';
        }
      }

      if (normalizedIssuer) {
        if (
          normalizedIssuer.length < 3 ||
          normalizedIssuer.length > 100 ||
          !CARRIER_REGEX.test(normalizedIssuer)
        ) {
          return `La ${isAir ? 'Aerolínea' : 'Naviera'} emisora debe tener entre 3 y 100 caracteres válidos.`;
        }
        if (!/[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(normalizedIssuer)) {
          return `La ${isAir ? 'Aerolínea' : 'Naviera'} emisora debe contener un nombre válido (no solo números o símbolos).`;
        }
        const lowerIssuer = normalizedIssuer.toLowerCase();
        if (isMaritime && AIRLINE_ONLY_KEYWORDS.some((kw) => lowerIssuer.includes(kw))) {
          return `'${normalizedIssuer}' corresponde a una aerolínea y no es válida para un embarque MARÍTIMO.`;
        }
        if (isAir && MARITIME_ONLY_KEYWORDS.some((kw) => lowerIssuer.includes(kw))) {
          return `'${normalizedIssuer}' corresponde a una naviera marítima y no es válida para un embarque AÉREO.`;
        }
      }
    }

    if (isMaritime && destinationCustoms === '235') {
      return 'La aduana 235 (Aérea del Callao) no corresponde a un embarque MARÍTIMO.';
    }
    if (isAir && destinationCustoms === '118') {
      return 'La aduana 118 (Marítima del Callao) no corresponde a un embarque AÉREO.';
    }

    if (
      selectedBroker &&
      !isBrokerJurisdictionCompatible(selectedBroker.jurisdiction, destinationCustoms)
    ) {
      return `El agente '${selectedBroker.business_name}' (${selectedBroker.jurisdiction}) no tiene jurisdicción compatible con la Aduana ${destinationCustoms}.`;
    }

    if (etdDate && etaDate && etaDate < etdDate) {
      return 'La fecha estimada de arribo (ETA) no puede ser anterior a la salida (ETD).';
    }

    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const validationError = validateForm();
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: UpdateShipmentPayload = {
        destination_customs: destinationCustoms.trim() || undefined,
        customs_broker_id: customsBrokerId ? customsBrokerId : null,
        eta_date: etaDate || null,
      };
      if (!transportFieldsLocked) {
        payload.bl_number = normalizedBl || undefined;
        payload.issuer_name = normalizedIssuer || undefined;
        payload.etd_date = etdDate || null;
      }

      await onSubmit(payload);
      onClose();
    } catch (err: any) {
      const apiMsg = err?.response?.data?.message;
      const normalizedMsg = Array.isArray(apiMsg) ? apiMsg.join('. ') : apiMsg;
      setErrorMessage(
        normalizedMsg ||
          (err instanceof Error ? err.message : 'No se pudieron actualizar los datos de travesía.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-lg text-xs">
        <DialogHeader>
          <DialogTitle className="text-base font-bold flex items-center gap-2">
            <Ship className="h-4 w-4 text-primary" />
            Completar Datos de Travesía y Agente — {shipment.shipment_number}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Vía {shipment.transport_mode}: actualiza el agente aduanero, aduana de ingreso y seguimiento de llegada.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3 py-2" noValidate>
          {errorMessage && (
            <div className="p-2.5 rounded-md border border-red-500/40 bg-red-500/10 text-red-400 text-xs">
              {errorMessage}
            </div>
          )}

          {!errorMessage && transitWarning && (
            <div className="p-2.5 rounded-md border border-amber-500/40 bg-amber-500/10 text-amber-400 text-xs flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{transitWarning}</span>
            </div>
          )}

          <div className="p-2.5 rounded-lg border border-border/60 bg-muted/15 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-foreground flex items-center gap-1.5">
                {transportFieldsLocked ? (
                  <>
                    <Lock className="h-3 w-3 text-emerald-500" />
                    Datos de Embarque Confirmados
                  </>
                ) : (
                  <>Documento de Embarque ({isAir ? 'AWB Aéreo' : 'B/L Marítimo'})</>
                )}
              </span>

              {hasExistingTransport && transportFieldsLocked && !isArrivedOrLater && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setUnlockTransportEdit(true)}
                  className="h-6 px-2 text-[11px] gap-1 text-primary"
                >
                  <Pencil className="h-3 w-3" />
                  Corregir B/L y ETD
                </Button>
              )}
              {hasExistingTransport && isArrivedOrLater && (
                <Badge variant="outline" className="text-[10px]">
                  Bloqueado tras arribo
                </Badge>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-medium text-foreground block mb-1">
                  {isAir ? 'N° Guía Aérea (AWB)' : 'N° Bill of Lading (B/L)'}
                </label>
                <Input
                  value={blNumber}
                  disabled={transportFieldsLocked}
                  onChange={(e) => {
                    const cleaned = e.target.value.replace(/\s+/g, '').toUpperCase();
                    setBlNumber(cleaned);
                  }}
                  placeholder={isAir ? 'Ej. 074-12345678' : 'Ej. COSU6349123450'}
                  maxLength={40}
                  aria-label={isAir ? 'N° Guía Aérea (AWB)' : 'N° Bill of Lading (B/L)'}
                  className="h-8 text-xs font-mono uppercase"
                />
              </div>

              <div>
                <label className="font-medium text-foreground block mb-1">
                  {isAir ? 'Aerolínea Emisora' : 'Naviera Emisora'} {normalizedBl && !transportFieldsLocked ? '*' : ''}
                </label>
                <Input
                  value={issuerName}
                  disabled={transportFieldsLocked}
                  onChange={(e) => setIssuerName(e.target.value)}
                  placeholder={isAir ? 'Ej. LATAM Cargo / DHL Aviation' : 'Ej. Maersk Line / MSC'}
                  maxLength={100}
                  aria-label={isAir ? 'Aerolínea Emisora' : 'Naviera Emisora'}
                  className="h-8 text-xs"
                />
              </div>
            </div>
          </div>

          <div className="p-2.5 rounded-lg border border-border/70 bg-muted/20 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="font-medium text-foreground flex items-center gap-1.5">
                <UserCheck className="h-3.5 w-3.5 text-primary" />
                Agente de Aduanas Autorizado (Mandato SUNAT)
              </label>
              <Link
                to="/customs/master-data?tab=brokers"
                className="text-[11px] text-primary hover:underline"
              >
                + Administrar agentes
              </Link>
            </div>
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-2" />
              <Input
                value={brokerSearch}
                onChange={(e) => setBrokerSearch(e.target.value)}
                placeholder="Filtrar agencia por código SUNAT o nombre..."
                aria-label="Buscar Agente de Aduanas"
                className="h-7 pl-8 text-xs"
              />
            </div>
            <select
              value={customsBrokerId}
              onChange={(e) => setCustomsBrokerId(e.target.value)}
              aria-label="Agente de Aduanas Autorizado"
              className="w-full h-8 px-2 text-xs rounded-md border border-input bg-background"
            >
              <option value="">— Sin agente aduanero asignado —</option>
              {brokerOptions.map((broker) => (
                <option key={broker.id} value={broker.id}>
                  {broker.broker_code} — {broker.business_name}
                  {broker.jurisdiction ? ` (${broker.jurisdiction})` : ''}
                </option>
              ))}
            </select>
            {brokersQuery.isLoading && (
              <p className="text-[10px] text-muted-foreground">Cargando agentes habilitados...</p>
            )}
          </div>

          <div>
            <label className="font-medium text-foreground block mb-1">Aduana de Ingreso SUNAT</label>
            <select
              value={destinationCustoms}
              onChange={(e) => setDestinationCustoms(e.target.value)}
              aria-label="Aduana de Ingreso SUNAT"
              className="w-full h-8 px-2 text-xs rounded-md border border-input bg-background"
            >
              {(officesQuery.data && officesQuery.data.length > 0
                ? officesQuery.data
                : [
                    { code: '118', name: 'Marítima del Callao' },
                    { code: '235', name: 'Aérea del Callao' },
                    { code: '019', name: 'Tumbes' },
                    { code: '172', name: 'Tacna' },
                  ]
              ).map((office) => (
                <option key={office.code} value={office.code}>
                  {office.code} — {office.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-medium text-foreground block mb-1">
                Fecha de Salida (ETD) {normalizedBl && !transportFieldsLocked ? '*' : ''}
              </label>
              <Input
                type="date"
                value={etdDate}
                disabled={transportFieldsLocked}
                onChange={(e) => setEtdDate(e.target.value)}
                aria-label="Fecha de Salida (ETD)"
                className="h-8 text-xs font-mono"
              />
            </div>

            <div>
              <label className="font-medium text-foreground block mb-1">
                Arribo Estimado (ETA) {normalizedBl ? '*' : ''}
              </label>
              <Input
                type="date"
                value={etaDate}
                onChange={(e) => setEtaDate(e.target.value)}
                aria-label="Arribo Estimado (ETA)"
                className="h-8 text-xs font-mono"
              />
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" size="sm" disabled={isSubmitting}>
              {isSubmitting ? 'Guardando...' : 'Guardar Datos de Travesía'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
