import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { catalogsApi, type CountryItem } from '../services/catalogsApi';
import { masterDataApi } from '../services/masterDataApi';
import { FALLBACK_CURRENCIES, FALLBACK_INCOTERMS } from '../lib/customsConstants';
import {
  CUSTOMS_NUMERIC_LIMITS,
  blockInvalidNumericKeys,
  blockInvalidNumericPaste,
  parseNumericText,
  sanitizePositiveNumericString,
} from '../lib/numericInput';
import {
  useAddProforma,
  useUpdateProforma,
} from '../hooks/useImportQuotations';
import { type ForeignSupplierSummary } from '../types';
import {
  importQuotationsApi,
  type ProformaRecord,
  type QuotationItemRecord,
} from '../services/importQuotationsApi';
import {
  FileText,
  Plus,
  Trash2,
  Save,
  Building2,
  AlertCircle,
  UploadCloud,
  Paperclip,
  ExternalLink,
} from 'lucide-react';

const ALLOWED_DOCUMENT_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);
const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;

interface AddProformaModalProps {
  quotationId: string;
  quotationItems?: QuotationItemRecord[];
  editingProforma?: ProformaRecord | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (savedOffer?: { supplierName: string; proformaNumber: string; isEdit?: boolean }) => void;
}

interface ItemRow {
  productId?: string;
  sku: string;
  description: string;
  quantity: number;
  quantityText: string;
  requestedQuantity?: number;
  unitPrice: number;
  unitPriceText: string;
  targetPrice?: number;
  unitCode: string;
  hsCode?: string;
}

export const AddProformaModal: React.FC<AddProformaModalProps> = ({
  quotationId,
  quotationItems,
  editingProforma,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const isEditMode = Boolean(editingProforma);
  const [suppliers, setSuppliers] = useState<ForeignSupplierSummary[]>([]);
  const [countries, setCountries] = useState<CountryItem[]>([]);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>('NEW');

  // Datos del nuevo proveedor (si se crea sobre la marcha)
  const [isCreatingSupplier, setIsCreatingSupplier] = useState(false);
  const [newSupplierName, setNewSupplierName] = useState('');
  const [newSupplierCountry, setNewSupplierCountry] = useState('CN');
  const [newSupplierContact, setNewSupplierContact] = useState('');
  const [newSupplierEmail, setNewSupplierEmail] = useState('');

  // Datos de la proforma
  const [proformaNumber, setProformaNumber] = useState('');
  const [incoterm, setIncoterm] = useState('FOB');
  const [originPort, setOriginPort] = useState('');
  const [currencyCode, setCurrencyCode] = useState('USD');
  const [leadTimeDaysText, setLeadTimeDaysText] = useState('30');
  const [paymentTerms, setPaymentTerms] = useState('30% adelanto + 70% contra BL');
  const [estimatedFreightText, setEstimatedFreightText] = useState('');
  const [estimatedInsuranceText, setEstimatedInsuranceText] = useState('');
  const [notes, setNotes] = useState('');

  // Documento adjunto (PDF o imagen de la cotización/proforma)
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [documentName, setDocumentName] = useState('');
  const [documentMimeType, setDocumentMimeType] = useState('');
  const [documentSizeBytes, setDocumentSizeBytes] = useState(0);
  const [documentData, setDocumentData] = useState('');
  const [isReadingFile, setIsReadingFile] = useState(false);

  // Items
  const [items, setItems] = useState<ItemRow[]>([
    { sku: '', description: '', quantity: 100, quantityText: '100', unitPrice: 0, unitPriceText: '', unitCode: 'NIU' },
  ]);

  const [error, setError] = useState<string | null>(null);
  const addProformaMutation = useAddProforma();
  const updateProformaMutation = useUpdateProforma();
  const isSaving = addProformaMutation.isPending || updateProformaMutation.isPending;
  const hasQuotationItems = Boolean(quotationItems && quotationItems.length > 0);

  const incotermsQuery = useQuery({
    queryKey: ['master-data', 'incoterms'],
    queryFn: masterDataApi.getIncoterms,
    enabled: isOpen,
    staleTime: 1000 * 60 * 5,
    retry: 0,
  });

  const currenciesQuery = useQuery({
    queryKey: ['master-data', 'currencies'],
    queryFn: masterDataApi.getCurrencies,
    enabled: isOpen,
    staleTime: 1000 * 60 * 5,
    retry: 0,
  });

  const portsQuery = useQuery({
    queryKey: ['master-data', 'ports'],
    queryFn: () => masterDataApi.getPorts(),
    enabled: isOpen,
    staleTime: 1000 * 60 * 5,
    retry: 0,
  });

  const incotermOptions = useMemo(() => {
    const active = (incotermsQuery.data || []).filter((i) => i.is_active !== false);
    return active.length > 0 ? active : FALLBACK_INCOTERMS;
  }, [incotermsQuery.data]);

  const currencyOptions = useMemo(() => {
    const active = (currenciesQuery.data || []).filter((c) => c.is_active !== false);
    return active.length > 0 ? active : FALLBACK_CURRENCIES;
  }, [currenciesQuery.data]);

  const lastPortSyncKeyRef = useRef<string>('');

  const activeSupplierCountry = useMemo(() => {
    if (isCreatingSupplier) return newSupplierCountry.trim().toUpperCase();
    return (suppliers.find((s) => s.id === selectedSupplierId)?.country_code || '').trim().toUpperCase();
  }, [isCreatingSupplier, newSupplierCountry, suppliers, selectedSupplierId]);

  const originPortOptions = useMemo(() => {
    const activeOrigin = (portsQuery.data || []).filter((p) => {
      const status = (p.status || '').trim().toUpperCase();
      const type = (p.type || '').trim().toUpperCase();
      const isActive = status === 'ACTIVE' || status === 'ACTIVO';
      const isOrigin = type === 'ORIGIN' || type === 'ORIGEN' || type === 'BOTH' || type === 'AMBOS';
      return isActive && isOrigin;
    });
    const foreignOrigin = activeOrigin.filter((p) => (p.country_code || '').trim().toUpperCase() !== 'PE');
    const pool = foreignOrigin.length > 0 ? foreignOrigin : activeOrigin;

    return [...pool].sort((a, b) => {
      const aMatch = (a.country_code || '').trim().toUpperCase() === activeSupplierCountry;
      const bMatch = (b.country_code || '').trim().toUpperCase() === activeSupplierCountry;
      if (aMatch !== bMatch) return aMatch ? -1 : 1;
      return a.name.localeCompare(b.name, 'es');
    });
  }, [portsQuery.data, activeSupplierCountry]);

  useEffect(() => {
    if (!isOpen) {
      lastPortSyncKeyRef.current = '';
      return;
    }
    if (originPortOptions.length === 0) return;

    const supplierPortKey = `${isCreatingSupplier ? 'NEW' : selectedSupplierId}:${activeSupplierCountry}`;
    const portMissing = !originPortOptions.some((p) => p.name === originPort);
    if (portMissing || lastPortSyncKeyRef.current !== supplierPortKey) {
      const byCountry = activeSupplierCountry
        ? originPortOptions.find((p) => (p.country_code || '').trim().toUpperCase() === activeSupplierCountry)
        : undefined;
      setOriginPort((byCountry || originPortOptions[0]).name);
      lastPortSyncKeyRef.current = supplierPortKey;
    }
  }, [isOpen, originPortOptions, originPort, selectedSupplierId, isCreatingSupplier, activeSupplierCountry]);

  useEffect(() => {
    if (incotermOptions.length > 0 && !incotermOptions.some((i) => i.code === incoterm)) {
      setIncoterm(incotermOptions[0].code);
    }
  }, [incotermOptions, incoterm]);

  useEffect(() => {
    if (currencyOptions.length > 0 && !currencyOptions.some((c) => c.code === currencyCode)) {
      setCurrencyCode(currencyOptions[0].code);
    }
  }, [currencyOptions, currencyCode]);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      setNewSupplierName('');
      setNewSupplierCountry('CN');
      setNewSupplierContact('');
      setNewSupplierEmail('');
      setDocumentData('');
      if (fileInputRef.current) fileInputRef.current.value = '';

      if (editingProforma) {
        setProformaNumber(editingProforma.proformaNumber || '');
        setIncoterm(editingProforma.incoterm || 'FOB');
        setCurrencyCode(editingProforma.currencyCode || 'USD');
        setOriginPort(editingProforma.originPort || '');
        setLeadTimeDaysText(String(editingProforma.leadTimeDays || 30));
        setPaymentTerms(editingProforma.paymentTerms || '30% adelanto + 70% contra BL');
        setEstimatedFreightText(
          editingProforma.estimatedFreight > 0 ? String(editingProforma.estimatedFreight) : '',
        );
        setEstimatedInsuranceText(
          editingProforma.estimatedInsurance > 0 ? String(editingProforma.estimatedInsurance) : '',
        );
        setNotes(editingProforma.notes || '');
        setDocumentName(editingProforma.documentName || '');
        setDocumentMimeType(editingProforma.documentMimeType || '');
        setDocumentSizeBytes(editingProforma.documentSizeBytes || 0);

        const mappedEditItems: ItemRow[] = (editingProforma.items || []).map((it) => {
          const matchingQuote = quotationItems?.find(
            (qi) =>
              (it.productId && qi.productId === it.productId) ||
              (it.sku && qi.sku && qi.sku.toUpperCase() === it.sku.toUpperCase()),
          );
          const qty = Number(it.quantity) || 1;
          const price = Number(it.unitPrice) || 0;
          return {
            productId: it.productId,
            sku: it.sku || '',
            description: it.description,
            quantity: qty,
            quantityText: String(qty),
            requestedQuantity: matchingQuote ? Number(matchingQuote.quantity) || qty : undefined,
            unitPrice: price,
            unitPriceText: price > 0 ? String(price) : '',
            targetPrice: matchingQuote ? Number(matchingQuote.targetPrice) || undefined : undefined,
            unitCode: it.unitCode || 'NIU',
            hsCode: it.hsCode || matchingQuote?.hsCode,
          };
        });
        setItems(
          mappedEditItems.length > 0
            ? mappedEditItems
            : [{ sku: '', description: '', quantity: 100, quantityText: '100', unitPrice: 0, unitPriceText: '', unitCode: 'NIU' }],
        );

        const supCountry = (editingProforma.supplierCountry || 'CN').trim().toUpperCase();
        if (editingProforma.supplierId) {
          lastPortSyncKeyRef.current = `${editingProforma.supplierId}:${supCountry}`;
        }
      } else {
        setProformaNumber('');
        setNotes('');
        setPaymentTerms('30% adelanto + 70% contra BL');
        setLeadTimeDaysText('30');
        setEstimatedFreightText('');
        setEstimatedInsuranceText('');
        setDocumentName('');
        setDocumentMimeType('');
        setDocumentSizeBytes(0);
        if (quotationItems && quotationItems.length > 0) {
          setItems(
            quotationItems.map((qi) => {
              const qty = Number(qi.quantity) || 1;
              return {
                productId: qi.productId,
                sku: qi.sku || '',
                description: qi.description,
                quantity: qty,
                quantityText: String(qty),
                requestedQuantity: qty,
                unitPrice: 0,
                unitPriceText: '',
                targetPrice: Number(qi.targetPrice) || undefined,
                unitCode: qi.unitCode || 'NIU',
                hsCode: qi.hsCode,
              };
            })
          );
        } else {
          setItems([
            { sku: '', description: '', quantity: 100, quantityText: '100', unitPrice: 0, unitPriceText: '', unitCode: 'NIU' },
          ]);
        }
      }

      void catalogsApi.getForeignSuppliers().then((res) => {
        setSuppliers(res);
        if (editingProforma?.supplierId && res.some((s) => s.id === editingProforma.supplierId)) {
          setSelectedSupplierId(editingProforma.supplierId);
          setIsCreatingSupplier(false);
        } else if (res.length > 0) {
          setSelectedSupplierId(res[0].id);
          setIsCreatingSupplier(false);
        } else {
          setIsCreatingSupplier(true);
        }
      });
      void catalogsApi.getCountries().then(setCountries);
    }
  }, [isOpen, quotationItems, editingProforma]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const mime = (file.type || '').toLowerCase();
    if (!ALLOWED_DOCUMENT_TYPES.has(mime)) {
      setError('El documento debe estar en formato PDF o imagen (PNG, JPG, WEBP).');
      e.target.value = '';
      return;
    }
    if (file.size <= 0 || file.size > MAX_DOCUMENT_BYTES) {
      setError('El documento adjunto debe pesar entre 1 byte y 5 MB como máximo.');
      e.target.value = '';
      return;
    }

    setError(null);
    setIsReadingFile(true);
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        setError('No se pudo leer el archivo seleccionado.');
        setIsReadingFile(false);
        return;
      }
      setDocumentName(file.name.slice(0, 180));
      setDocumentMimeType(mime);
      setDocumentSizeBytes(file.size);
      setDocumentData(result);
      setIsReadingFile(false);
    };
    reader.onerror = () => {
      setError('Ocurrió un error al procesar el archivo adjunto.');
      setIsReadingFile(false);
    };
    reader.readAsDataURL(file);
  };

  const handleOpenExistingDocument = async () => {
    if (!editingProforma) return;
    try {
      const blob = await importQuotationsApi.getProformaDocumentBlob(quotationId, editingProforma.id);
      const url = window.URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      window.setTimeout(() => window.URL.revokeObjectURL(url), 60_000);
    } catch {
      setError('No se pudo descargar el documento adjunto de esta proforma.');
    }
  };

  const handleAddItem = () => {
    setItems([...items, { sku: '', description: '', quantity: 1, quantityText: '1', unitPrice: 0, unitPriceText: '', unitCode: 'NIU' }]);
  };

  const handleRemoveItem = (index: number) => {
    if (items.length <= 1) return;
    setItems(items.filter((_, i) => i !== index));
  };

  const handleItemChange = (index: number, field: keyof ItemRow, value: any) => {
    const updated = [...items];
    updated[index] = { ...updated[index], [field]: value };
    setItems(updated);
  };

  const handleItemNumericChange = (
    index: number,
    field: 'quantity' | 'unitPrice',
    raw: string,
  ) => {
    const isQuantity = field === 'quantity';
    const text = sanitizePositiveNumericString(raw, {
      maxIntegerDigits: 7,
      maxDecimals: isQuantity ? 4 : 4,
      max: isQuantity ? CUSTOMS_NUMERIC_LIMITS.MAX_QUANTITY : CUSTOMS_NUMERIC_LIMITS.MAX_UNIT_PRICE,
    });
    const updated = [...items];
    updated[index] = {
      ...updated[index],
      [field]: parseNumericText(text),
      [isQuantity ? 'quantityText' : 'unitPriceText']: text,
    };
    setItems(updated);
  };

  const estimatedFreightValue = parseNumericText(estimatedFreightText);
  const estimatedInsuranceValue = parseNumericText(estimatedInsuranceText);
  const leadTimeDaysValue = parseNumericText(leadTimeDaysText, true);

  const totalFob = items.reduce((sum, it) => sum + (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0), 0);
  const totalCif = totalFob + estimatedFreightValue + estimatedInsuranceValue;
  const hasHighLogisticRatio =
    totalFob > 0 &&
    (estimatedFreightValue > totalFob || estimatedInsuranceValue > totalFob * 0.5);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    let supplierId = selectedSupplierId;
    let supplierName = '';
    let supplierCountry = 'CN';

    if (isCreatingSupplier) {
      if (newSupplierName.trim().length < 3 || newSupplierName.trim().length > 120) {
        setError('La razón social del proveedor extranjero debe tener entre 3 y 120 caracteres.');
        return;
      }
      if (!newSupplierCountry || newSupplierCountry.toUpperCase() === 'PE') {
        setError('El país de origen del proveedor internacional debe ser distinto a Perú (PE).');
        return;
      }
      if (newSupplierEmail.trim() && !/^\S+@\S+\.\S+$/.test(newSupplierEmail.trim())) {
        setError('El correo electrónico del proveedor no tiene un formato válido.');
        return;
      }
      try {
        const createdSupplier = await catalogsApi.createForeignSupplier({
          businessName: newSupplierName.trim(),
          countryCode: newSupplierCountry.toUpperCase(),
          contactName: newSupplierContact.trim() || undefined,
          email: newSupplierEmail.trim() || undefined,
          paymentTerms: paymentTerms.trim() || undefined,
        });
        supplierId = createdSupplier.id;
        supplierName = createdSupplier.business_name;
        supplierCountry = createdSupplier.country_code;
      } catch (err: any) {
        setError(err?.response?.data?.message || 'No se pudo registrar el nuevo proveedor extranjero.');
        return;
      }
    } else {
      const found = suppliers.find((s) => s.id === selectedSupplierId);
      if (!found) {
        setError('Selecciona un proveedor válido.');
        return;
      }
      supplierId = found.id;
      supplierName = found.business_name;
      supplierCountry = found.country_code || 'CN';
    }

    const cleanProforma = proformaNumber.trim().toUpperCase();
    if (cleanProforma.length < 3 || cleanProforma.length > 40 || !/^[A-Z0-9\-\/]+$/.test(cleanProforma)) {
      setError('El N° Proforma / Cotización debe tener entre 3 y 40 caracteres (letras, números, "-" o "/").');
      return;
    }

    if (!currencyCode.trim() || !incoterm.trim()) {
      setError('Debes seleccionar la moneda y el Incoterm ofertado.');
      return;
    }

    const cleanPort = originPort.trim();
    if (!cleanPort || cleanPort.length > 80) {
      setError('Debes seleccionar o especificar un Puerto de Origen válido (máx. 80 caracteres).');
      return;
    }

    if (
      !Number.isInteger(leadTimeDaysValue) ||
      leadTimeDaysValue < 1 ||
      leadTimeDaysValue > CUSTOMS_NUMERIC_LIMITS.MAX_LEAD_TIME_DAYS
    ) {
      setError('El plazo de entrega debe ser un número entero entre 1 y 365 días.');
      return;
    }

    const cleanPaymentTerms = paymentTerms.trim();
    if (cleanPaymentTerms.length < 3 || cleanPaymentTerms.length > 120) {
      setError('Las condiciones de pago negociadas deben tener entre 3 y 120 caracteres.');
      return;
    }

    if (estimatedFreightValue < 0 || estimatedInsuranceValue < 0) {
      setError('El flete y seguro estimados no pueden ser negativos.');
      return;
    }
    if (
      estimatedFreightValue > CUSTOMS_NUMERIC_LIMITS.MAX_FREIGHT_INSURANCE ||
      estimatedInsuranceValue > CUSTOMS_NUMERIC_LIMITS.MAX_FREIGHT_INSURANCE
    ) {
      setError('El flete y seguro estimados no pueden superar 99,999,999.99.');
      return;
    }

    if (items.length === 0) {
      setError('Debes incluir al menos un ítem en la proforma.');
      return;
    }

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!it.description.trim()) {
        setError(`Completa la descripción del producto #${i + 1}.`);
        return;
      }
      if (!(Number(it.quantity) > 0) || Number(it.quantity) > CUSTOMS_NUMERIC_LIMITS.MAX_QUANTITY) {
        setError(`La cantidad del producto #${i + 1} debe ser mayor a 0 y no superar 9,999,999.`);
        return;
      }
      if (!(Number(it.unitPrice) > 0) || Number(it.unitPrice) > CUSTOMS_NUMERIC_LIMITS.MAX_UNIT_PRICE) {
        setError(`Ingresa el precio unitario ofertado mayor a 0 (máx. 9,999,999.99) para el producto #${i + 1}.`);
        return;
      }
    }

    if (totalFob > CUSTOMS_NUMERIC_LIMITS.MAX_TOTAL_FOB) {
      setError('El total FOB calculado supera el límite permitido (999,999,999.99).');
      return;
    }

    const cleanNotes = notes.trim();
    if (!cleanNotes) {
      setError('Las notas de negociación / observaciones son obligatorias.');
      return;
    }
    if (cleanNotes.length > 150) {
      setError('Las notas de negociación no pueden superar los 150 caracteres.');
      return;
    }

    const hasExistingDocument = Boolean(editingProforma?.hasDocument || editingProforma?.documentName);
    if (!documentData && !(isEditMode && hasExistingDocument)) {
      setError('Debes adjuntar el documento de cotización o proforma del proveedor (PDF o imagen, máx. 5 MB).');
      return;
    }

    const basePayload = {
      supplierId,
      supplierName,
      supplierCountry,
      proformaNumber: cleanProforma,
      incoterm,
      originPort: cleanPort,
      currencyCode,
      totalFob: Number(totalFob.toFixed(2)),
      estimatedFreight: Number(estimatedFreightValue.toFixed(2)),
      estimatedInsurance: Number(estimatedInsuranceValue.toFixed(2)),
      leadTimeDays: leadTimeDaysValue,
      paymentTerms: cleanPaymentTerms,
      notes: cleanNotes,
      items: items.map((it) => ({
        productId: it.productId || undefined,
        sku: it.sku?.trim() || undefined,
        description: it.description.trim(),
        quantity: Number(it.quantity),
        unitPrice: Number(it.unitPrice),
        unitCode: it.unitCode || 'NIU',
        hsCode: it.hsCode || undefined,
      })),
    };

    try {
      if (isEditMode && editingProforma) {
        await updateProformaMutation.mutateAsync({
          quotationId,
          proformaId: editingProforma.id,
          payload: {
            ...basePayload,
            ...(documentData
              ? {
                  documentName,
                  documentMimeType,
                  documentSizeBytes,
                  documentData,
                }
              : {}),
          },
        });
      } else {
        await addProformaMutation.mutateAsync({
          quotationId,
          payload: {
            ...basePayload,
            documentName,
            documentMimeType,
            documentSizeBytes,
            documentData,
          },
        });
      }

      onClose();
      if (onSuccess) {
        onSuccess({ supplierName, proformaNumber: cleanProforma, isEdit: isEditMode });
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Error al guardar la proforma.');
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl w-[95vw] p-6 text-xs max-h-[92vh] overflow-y-auto">
        <DialogHeader className="pb-1">
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-primary">
            <FileText className="h-4 w-4" />
            {isEditMode ? 'Editar Oferta / Proforma de Proveedor' : 'Registrar Oferta / Proforma de Proveedor'}
          </DialogTitle>
          <p className="text-xs text-muted-foreground">
            {isEditMode
              ? 'Actualiza los términos, precios, cantidades o documento adjunto de esta oferta mientras siga en evaluación.'
              : 'Ingresa las condiciones cotizadas por esta fábrica o exportador para contrastarlo en el comparativo.'}
          </p>
        </DialogHeader>

        {error && (
          <div className="flex items-center gap-2 p-3 rounded-md bg-destructive/10 text-destructive text-xs">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5 py-1">
          {/* Sección de Proveedor Extranjero */}
          <div className="p-4 border rounded-lg bg-muted/20 space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-foreground flex items-center gap-1.5 text-xs">
                <Building2 className="h-3.5 w-3.5 text-primary" />
                Proveedor Internacional
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setIsCreatingSupplier(!isCreatingSupplier)}
                className="h-6 text-[11px] text-primary hover:text-primary/80"
              >
                {isCreatingSupplier ? '← Seleccionar de la lista' : '+ Registrar Nuevo Proveedor'}
              </Button>
            </div>

            {!isCreatingSupplier ? (
              <div>
                <label className="font-medium block mb-1.5">Seleccionar Proveedor en Cartera *</label>
                <select
                  value={selectedSupplierId}
                  onChange={(e) => setSelectedSupplierId(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs rounded-md border border-input bg-background font-medium"
                >
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.business_name} ({s.country_code}) {s.contact_name ? `· Contacto: ${s.contact_name}` : ''}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <div>
                  <label className="font-medium block mb-1">Nombre / Razón Social del Proveedor *</label>
                  <Input
                    placeholder="ej. Shenzhen Techlog Co., Ltd"
                    value={newSupplierName}
                    onChange={(e) => setNewSupplierName(e.target.value)}
                    className="h-8 text-xs font-semibold"
                    required
                  />
                </div>
                <div>
                  <label className="font-medium block mb-1">País de Origen</label>
                  <select
                    value={newSupplierCountry}
                    onChange={(e) => setNewSupplierCountry(e.target.value)}
                    className="w-full h-8 px-2 text-xs rounded-md border border-input bg-background font-medium"
                  >
                    {countries.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} — {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-medium block mb-1">Persona de Contacto</label>
                  <Input
                    placeholder="ej. Mr. David Liu (Sales Rep)"
                    value={newSupplierContact}
                    onChange={(e) => setNewSupplierContact(e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
                <div>
                  <label className="font-medium block mb-1">Correo Electrónico</label>
                  <Input
                    type="email"
                    placeholder="sales@techlog.com"
                    value={newSupplierEmail}
                    onChange={(e) => setNewSupplierEmail(e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Condiciones Comerciales de la Proforma */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="font-medium block mb-1.5">N° Proforma / Cotización *</label>
              <Input
                placeholder="ej. PI-2026-904"
                value={proformaNumber}
                onChange={(e) => setProformaNumber(e.target.value.toUpperCase())}
                maxLength={40}
                className="h-9 text-xs font-mono font-bold"
                required
              />
            </div>
            <div>
              <label className="font-medium block mb-1.5">Moneda *</label>
              <select
                value={currencyCode}
                onChange={(e) => setCurrencyCode(e.target.value)}
                className="w-full h-9 px-2.5 text-xs rounded-md border border-input bg-background font-medium"
              >
                {currencyOptions.map((cur) => (
                  <option key={cur.code} value={cur.code}>
                    {cur.code} — {cur.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-medium block mb-1.5">Incoterm Ofertado *</label>
              <select
                value={incoterm}
                onChange={(e) => setIncoterm(e.target.value)}
                className="w-full h-9 px-2.5 text-xs rounded-md border border-input bg-background font-medium"
              >
                {incotermOptions.map((inc) => (
                  <option key={inc.code} value={inc.code}>
                    {inc.code} — {inc.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
            <div className="sm:col-span-4">
              <label className="font-medium block mb-1.5">Puerto de Origen *</label>
              {originPortOptions.length > 0 ? (
                <select
                  value={originPort}
                  onChange={(e) => setOriginPort(e.target.value)}
                  required
                  className="w-full h-9 px-2.5 text-xs rounded-md border border-input bg-background font-medium"
                >
                  <option value="">-- Seleccionar puerto de origen --</option>
                  {originPortOptions.map((p) => (
                    <option key={p.code} value={p.name}>
                      {p.code} — {p.name} ({p.country_code})
                    </option>
                  ))}
                </select>
              ) : (
                <Input
                  placeholder="ej. Ningbo / Shanghai"
                  value={originPort}
                  onChange={(e) => setOriginPort(e.target.value.slice(0, 80))}
                  maxLength={80}
                  required
                  className="h-9 text-xs"
                />
              )}
            </div>
            <div className="sm:col-span-3">
              <label className="font-medium block mb-1.5">Plazo Entrega (Días) *</label>
              <Input
                type="text"
                inputMode="numeric"
                aria-label="Plazo de entrega en días"
                maxLength={3}
                placeholder="30"
                value={leadTimeDaysText}
                onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
                onPaste={(e) => blockInvalidNumericPaste(e, true)}
                onChange={(e) =>
                  setLeadTimeDaysText(
                    sanitizePositiveNumericString(e.target.value, { maxIntegerDigits: 3, integerOnly: true }),
                  )
                }
                required
                className="h-9 text-xs font-mono"
              />
            </div>
            <div className="sm:col-span-5">
              <label className="font-medium block mb-1.5">Condiciones de Pago Negociadas *</label>
              <Input
                placeholder="ej. 30% TT anticipo + 70% contra copia BL"
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value.slice(0, 120))}
                maxLength={120}
                required
                className="h-9 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="font-medium block mb-1.5">Flete Est. ({currencyCode})</label>
              <Input
                type="text"
                inputMode="decimal"
                aria-label="Flete estimado"
                placeholder="0.00"
                value={estimatedFreightText}
                onKeyDown={(e) => blockInvalidNumericKeys(e)}
                onPaste={(e) => blockInvalidNumericPaste(e)}
                onChange={(e) =>
                  setEstimatedFreightText(
                    sanitizePositiveNumericString(e.target.value, {
                      maxIntegerDigits: 8,
                      maxDecimals: 2,
                      max: CUSTOMS_NUMERIC_LIMITS.MAX_FREIGHT_INSURANCE,
                    }),
                  )
                }
                className="h-9 text-xs font-mono text-right"
              />
            </div>
            <div>
              <label className="font-medium block mb-1.5">Seguro Est. ({currencyCode})</label>
              <Input
                type="text"
                inputMode="decimal"
                aria-label="Seguro estimado"
                placeholder="0.00"
                value={estimatedInsuranceText}
                onKeyDown={(e) => blockInvalidNumericKeys(e)}
                onPaste={(e) => blockInvalidNumericPaste(e)}
                onChange={(e) =>
                  setEstimatedInsuranceText(
                    sanitizePositiveNumericString(e.target.value, {
                      maxIntegerDigits: 8,
                      maxDecimals: 2,
                      max: CUSTOMS_NUMERIC_LIMITS.MAX_FREIGHT_INSURANCE,
                    }),
                  )
                }
                className="h-9 text-xs font-mono text-right"
              />
            </div>
          </div>

          {hasHighLogisticRatio && (
            <div className="flex items-center gap-2 text-[11px] text-amber-500 bg-amber-500/10 px-3 py-2 rounded-md border border-amber-500/30">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>
                Advertencia financiera: el flete o seguro estimado resulta inusualmente alto respecto al valor FOB ofertado ({currencyCode} {totalFob.toFixed(2)}). Verifica el monto antes de guardar.
              </span>
            </div>
          )}

          <p className="text-[11px] text-muted-foreground bg-muted/30 px-3 py-2 rounded-md border border-border/50">
            {['CIF', 'CIP', 'DAP', 'DPU', 'DDP'].includes(incoterm)
              ? `Incoterm ${incoterm}: si el proveedor ya incluyó el transporte/seguro en su precio unitario, puede dejar Flete y Seguro en 0.`
              : `Incoterm ${incoterm}: ingrese el flete y seguro estimados en ${currencyCode} para comparar todas las ofertas en base CIF.`}
          </p>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="font-medium block">Notas de Negociación / Observaciones *</label>
              <span className="text-[10px] font-mono text-muted-foreground">{notes.length}/150</span>
            </div>
            <Input
              placeholder="ej. Muestras técnicas validadas, requiere inspección pre-embarque SGS"
              value={notes}
              onChange={(e) => setNotes(e.target.value.slice(0, 150))}
              maxLength={150}
              required
              className="h-9 text-xs"
            />
          </div>

          {/* Documento adjunto de Proforma / Cotización */}
          <div className="p-3.5 border rounded-lg bg-muted/15 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="font-medium block">
                Documento de Cotización / Proforma ({isEditMode && (editingProforma?.hasDocument || editingProforma?.documentName) ? 'opcional reemplazar' : '*'})
              </label>
              <span className="text-[10px] text-muted-foreground">PDF, PNG o JPG · máx. 5 MB</span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp"
                aria-label="Documento de cotización de proforma"
                onChange={handleFileChange}
                className="sr-only"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={isReadingFile}
                className="h-8 text-xs gap-1.5"
              >
                <UploadCloud className="h-3.5 w-3.5" />
                {isReadingFile
                  ? 'Cargando archivo...'
                  : documentName
                    ? 'Cambiar documento'
                    : 'Subir Proforma (PDF / Imagen)'}
              </Button>
              {documentName ? (
                <div className="flex items-center gap-2 text-[11px] bg-card px-2.5 py-1 rounded border">
                  <Paperclip className="h-3.5 w-3.5 text-primary shrink-0" />
                  <span className="font-medium truncate max-w-[260px]">{documentName}</span>
                  {documentSizeBytes > 0 && (
                    <span className="text-muted-foreground font-mono">
                      ({Math.max(1, Math.round(documentSizeBytes / 1024))} KB)
                    </span>
                  )}
                  {isEditMode && !documentData && (editingProforma?.hasDocument || editingProforma?.documentName) && (
                    <button
                      type="button"
                      onClick={() => void handleOpenExistingDocument()}
                      className="text-primary hover:underline inline-flex items-center gap-0.5 font-semibold"
                    >
                      Ver <ExternalLink className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ) : (
                <span className="text-[11px] text-muted-foreground">
                  Ningún archivo seleccionado
                </span>
              )}
            </div>
          </div>

          {/* Tabla de Productos Cotizados */}
          <div className="border rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="font-bold text-xs text-foreground">Productos / Ítems Cotizados</span>
                {hasQuotationItems && (
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    Productos definidos en la negociación. Ajusta la cantidad si el proveedor oferta stock parcial o lote mínimo (MOQ) e ingresa el precio unitario ofertado.
                  </p>
                )}
              </div>
              {!hasQuotationItems && (
                <Button type="button" variant="outline" size="sm" onClick={handleAddItem} className="h-7 text-xs gap-1">
                  <Plus className="h-3.5 w-3.5" /> Añadir Ítem
                </Button>
              )}
            </div>

            <div className="hidden sm:grid sm:grid-cols-[120px_1fr_95px_125px_100px_36px] gap-2.5 text-[10px] uppercase font-semibold text-muted-foreground px-0.5 border-b pb-1.5">
              <div>SKU</div>
              <div>Descripción *</div>
              <div className="text-right">Cantidad *</div>
              <div className="text-right">P. Unit. ({currencyCode}) *</div>
              <div className="text-right">Subtotal</div>
              <div />
            </div>

            <div className="space-y-2.5">
              {items.map((it, idx) => {
                const rowSubtotal = (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0);
                return (
                <div key={idx} className="grid grid-cols-12 sm:grid-cols-[120px_1fr_95px_125px_100px_36px] gap-2.5 items-start">
                  <div className="col-span-12 sm:col-span-1">
                    <Input
                      placeholder="SKU"
                      value={it.sku}
                      readOnly={hasQuotationItems}
                      onChange={(e) => handleItemChange(idx, 'sku', e.target.value)}
                      className={`h-8 text-xs font-mono ${hasQuotationItems ? 'bg-muted/40 text-muted-foreground cursor-not-allowed' : ''}`}
                    />
                  </div>
                  <div className="col-span-12 sm:col-span-1">
                    <Input
                      placeholder="Descripción del producto *"
                      value={it.description}
                      readOnly={hasQuotationItems}
                      onChange={(e) => handleItemChange(idx, 'description', e.target.value)}
                      className={`h-8 text-xs font-medium ${hasQuotationItems ? 'bg-muted/40 text-muted-foreground cursor-not-allowed' : ''}`}
                      required
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-1">
                    <Input
                      type="text"
                      inputMode="decimal"
                      placeholder="Cant."
                      aria-label={`Cantidad ítem ${idx + 1}`}
                      value={it.quantityText}
                      onKeyDown={(e) => blockInvalidNumericKeys(e)}
                      onPaste={(e) => blockInvalidNumericPaste(e)}
                      onChange={(e) => handleItemNumericChange(idx, 'quantity', e.target.value)}
                      className="h-8 text-xs font-mono text-right"
                      required
                    />
                    {it.requestedQuantity ? (
                      <span className="text-[10px] text-muted-foreground block text-right mt-1 font-mono">
                        Solicitado: {it.requestedQuantity}
                      </span>
                    ) : null}
                  </div>
                  <div className="col-span-4 sm:col-span-1">
                    <Input
                      type="text"
                      inputMode="decimal"
                      placeholder="0.00"
                      aria-label={`Precio unitario ítem ${idx + 1}`}
                      value={it.unitPriceText}
                      onKeyDown={(e) => blockInvalidNumericKeys(e)}
                      onPaste={(e) => blockInvalidNumericPaste(e)}
                      onChange={(e) => handleItemNumericChange(idx, 'unitPrice', e.target.value)}
                      className="h-8 text-xs font-mono text-right font-semibold"
                      required
                    />
                    {it.targetPrice ? (
                      <span className="text-[10px] text-muted-foreground block text-right mt-1 font-mono">
                        Target: {currencyCode} {it.targetPrice.toFixed(2)}
                      </span>
                    ) : null}
                  </div>
                  <div className="col-span-3 sm:col-span-1 h-8 flex items-center justify-end font-mono text-xs font-semibold text-foreground">
                    {rowSubtotal.toFixed(2)}
                  </div>
                  <div className="col-span-1 sm:col-span-1 text-center">
                    {!hasQuotationItems && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemoveItem(idx)}
                        disabled={items.length <= 1}
                        className="h-8 w-8 p-0 text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
                );
              })}
            </div>

            {/* Totales calculados */}
            <div className="pt-3 border-t flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
              <div className="flex flex-wrap items-center gap-4 text-muted-foreground font-mono text-[11px]">
                <span>Mercadería (FOB): <strong className="text-foreground">{currencyCode} {totalFob.toFixed(2)}</strong></span>
                <span>+ Flete: <strong className="text-foreground">{currencyCode} {estimatedFreightValue.toFixed(2)}</strong></span>
                <span>+ Seguro: <strong className="text-foreground">{currencyCode} {estimatedInsuranceValue.toFixed(2)}</strong></span>
              </div>
              <span className="text-primary font-bold font-mono text-sm">
                = Total CIF Comparativo: {currencyCode} {totalCif.toFixed(2)}
              </span>
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" size="sm" disabled={isSaving || isReadingFile} className="gap-1.5 font-semibold">
              <Save className="h-3.5 w-3.5" />
              {isSaving ? 'Guardando...' : isEditMode ? 'Guardar Cambios' : 'Guardar Oferta'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
