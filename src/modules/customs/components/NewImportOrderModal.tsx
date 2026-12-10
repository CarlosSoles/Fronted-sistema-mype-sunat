import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Ship,
  Plus,
  Trash2,
  Loader2,
  AlertCircle,
  Building2,
  Anchor,
  ShieldAlert,
  Mail,
  Phone,
  MapPin,
  Search,
  FileText,
  FileUp,
  Paperclip,
  ExternalLink,
  Handshake,
} from 'lucide-react';
import {
  importOrdersApi,
  type CreateImportOrderPayload,
  type ImportOrderRecord,
} from '../services/importOrdersApi';
import {
  importQuotationsApi,
  type ImportQuotationRecord,
} from '../services/importQuotationsApi';
import {
  CUSTOMS_NUMERIC_LIMITS,
  blockInvalidNumericKeys,
  blockInvalidNumericPaste,
  parseNumericText,
  sanitizePositiveNumericString,
} from '../lib/numericInput';
import {
  masterDataApi,
  type BusinessPartnerRecord,
  type CountryRecord,
  type PortRecord,
} from '../services/masterDataApi';
import { inventoryApi } from '@/modules/inventory/services/inventoryApi';
import type { InventoryBalance } from '@/modules/inventory/types/inventory.types';

interface OrderItemRow {
  productCode: string;
  description: string;
  hsCode: string;
  quantity: number;
  quantityText: string;
  unitPriceFob: number;
  unitPriceFobText: string;
}

interface NewImportOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (createdOrder?: ImportOrderRecord) => void;
  initialQuotation?: ImportQuotationRecord | null;
  pendingQuotations?: ImportQuotationRecord[];
}

export const NewImportOrderModal: React.FC<NewImportOrderModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialQuotation = null,
  pendingQuotations = [],
}) => {
  const [linkedQuotationId, setLinkedQuotationId] = useState<string>('');
  const [linkedQuotationMeta, setLinkedQuotationMeta] = useState<{
    quotationNumber: string;
    supplierName: string;
    proformaNumber: string;
    awardReason?: string | null;
    winningSupplierId?: string | null;
  } | null>(null);
  const [inheritedDocInfo, setInheritedDocInfo] = useState<{
    quotationId: string;
    proformaId: string;
    fileName: string;
  } | null>(null);
  const [orderNumber, setOrderNumber] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [supplierCountry, setSupplierCountry] = useState('CN');
  const [supplierTaxId, setSupplierTaxId] = useState('');
  const [supplierAddress, setSupplierAddress] = useState('');
  const [supplierCondition, setSupplierCondition] = useState('FABRICANTE');
  const [isRelated, setIsRelated] = useState(false);
  const [supplierEmail, setSupplierEmail] = useState('');
  const [supplierPhone, setSupplierPhone] = useState('');
  const [catalogo, setCatalogo] = useState<InventoryBalance[]>([]);
  const [incoterm, setIncoterm] = useState('FOB');
  const [incoterms, setIncoterms] = useState<string[]>([]);
  useEffect(() => {
    const consulta = masterDataApi.getIncoterms?.();
    if (!consulta) return;
    consulta
      .then((data) => setIncoterms(data.filter((i) => i.is_active).map((i) => i.code)))
      .catch(() => setIncoterms([]));
  }, []);
  const [currencyCode, setCurrencyCode] = useState('USD');
  const [transportMode, setTransportMode] = useState('MARITIMO');
  const [portOfOrigin, setPortOfOrigin] = useState('');
  const [portOfDestination, setPortOfDestination] = useState('PUERTO DEL CALLAO (MARÍTIMO)');
  const [estimatedFreightText, setEstimatedFreightText] = useState('');
  const [estimatedInsuranceText, setEstimatedInsuranceText] = useState('');
  const [proformaNumber, setProformaNumber] = useState('');
  const [documentUrl, setDocumentUrl] = useState('');
  const [documentFileName, setDocumentFileName] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<OrderItemRow[]>([
    { productCode: '', description: '', hsCode: '', quantity: 10, quantityText: '10', unitPriceFob: 0, unitPriceFobText: '' },
  ]);
  const isLinkedToQuotation = Boolean(linkedQuotationId);

  const [registeredSuppliers, setRegisteredSuppliers] = useState<BusinessPartnerRecord[]>([]);
  const [selectedPartnerId, setSelectedPartnerId] = useState<string>('MANUAL');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [registeredCurrencies, setRegisteredCurrencies] = useState<string[]>(['USD', 'EUR', 'PEN', 'CNY', 'GBP', 'JPY']);
  const [partnerBankInfo, setPartnerBankInfo] = useState<{ swift?: string; iban?: string; bank_name?: string } | null>(null);
  const [dbCountries, setDbCountries] = useState<CountryRecord[]>([]);
  const [dbPorts, setDbPorts] = useState<PortRecord[]>([]);
  const [isCustomOriginPort, setIsCustomOriginPort] = useState(false);
  const [isCustomDestPort, setIsCustomDestPort] = useState(false);
  const [activeTab, setActiveTab] = useState<'LOGISTICS' | 'ITEMS'>('LOGISTICS');
  const [isCompactTabs, setIsCompactTabs] = useState<boolean>(true);
  const [isReadingFile, setIsReadingFile] = useState(false);
  const firstFieldRef = useRef<HTMLInputElement | null>(null);

  // Autofocus al abrir el modal
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        firstFieldRef.current?.focus();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // Cargar catálogo de proveedores registrados, monedas, países y puertos de la BD
  useEffect(() => {
    if (!isOpen) return;
    void inventoryApi.getStockBalances()
      .then((data) => setCatalogo(data.balances ?? []))
      .catch(() => setCatalogo([]));
  }, [isOpen]);

  const activeForeignCountries = useMemo(() => {
    return dbCountries.filter((c) => {
      const code = (c.code || '').trim().toUpperCase();
      const status = (c.status || 'ACTIVE').trim().toUpperCase();
      return code && code !== 'PE' && (status === 'ACTIVE' || status === 'ACTIVO');
    });
  }, [dbCountries]);
  const activeOriginPorts = useMemo(() => {
    const filtered = dbPorts.filter((p) => {
      const status = (p.status || 'ACTIVE').trim().toUpperCase();
      const type = (p.type || '').trim().toUpperCase();
      return (
        (status === 'ACTIVE' || status === 'ACTIVO') &&
        ['ORIGIN', 'ORIGEN', 'BOTH', 'AMBOS'].includes(type)
      );
    });
    const foreign = filtered.filter((p) => (p.country_code || '').trim().toUpperCase() !== 'PE');
    return foreign.length > 0 ? foreign : filtered;
  }, [dbPorts]);

  const activeDestPorts = useMemo(() => {
    return dbPorts.filter((p) => {
      const status = (p.status || 'ACTIVE').trim().toUpperCase();
      const type = (p.type || '').trim().toUpperCase();
      return (
        (status === 'ACTIVE' || status === 'ACTIVO') &&
        ['DESTINATION', 'DESTINO', 'BOTH', 'AMBOS'].includes(type)
      );
    });
  }, [dbPorts]);

  const loadPartnerBank = (partnerId: string) => {
    masterDataApi
      .getPartner(partnerId)
      .then((detail) => {
        if (detail.bank_accounts && detail.bank_accounts.length > 0) {
          const defBank = detail.bank_accounts.find((b) => b.is_default) || detail.bank_accounts[0];
          setPartnerBankInfo({
            swift: defBank.swift || undefined,
            iban: defBank.iban || defBank.account_number || undefined,
            bank_name: defBank.bank_name,
          });
        } else {
          setPartnerBankInfo(null);
        }
      })
      .catch(() => setPartnerBankInfo(null));
  };

  const applyQuotationPrefill = (q: ImportQuotationRecord | null) => {
    setErrorMessage(null);
    if (!q) {
      setLinkedQuotationId('');
      setLinkedQuotationMeta(null);
      setInheritedDocInfo(null);
      setSelectedPartnerId('MANUAL');
      setPartnerBankInfo(null);
      setOrderNumber('');
      setSupplierName('');
      setSupplierCountry('CN');
      setSupplierTaxId('');
      setSupplierAddress('');
      setSupplierEmail('');
      setSupplierPhone('');
      setIncoterm('FOB');
      setCurrencyCode('USD');
      setTransportMode('MARITIMO');
      setPortOfOrigin('');
      setIsCustomOriginPort(false);
      setIsCustomDestPort(false);
      setEstimatedFreightText('');
      setEstimatedInsuranceText('');
      setProformaNumber('');
      setDocumentUrl('');
      setDocumentFileName('');
      setNotes('');
      setItems([
        { productCode: '', description: '', hsCode: '', quantity: 10, quantityText: '10', unitPriceFob: 0, unitPriceFobText: '' },
      ]);
      return;
    }

    const winner =
      q.proformas.find((p) => p.status === 'GANADORA' || p.id === q.awardedProformaId) ||
      q.proformas[0];
    if (!winner) return;

    setLinkedQuotationId(q.id);
    setLinkedQuotationMeta({
      quotationNumber: q.quotationNumber,
      supplierName: winner.supplierName,
      proformaNumber: winner.proformaNumber,
      awardReason: q.awardReason,
      winningSupplierId: winner.supplierId,
    });
    setOrderNumber('');
    setSupplierName(winner.supplierName || '');
    setSupplierCountry((winner.supplierCountry || 'CN').toUpperCase());
    setSupplierEmail(winner.supplierEmail || '');
    setSupplierPhone(winner.supplierPhone || '');

    if (winner.supplierId) {
      const matched = registeredSuppliers.find((s) => s.id === winner.supplierId);
      if (matched) {
        setSelectedPartnerId(matched.id);
        setSupplierTaxId(matched.doc_number || '');
        setSupplierAddress(matched.address || '');
        if (matched.email) setSupplierEmail(matched.email);
        if (matched.phone) setSupplierPhone(matched.phone);
        loadPartnerBank(matched.id);
      } else {
        setSelectedPartnerId(winner.supplierId);
      }
    } else {
      setSelectedPartnerId('MANUAL');
      setPartnerBankInfo(null);
    }

    setIncoterm((winner.incoterm || q.targetIncoterm || 'FOB').toUpperCase());
    setCurrencyCode((winner.currencyCode || q.targetCurrency || 'USD').toUpperCase());

    const rawPort = (winner.originPort || '').trim();
    const isAir = /AEREO|AÉREO|AIR|LIM/i.test(rawPort);
    setTransportMode(isAir ? 'AEREO' : 'MARITIMO');
    if (rawPort) {
      const matchedOrigin = activeOriginPorts.find(
        (p) =>
          p.name.toUpperCase() === rawPort.toUpperCase() ||
          p.code.toUpperCase() === rawPort.toUpperCase(),
      );
      if (matchedOrigin) {
        setPortOfOrigin(matchedOrigin.name.toUpperCase());
        setIsCustomOriginPort(false);
      } else {
        setPortOfOrigin(rawPort.toUpperCase());
        setIsCustomOriginPort(activeOriginPorts.length > 0);
      }
    } else {
      setPortOfOrigin('');
      setIsCustomOriginPort(false);
    }

    setEstimatedFreightText(winner.estimatedFreight > 0 ? String(winner.estimatedFreight) : '');
    setEstimatedInsuranceText(winner.estimatedInsurance > 0 ? String(winner.estimatedInsurance) : '');
    setProformaNumber(winner.proformaNumber || '');

    const combinedNotes = [
      winner.notes?.trim(),
      q.awardReason ? `Sustento elección: ${q.awardReason.trim()}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
    setNotes(combinedNotes.slice(0, 300));

    if (winner.hasDocument || winner.documentName) {
      const fileName = winner.documentName || `Proforma_${winner.proformaNumber}.pdf`;
      setDocumentUrl(`/customs/quotations/${q.id}/proformas/${winner.id}/document`);
      setDocumentFileName(fileName);
      setInheritedDocInfo({ quotationId: q.id, proformaId: winner.id, fileName });
    } else {
      setDocumentUrl('');
      setDocumentFileName('');
      setInheritedDocInfo(null);
    }

    const mappedItems: OrderItemRow[] = (winner.items || []).map((it) => {
      const qty = Number(it.quantity) || 1;
      const price = Number(it.unitPrice) || 0;
      return {
        productCode: it.sku || '',
        description: it.description,
        hsCode: it.hsCode || '',
        quantity: qty,
        quantityText: String(qty),
        unitPriceFob: price,
        unitPriceFobText: price > 0 ? String(price) : '',
      };
    });
    setItems(
      mappedItems.length > 0
        ? mappedItems
        : [{ productCode: '', description: '', hsCode: '', quantity: 1, quantityText: '1', unitPriceFob: 0, unitPriceFobText: '' }],
    );
  };

  useEffect(() => {
    if (isOpen) {
      applyQuotationPrefill(initialQuotation);

      masterDataApi
        .getPartners({ role: 'PROVEEDOR' })
        .then((data) => setRegisteredSuppliers(data || []))
        .catch(() => setRegisteredSuppliers([]));

      masterDataApi
        .getCurrencies?.()
        ?.then((currs) => {
          if (currs && currs.length > 0) {
            setRegisteredCurrencies(currs.filter((c) => c.is_active).map((c) => c.code));
          }
        })
        .catch(() => {});

      masterDataApi
        .getCountries?.()
        ?.then((data) => setDbCountries(data || []))
        .catch(() => {});

      masterDataApi
        .getPorts?.()
        ?.then((data) => setDbPorts(data || []))
        .catch(() => {});
    }
  }, [isOpen, initialQuotation]);

  // Sincronizar ficha del proveedor y puerto cuando los catálogos terminan de cargar
  useEffect(() => {
    if (!isOpen || !linkedQuotationMeta) return;
    if (registeredSuppliers.length > 0) {
      const matched =
        (linkedQuotationMeta.winningSupplierId &&
          registeredSuppliers.find((s) => s.id === linkedQuotationMeta.winningSupplierId)) ||
        registeredSuppliers.find(
          (s) => s.legal_name.trim().toLowerCase() === linkedQuotationMeta.supplierName.trim().toLowerCase(),
        );
      if (matched) {
        setSelectedPartnerId(matched.id);
        setSupplierTaxId((prev) => prev || matched.doc_number || '');
        setSupplierAddress((prev) => prev || matched.address || '');
        setSupplierEmail((prev) => prev || matched.email || '');
        setSupplierPhone((prev) => prev || matched.phone || '');
        loadPartnerBank(matched.id);
      }
    }
  }, [isOpen, linkedQuotationMeta, registeredSuppliers]);

  useEffect(() => {
    if (!isOpen || activeOriginPorts.length === 0) return;
    if (!portOfOrigin) {
      setPortOfOrigin(activeOriginPorts[0].name.toUpperCase());
      setIsCustomOriginPort(false);
    } else if (
      isCustomOriginPort &&
      activeOriginPorts.some((p) => p.name.toUpperCase() === portOfOrigin.toUpperCase())
    ) {
      setIsCustomOriginPort(false);
    }
  }, [isOpen, activeOriginPorts, portOfOrigin, isCustomOriginPort]);

  useEffect(() => {
    if (!isOpen || activeDestPorts.length === 0) return;
    if (!activeDestPorts.some((p) => p.name.toUpperCase() === portOfDestination.toUpperCase())) {
      const callao = activeDestPorts.find((p) => p.code === 'PECLL') || activeDestPorts[0];
      if (callao && !isCustomDestPort) {
        setPortOfDestination(callao.name.toUpperCase());
      }
    }
  }, [isOpen, activeDestPorts, portOfDestination, isCustomDestPort]);

  const handleSelectPartner = (partnerId: string) => {
    setSelectedPartnerId(partnerId);
    if (partnerId === 'MANUAL') {
      setPartnerBankInfo(null);
      return;
    }
    const found = registeredSuppliers.find((p) => p.id === partnerId);
    if (found) {
      setSupplierName(found.legal_name);
      setSupplierCountry(found.country_code || 'CN');
      setSupplierTaxId(found.doc_number || '');
      setSupplierAddress(found.address || '');
      setSupplierEmail(found.email || '');
      setSupplierPhone(found.phone || '');
      if (found.currency_code) {
        setCurrencyCode(found.currency_code);
      }
      if (found.country_code && activeOriginPorts.length > 0) {
        const countryPort = activeOriginPorts.find((p) => p.country_code === found.country_code);
        if (countryPort) {
          setPortOfOrigin(countryPort.name.toUpperCase());
          setIsCustomOriginPort(false);
        }
      }
      loadPartnerBank(found.id);
    }
  };

  const estimatedFreightValue = parseNumericText(estimatedFreightText);
  const estimatedInsuranceValue = parseNumericText(estimatedInsuranceText);

  // Cálculos en vivo
  const totalFob = items.reduce(
    (acc, it) => acc + (Number(it.quantity) || 0) * (Number(it.unitPriceFob) || 0),
    0
  );
  const totalCif = totalFob + estimatedFreightValue + estimatedInsuranceValue;
  const hasHighLogisticRatio =
    totalFob > 0 &&
    (estimatedFreightValue > totalFob || estimatedInsuranceValue > totalFob * 0.5);

  const handleAddItem = (autoFocus = false) => {
    const nextIdx = items.length;
    setItems((prev) => [
      ...prev,
      { productCode: '', description: '', hsCode: '', quantity: 1, quantityText: '1', unitPriceFob: 0, unitPriceFobText: '' },
    ]);
    if (autoFocus) {
      setTimeout(() => {
        const nextElem =
          document.getElementById(`item-desc-${nextIdx}`) ||
          document.getElementById(`item-qty-${nextIdx}`);
        nextElem?.focus();
      }, 50);
    }
  };

  const handleRemoveItem = (index: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleItemChange = (index: number, field: keyof OrderItemRow, value: any) => {
    setItems((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const handleOrderItemNumericChange = (
    index: number,
    field: 'quantity' | 'unitPriceFob',
    raw: string,
  ) => {
    const isQuantity = field === 'quantity';
    const text = sanitizePositiveNumericString(raw, {
      maxIntegerDigits: 7,
      maxDecimals: 4,
      max: isQuantity ? CUSTOMS_NUMERIC_LIMITS.MAX_QUANTITY : CUSTOMS_NUMERIC_LIMITS.MAX_UNIT_PRICE,
    });
    setItems((prev) => {
      const updated = [...prev];
      updated[index] = {
        ...updated[index],
        [field]: parseNumericText(text),
        [isQuantity ? 'quantityText' : 'unitPriceFobText']: text,
      };
      return updated;
    });
  };

  const handleOpenInheritedDocument = async () => {
    if (!inheritedDocInfo) return;
    try {
      const blob = await importQuotationsApi.getProformaDocumentBlob(
        inheritedDocInfo.quotationId,
        inheritedDocInfo.proformaId,
      );
      const url = window.URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      window.setTimeout(() => window.URL.revokeObjectURL(url), 60_000);
    } catch {
      setErrorMessage('No se pudo abrir el documento adjunto de la cotización.');
    }
  };

  const handleLocalDocumentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedMimes = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!allowedMimes.includes(file.type)) {
      setErrorMessage('Formato de documento no válido. Solo se permiten PDF o imágenes (PNG, JPG, WEBP).');
      e.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage('El archivo adjunto excede el límite máximo permitido de 5 MB.');
      e.target.value = '';
      return;
    }

    setErrorMessage(null);
    setInheritedDocInfo(null);
    setIsReadingFile(true);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDocumentFileName(file.name);
        setDocumentUrl(reader.result);
      }
      setIsReadingFile(false);
    };
    reader.onerror = () => {
      setIsReadingFile(false);
      setErrorMessage('No se pudo leer el archivo seleccionado.');
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (isReadingFile) {
      setErrorMessage('Espera un momento a que termine de cargarse el archivo adjunto.');
      return;
    }

    const trimmedSupplier = supplierName.trim();
    if (trimmedSupplier.length < 3 || trimmedSupplier.length > 120) {
      setActiveTab('LOGISTICS');
      setErrorMessage('La razón social del proveedor debe tener entre 3 y 120 caracteres.');
      return;
    }

    const normalizedCountry = supplierCountry.trim().toUpperCase();
    if (!normalizedCountry || normalizedCountry === 'PE') {
      setActiveTab('LOGISTICS');
      setErrorMessage('El país de origen debe ser extranjero (distinto a PE).');
      return;
    }

    const normalizedTaxId = supplierTaxId.trim().toUpperCase();
    if (normalizedTaxId && !/^[A-Z0-9-]{5,30}$/.test(normalizedTaxId)) {
      setActiveTab('LOGISTICS');
      setErrorMessage('El Tax ID / TIN debe tener entre 5 y 30 caracteres alfanuméricos o guiones.');
      return;
    }

    const normalizedOrderNumber = orderNumber.trim().toUpperCase();
    if (normalizedOrderNumber && !/^[A-Z0-9/-]{3,30}$/.test(normalizedOrderNumber)) {
      setActiveTab('LOGISTICS');
      setErrorMessage('El N° OC debe tener entre 3 y 30 caracteres válidos (letras, números, - o /).');
      return;
    }

    const trimmedAddress = supplierAddress.trim();
    if (trimmedAddress && (trimmedAddress.length < 5 || trimmedAddress.length > 200)) {
      setActiveTab('LOGISTICS');
      setErrorMessage('El domicilio en el exterior debe tener entre 5 y 200 caracteres.');
      return;
    }

    const trimmedEmail = supplierEmail.trim();
    if (trimmedEmail && (trimmedEmail.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail))) {
      setActiveTab('LOGISTICS');
      setErrorMessage('El email de contacto comercial no tiene un formato válido.');
      return;
    }

    const trimmedPhone = supplierPhone.trim();
    if (trimmedPhone && !/^[+\d\s\-()]{7,25}$/.test(trimmedPhone)) {
      setActiveTab('LOGISTICS');
      setErrorMessage('El teléfono / WhatsApp debe tener entre 7 y 25 caracteres numéricos válidos.');
      return;
    }

    const normalizedOriginPort = portOfOrigin.trim().toUpperCase();
    const normalizedDestPort = portOfDestination.trim().toUpperCase();
    if (!normalizedOriginPort || normalizedOriginPort.length > 80) {
      setActiveTab('LOGISTICS');
      setErrorMessage('Debe indicar un puerto / aeropuerto de origen válido (máx. 80 caracteres).');
      return;
    }
    if (!normalizedDestPort || normalizedDestPort.length > 80) {
      setActiveTab('LOGISTICS');
      setErrorMessage('Debe indicar un puerto / aeropuerto de destino válido (máx. 80 caracteres).');
      return;
    }
    if (normalizedOriginPort === normalizedDestPort) {
      setActiveTab('LOGISTICS');
      setErrorMessage('El puerto de origen y el puerto de destino no pueden ser iguales.');
      return;
    }

    const airportPattern = /A[EÉ]REO|AEROPUERTO|AIRPORT|PELIM|AIJCH|JORGE\s+CHAVEZ/i;
    const maritimePattern =
      /MAR[IÍ]TIM|PUERTO\s+DEL\s+CALLAO|PECLL|PEPAI|PEMAT|PECHY|PAITA|MATARANI|CHANCAY|SHANGHAI|NINGBO|SHENZHEN|GUANGZHOU|LONG\s+BEACH|LOS\s+ANGELES|ROTTERDAM|HAMBURG|YOKOHAMA|BUSAN|KAOHSIUNG/i;

    if (
      transportMode === 'AEREO' &&
      ((maritimePattern.test(normalizedOriginPort) && !airportPattern.test(normalizedOriginPort)) ||
        (maritimePattern.test(normalizedDestPort) && !airportPattern.test(normalizedDestPort)))
    ) {
      setActiveTab('LOGISTICS');
      setErrorMessage('Incoherencia logística: el transporte Aéreo no puede asociarse a un puerto marítimo.');
      return;
    }
    if (
      transportMode === 'MARITIMO' &&
      (airportPattern.test(normalizedOriginPort) || airportPattern.test(normalizedDestPort))
    ) {
      setActiveTab('LOGISTICS');
      setErrorMessage('Incoherencia logística: el transporte Marítimo no puede asociarse a un aeropuerto.');
      return;
    }

    const normalizedProforma = proformaNumber.trim().toUpperCase();
    if (isLinkedToQuotation && !normalizedProforma) {
      setActiveTab('LOGISTICS');
      setErrorMessage('La orden vinculada a una cotización aceptada requiere el N° Proforma.');
      return;
    }
    if (normalizedProforma && !/^[A-Z0-9/-]{3,40}$/.test(normalizedProforma)) {
      setActiveTab('LOGISTICS');
      setErrorMessage('El N° Proforma debe tener entre 3 y 40 caracteres válidos (ej. PI-2026-99).');
      return;
    }

    if (notes.trim().length > 300) {
      setActiveTab('LOGISTICS');
      setErrorMessage('Las observaciones no deben superar los 300 caracteres.');
      return;
    }

    const trimmedDocUrl = documentUrl.trim();
    if (
      trimmedDocUrl &&
      !/^(https?:\/\/|\/customs\/|data:(application\/pdf|image\/(png|jpeg|jpg|webp));base64,)/i.test(trimmedDocUrl)
    ) {
      setActiveTab('LOGISTICS');
      setErrorMessage('El enlace del documento debe comenzar con https://, http:// o /customs/, o cargarse desde archivo local.');
      return;
    }

    const invalidItem = items.find(
      (it) =>
        !it.description.trim() ||
        it.quantity <= 0 ||
        it.quantity > CUSTOMS_NUMERIC_LIMITS.MAX_QUANTITY ||
        it.unitPriceFob < 0 ||
        it.unitPriceFob > CUSTOMS_NUMERIC_LIMITS.MAX_UNIT_PRICE,
    );
    if (invalidItem) {
      setErrorMessage('Todos los ítems deben tener descripción válida, cantidad > 0 y precios dentro de rango.');
      return;
    }

    const invalidHs = items.find((it) => {
      const clean = it.hsCode.replace(/[.\-\s]/g, '').trim();
      return Boolean(clean) && !/^\d{10}$/.test(clean);
    });
    if (invalidHs) {
      setErrorMessage('La partida arancelaria (SPN) debe tener exactamente 10 dígitos numéricos (ej. 3208100000).');
      return;
    }

    const payload: CreateImportOrderPayload = {
      orderNumber: normalizedOrderNumber || undefined,
      quotationId: linkedQuotationId || undefined,
      supplierId: selectedPartnerId !== 'MANUAL' ? selectedPartnerId : undefined,
      supplierName: trimmedSupplier,
      supplierCountry: normalizedCountry,
      supplierTaxId: normalizedTaxId || undefined,
      supplierAddress: trimmedAddress || undefined,
      supplierCondition,
      isRelated,
      supplierEmail: trimmedEmail || undefined,
      supplierPhone: trimmedPhone || undefined,
      incoterm,
      currencyCode,
      transportMode,
      portOfOrigin: normalizedOriginPort,
      portOfDestination: normalizedDestPort,
      estimatedFreight: Number(estimatedFreightValue.toFixed(2)),
      estimatedInsurance: Number(estimatedInsuranceValue.toFixed(2)),
      proformaNumber: normalizedProforma || undefined,
      documentUrl: trimmedDocUrl || undefined,
      documentFileName: documentFileName.trim() || undefined,
      notes: notes.trim() || undefined,
      responsible: 'Operador Comercio Exterior',
      items: items.map((it) => {
        const cleanHs = it.hsCode.replace(/[.\-\s]/g, '').trim();
        return {
          productCode: it.productCode.trim() || undefined,
          description: it.description.trim(),
          hsCode: cleanHs || undefined,
          quantity: Number(it.quantity),
          unitPriceFob: Number(it.unitPriceFob),
        };
      }),
    };

    setIsSubmitting(true);
    try {
      const created = await importOrdersApi.createOrder(payload);
      onSuccess(created);
      onClose();
    } catch (err: any) {
      setErrorMessage(
        err.response?.data?.message || err.message || 'Error al registrar el pedido al exterior.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-6xl w-full max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Ship className="h-5 w-5 text-primary" />
            Registrar Pedido al Exterior (Orden Internacional)
          </DialogTitle>
          <p className="text-xs text-muted-foreground">
            Registro de pedido de compra al exterior conforme a Incoterms 2020 y normativa de Valoración Aduanera SUNAT.
          </p>
        </DialogHeader>

        {errorMessage && (
          <Alert variant="destructive" className="py-2">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription className="text-xs">{errorMessage}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Selector / banner de Oferta Aceptada (Apartado 1) */}
          {(pendingQuotations.length > 0 || linkedQuotationMeta) && (
            <div className="p-3 rounded-lg border border-emerald-500/35 bg-emerald-500/5 space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-semibold">
                  <Handshake className="h-4 w-4 shrink-0" />
                  <span>
                    {linkedQuotationMeta
                      ? `Precargado desde Cotización ${linkedQuotationMeta.quotationNumber} (${linkedQuotationMeta.supplierName} · Proforma ${linkedQuotationMeta.proformaNumber})`
                      : 'Hay ofertas aceptadas en el Apartado 1 pendientes de registrar pedido'}
                  </span>
                </div>
                {pendingQuotations.length > 0 && (
                  <select
                    aria-label="Seleccionar oferta aceptada del Apartado 1"
                    value={linkedQuotationId}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!val) {
                        applyQuotationPrefill(null);
                      } else {
                        const found = pendingQuotations.find((q) => q.id === val) ?? null;
                        applyQuotationPrefill(found);
                      }
                    }}
                    className="h-8 text-xs bg-background border rounded-md px-2 font-medium max-w-xs"
                  >
                    <option value="">-- Pedido manual (sin cotización) --</option>
                    {pendingQuotations.map((q) => {
                      const win = q.proformas.find((p) => p.status === 'GANADORA' || p.id === q.awardedProformaId);
                      return (
                        <option key={q.id} value={q.id}>
                          {q.quotationNumber} · {win?.supplierName || q.title} ({win?.proformaNumber || 'PI'})
                        </option>
                      );
                    })}
                  </select>
                )}
              </div>
              {linkedQuotationMeta?.awardReason && (
                <p className="text-[11px] text-muted-foreground">
                  <strong className="text-foreground">Motivo de elección (Apartado 1):</strong> {linkedQuotationMeta.awardReason}
                </p>
              )}
            </div>
          )}

          {/* Selector de modo de visualización y pestañas (optimización para laptops) */}
          <div className="flex items-center justify-between border-b border-border/70 pb-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTab('LOGISTICS')}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-all flex items-center gap-1.5 ${
                  !isCompactTabs || activeTab === 'LOGISTICS'
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'bg-muted/70 text-muted-foreground hover:text-foreground'
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                1. Proveedor y Logística
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('ITEMS')}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-all flex items-center gap-1.5 ${
                  isCompactTabs && activeTab === 'ITEMS'
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'bg-muted/70 text-muted-foreground hover:text-foreground'
                }`}
              >
                <Ship className="h-3.5 w-3.5" />
                2. Mercancías y Precios ({items.length} {items.length === 1 ? 'ítem' : 'ítems'})
              </button>
            </div>
            <button
              type="button"
              onClick={() => setIsCompactTabs(!isCompactTabs)}
              className="text-[11px] text-muted-foreground hover:text-primary underline hidden sm:inline"
              title="Alternar entre modo por pestañas (ideal para laptops) o vista continua completa (monitores grandes)"
            >
              {isCompactTabs ? 'Vista continua (Monitores grandes)' : 'Modo pestañas (Laptop)'}
            </button>
          </div>

          {/* Bloque 1: Proveedor y Logística */}
          {(!isCompactTabs || activeTab === 'LOGISTICS') && (
            <div className="space-y-3">
          {/* Proveedor y Origen */}
          <div className="bg-muted/40 p-3.5 rounded-lg border space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-2">
              <h3 className="font-semibold text-foreground flex items-center gap-1.5 text-xs">
                <Building2 className="h-4 w-4 text-primary" />
                Proveedor y Origen (Formato B SUNAT / Casillas 3.1 - 3.9)
              </h3>
              {registeredSuppliers.length > 0 && (
                <div className="flex items-center gap-2 text-[11px]">
                  <span className="text-muted-foreground">Cargar del Catálogo:</span>
                  <select
                    value={selectedPartnerId}
                    disabled={isLinkedToQuotation}
                    onChange={(e) => handleSelectPartner(e.target.value)}
                    className="h-7 text-xs bg-background border rounded px-2 font-medium disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    <option value="MANUAL">+ Escribir / Registrar nuevo</option>
                    {registeredSuppliers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.legal_name} ({p.country_code} - {p.doc_number || 'S/N'})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Fila 1: Razón Social, Tax ID, País, N° OC */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-5">
                <label className="font-medium text-muted-foreground uppercase text-[10px]">
                  Proveedor Extranjero (Razón Social) *
                </label>
                <Input
                  ref={firstFieldRef}
                  placeholder="ej: SHENZHEN TECH ELECTRONICS CO., LTD."
                  value={supplierName}
                  maxLength={120}
                  readOnly={isLinkedToQuotation}
                  onChange={(e) => setSupplierName(e.target.value)}
                  className={`mt-1 h-8 text-xs uppercase font-medium ${isLinkedToQuotation ? 'bg-muted/70 text-muted-foreground' : ''}`}
                  required
                />
              </div>

              <div className="sm:col-span-3">
                <label className="font-medium text-muted-foreground uppercase text-[10px]">
                  Tax ID / TIN Exterior
                </label>
                <Input
                  placeholder="ej: USCI-91440300MA5"
                  value={supplierTaxId}
                  maxLength={30}
                  onChange={(e) => setSupplierTaxId(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))}
                  className="mt-1 h-8 text-xs uppercase font-mono"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="font-medium text-muted-foreground uppercase text-[10px]">
                  País de Origen *
                </label>
                <select
                  value={supplierCountry}
                  disabled={isLinkedToQuotation}
                  onChange={(e) => setSupplierCountry(e.target.value)}
                  className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs mt-1 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {activeForeignCountries.length > 0 ? (
                    activeForeignCountries.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name} ({c.code})
                      </option>
                    ))
                  ) : (
                    <>
                      <option value="CN">China (CN)</option>
                      <option value="US">Estados Unidos (US)</option>
                      <option value="DE">Alemania (DE)</option>
                      <option value="JP">Japón (JP)</option>
                      <option value="KR">Corea del Sur (KR)</option>
                      <option value="BR">Brasil (BR)</option>
                      <option value="IT">Italia (IT)</option>
                      <option value="ES">España (ES)</option>
                      <option value="MX">México (MX)</option>
                      <option value="IN">India (IN)</option>
                    </>
                  )}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="font-medium text-muted-foreground uppercase text-[10px]">
                  N° OC (Opcional)
                </label>
                <Input
                  placeholder="Auto-correlativo"
                  value={orderNumber}
                  maxLength={30}
                  onChange={(e) => setOrderNumber(e.target.value.toUpperCase().replace(/[^A-Z0-9/-]/g, ''))}
                  className="mt-1 h-8 text-xs uppercase font-mono"
                />
              </div>
            </div>

            {/* Fila 2: Dirección en el exterior, Condición SUNAT, Vinculación Económica OMC */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-1">
              <div className="sm:col-span-5">
                <label className="font-medium text-muted-foreground uppercase text-[10px] flex items-center gap-1">
                  <MapPin className="h-3 w-3 text-muted-foreground" />
                  Domicilio / Ciudad en el Exterior
                </label>
                <Input
                  placeholder="ej: High-Tech Industrial Park, Nanshan, Shenzhen"
                  value={supplierAddress}
                  maxLength={200}
                  onChange={(e) => setSupplierAddress(e.target.value)}
                  className="mt-1 h-8 text-xs"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="font-medium text-muted-foreground uppercase text-[10px]">
                  Condición Proveedor (Casilla 3.2)
                </label>
                <select
                  value={supplierCondition}
                  onChange={(e) => setSupplierCondition(e.target.value)}
                  className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs mt-1 font-medium"
                >
                  <option value="FABRICANTE">Fabricante / Productor</option>
                  <option value="DISTRIBUIDOR">Distribuidor Oficial</option>
                  <option value="COMERCIANTE">Comerciante / Dealer</option>
                  <option value="BROKER">Intermediario / Broker</option>
                </select>
              </div>

              <div className="sm:col-span-4">
                <label className="font-medium text-muted-foreground uppercase text-[10px] flex items-center gap-1">
                  <ShieldAlert className="h-3 w-3 text-amber-500" />
                  Vinculación Económica (Art. 24 OMC)
                </label>
                <select
                  value={isRelated ? 'SI' : 'NO'}
                  onChange={(e) => setIsRelated(e.target.value === 'SI')}
                  className={`w-full h-8 rounded-md border border-input px-2 text-xs mt-1 font-medium ${
                    isRelated ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400 font-bold' : 'bg-background'
                  }`}
                >
                  <option value="NO">No Vinculado (Partes Independientes)</option>
                  <option value="SI">Sí Vinculado (Filial / Matriz / Control)</option>
                </select>
              </div>
            </div>

            {/* Fila 3: Contacto (Email, Teléfono) y Banco Internacional */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-1">
              <div className="sm:col-span-4">
                <label className="font-medium text-muted-foreground uppercase text-[10px] flex items-center gap-1">
                  <Mail className="h-3 w-3 text-muted-foreground" />
                  Email de Contacto Comercial
                </label>
                <Input
                  type="email"
                  placeholder="sales@shenzhen-tech.cn"
                  value={supplierEmail}
                  maxLength={120}
                  onChange={(e) => setSupplierEmail(e.target.value)}
                  className="mt-1 h-8 text-xs font-mono"
                />
              </div>

              <div className="sm:col-span-4">
                <label className="font-medium text-muted-foreground uppercase text-[10px] flex items-center gap-1">
                  <Phone className="h-3 w-3 text-muted-foreground" />
                  Teléfono / WhatsApp
                </label>
                <Input
                  placeholder="+86 755 8888 9999"
                  value={supplierPhone}
                  maxLength={25}
                  onChange={(e) => setSupplierPhone(e.target.value.replace(/[^+\d\s\-()]/g, ''))}
                  className="mt-1 h-8 text-xs font-mono"
                />
              </div>

              <div className="sm:col-span-4">
                <label className="font-medium text-muted-foreground uppercase text-[10px] flex items-center gap-1">
                  <Building2 className="h-3 w-3 text-emerald-500" />
                  Banco Exterior (SWIFT / IBAN)
                </label>
                <div className="mt-1 h-8 px-2 rounded-md border bg-muted/60 flex items-center text-[11px] font-mono truncate">
                  {partnerBankInfo ? (
                    <span className="text-emerald-500 font-semibold truncate" title={`${partnerBankInfo.bank_name} - SWIFT: ${partnerBankInfo.swift}`}>
                      SWIFT: {partnerBankInfo.swift || 'N/A'} · {partnerBankInfo.iban || ''}
                    </span>
                  ) : (
                    <span className="text-muted-foreground italic">Giro bancario directo</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Negociación & Logística */}
          <div className="bg-muted/40 p-3.5 rounded-lg border space-y-2">
            <h3 className="font-semibold text-foreground flex items-center gap-1.5 text-xs">
              <Anchor className="h-4 w-4 text-primary" />
              Términos de Negociación (Incoterms 2020) y Flete
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <div>
                <label className="font-medium text-muted-foreground uppercase text-[10px]">Incoterm *</label>
                <select
                  value={incoterm}
                  disabled={isLinkedToQuotation}
                  onChange={(e) => setIncoterm(e.target.value)}
                  className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs mt-1 font-semibold disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {(incoterms.length > 0 ? incoterms : [incoterm]).map((inc) => (
                    <option key={inc} value={inc}>
                      {inc} 2020
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-medium text-muted-foreground uppercase text-[10px]">Moneda *</label>
                <select
                  value={currencyCode}
                  disabled={isLinkedToQuotation}
                  onChange={(e) => setCurrencyCode(e.target.value)}
                  className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs mt-1 font-mono font-semibold disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {registeredCurrencies.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-medium text-muted-foreground uppercase text-[10px]">Transporte *</label>
                <select
                  value={transportMode}
                  onChange={(e) => setTransportMode(e.target.value)}
                  className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs mt-1"
                >
                  <option value="MARITIMO">Marítimo</option>
                  <option value="AEREO">Aéreo</option>
                  <option value="TERRESTRE">Terrestre</option>
                </select>
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label className="font-medium text-muted-foreground uppercase text-[10px]">Puerto Origen</label>
                  <button
                    type="button"
                    onClick={() => setIsCustomOriginPort(!isCustomOriginPort)}
                    className="text-[9px] text-primary hover:underline font-mono"
                  >
                    {isCustomOriginPort ? 'Ver lista' : 'Escribir manual'}
                  </button>
                </div>
                {isCustomOriginPort ? (
                  <Input
                    placeholder="ej: SHANGHAI, NINGBO"
                    value={portOfOrigin}
                    maxLength={80}
                    onChange={(e) => setPortOfOrigin(e.target.value.toUpperCase())}
                    className="mt-1 h-8 text-xs uppercase"
                  />
                ) : (
                  <select
                    value={portOfOrigin}
                    onChange={(e) => {
                      if (e.target.value === '__CUSTOM__') {
                        setIsCustomOriginPort(true);
                      } else {
                        setPortOfOrigin(e.target.value);
                      }
                    }}
                    className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs mt-1 font-medium"
                  >
                    <option value="">Seleccione puerto origen...</option>
                    {activeOriginPorts.map((p) => (
                        <option key={p.code} value={p.name.toUpperCase()}>
                          {p.name} ({p.country_code} - {p.code})
                        </option>
                      ))}
                    <option value="__CUSTOM__">+ Otro (Escribir nombre manual)...</option>
                  </select>
                )}
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label className="font-medium text-muted-foreground uppercase text-[10px]">Puerto Destino</label>
                  <button
                    type="button"
                    onClick={() => setIsCustomDestPort(!isCustomDestPort)}
                    className="text-[9px] text-primary hover:underline font-mono"
                  >
                    {isCustomDestPort ? 'Ver lista' : 'Escribir manual'}
                  </button>
                </div>
                {isCustomDestPort ? (
                  <Input
                    placeholder="ej: CALLAO, PAITA, CHANCAY"
                    value={portOfDestination}
                    maxLength={80}
                    onChange={(e) => setPortOfDestination(e.target.value.toUpperCase())}
                    className="mt-1 h-8 text-xs uppercase"
                  />
                ) : (
                  <select
                    value={portOfDestination}
                    onChange={(e) => {
                      if (e.target.value === '__CUSTOM__') {
                        setIsCustomDestPort(true);
                      } else {
                        setPortOfDestination(e.target.value);
                      }
                    }}
                    className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs mt-1 font-medium"
                  >
                    {activeDestPorts.map((p) => (
                        <option key={p.code} value={p.name.toUpperCase()}>
                          {p.name} ({p.country_code} - {p.code})
                        </option>
                      ))}
                    <option value="__CUSTOM__">+ Otro (Escribir nombre manual)...</option>
                  </select>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1">
              <div>
                <label className="font-medium text-muted-foreground uppercase text-[10px]">Flete Estimado ({currencyCode})</label>
                <Input
                  type="text"
                  inputMode="decimal"
                  aria-label="Flete estimado orden"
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
                  className="mt-1 h-8 text-xs font-mono text-right"
                />
              </div>
              <div>
                <label className="font-medium text-muted-foreground uppercase text-[10px]">Seguro Estimado ({currencyCode})</label>
                <Input
                  type="text"
                  inputMode="decimal"
                  aria-label="Seguro estimado orden"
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
                  className="mt-1 h-8 text-xs font-mono text-right"
                />
              </div>
              <div>
                <label className="font-medium text-muted-foreground uppercase text-[10px]">
                  N° Proforma {isLinkedToQuotation ? '*' : ''}
                </label>
                <Input
                  placeholder="ej: PI-2026-99"
                  value={proformaNumber}
                  maxLength={40}
                  readOnly={isLinkedToQuotation}
                  onChange={(e) => setProformaNumber(e.target.value.toUpperCase().replace(/[^A-Z0-9/-]/g, ''))}
                  className={`mt-1 h-8 text-xs uppercase font-mono ${isLinkedToQuotation ? 'bg-muted/70 text-muted-foreground' : ''}`}
                />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label className="font-medium text-muted-foreground uppercase text-[10px]">Observaciones</label>
                  <span className="text-[10px] font-mono text-muted-foreground">{notes.length}/300</span>
                </div>
                <Input
                  placeholder="Términos de entrega, notas..."
                  value={notes}
                  maxLength={300}
                  onChange={(e) => setNotes(e.target.value.slice(0, 300))}
                  className="mt-1 h-8 text-xs"
                />
              </div>
            </div>

            {hasHighLogisticRatio && (
              <div className="flex items-center gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-700 dark:text-amber-300">
                <AlertCircle className="h-4 w-4 shrink-0 text-amber-500" />
                <span>
                  Advertencia financiera: el flete o seguro estimado resulta inusualmente alto respecto al valor FOB ({currencyCode} {totalFob.toFixed(2)}). Verifica el monto antes de registrar la orden.
                </span>
              </div>
            )}

            {/* Adjuntar Documento de Sustento / Proforma o Cotización */}
            <div className="p-2.5 rounded-lg border border-dashed border-sky-300 dark:border-sky-800 bg-sky-50/50 dark:bg-sky-950/20 mt-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-1.5">
                <span className="text-[11px] font-semibold text-sky-800 dark:text-sky-300 flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5 text-sky-600" />
                  Adjuntar Documento / Sustento (Proforma, Cotización o Pedido Exterior)
                </span>
                {inheritedDocInfo ? (
                  <button
                    type="button"
                    onClick={() => void handleOpenInheritedDocument()}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                  >
                    <Paperclip className="h-3 w-3" />
                    Heredado de Apartado 1: {inheritedDocInfo.fileName} <ExternalLink className="h-3 w-3" />
                  </button>
                ) : (
                  <span className="text-[10px] text-muted-foreground">PDF, PNG, JPG o WEBP (máx. 5 MB) o URL HTTPS</span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <div className="sm:col-span-8">
                  <Input
                    placeholder={
                      documentUrl.startsWith('data:')
                        ? 'Archivo local adjunto listo para registrar (puedes reemplazarlo con URL o nuevo archivo)'
                        : 'URL o enlace del documento (ej: https://.../proforma-001.pdf)'
                    }
                    value={documentUrl.startsWith('data:') ? '' : documentUrl}
                    maxLength={500}
                    onChange={(e) => {
                      setInheritedDocInfo(null);
                      setDocumentUrl(e.target.value);
                      if (!e.target.value) setDocumentFileName('');
                    }}
                    className="h-8 text-xs bg-background"
                  />
                </div>
                <div className="sm:col-span-4">
                  <input
                    type="file"
                    id="order-doc-file"
                    className="hidden"
                    accept=".pdf,.png,.jpg,.jpeg,.webp"
                    onChange={handleLocalDocumentChange}
                  />
                  <label
                    htmlFor="order-doc-file"
                    className="cursor-pointer h-8 px-3 rounded-md border border-input bg-background hover:bg-accent text-xs flex items-center justify-center gap-1.5 truncate"
                  >
                    <FileUp className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    <span className="truncate">
                      {isReadingFile ? 'Leyendo archivo...' : documentFileName || 'Seleccionar archivo local'}
                    </span>
                  </label>
                </div>
              </div>
            </div>
          </div>

          {isCompactTabs && (
            <div className="flex justify-end pt-1">
              <Button
                type="button"
                variant="default"
                size="sm"
                onClick={() => setActiveTab('ITEMS')}
                className="gap-1.5 text-xs font-semibold"
              >
                Continuar a Mercancías ➔
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Bloque 2: Mercancías y Precios */}
      {(!isCompactTabs || activeTab === 'ITEMS') && (
        <div className="space-y-2">
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2">
            <div className="flex items-center gap-2">
              {isCompactTabs && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setActiveTab('LOGISTICS')}
                  className="h-7 text-xs px-2 text-muted-foreground hover:text-foreground"
                >
                  ⬅ Volver a Proveedor
                </Button>
              )}
              <div>
                <h3 className="font-semibold text-foreground text-xs">
                  Mercancías y Precios Unitarios FOB ({items.length} {items.length === 1 ? 'ítem' : 'ítems'})
                </h3>
                {isLinkedToQuotation && (
                  <p className="text-[10px] text-muted-foreground">
                    Productos, cantidades y precios bloqueados según la oferta aceptada en el Apartado 1 (solo lectura).
                  </p>
                )}
              </div>
            </div>

            {!isLinkedToQuotation && (
            <div className="flex items-center gap-2">
              {/* SKU Quick Search Selector */}
              {catalogo.length > 0 && (
                <div className="relative flex items-center">
                  <Search className="absolute left-2 h-3 w-3 text-muted-foreground pointer-events-none" />
                  <input
                    list="catalog-quick-sku-list"
                    placeholder="Buscar SKU del catálogo…"
                    onChange={(e) => {
                      const val = e.target.value.trim();
                      const found = catalogo.find(
                        (c) => c.sku.toLowerCase() === val.toLowerCase() || `${c.sku} - ${c.description}`.toLowerCase() === val.toLowerCase()
                      );
                      if (found) {
                        const lastItem = items[items.length - 1];
                        const isLastEmpty = !lastItem.productCode && !lastItem.description && Number(lastItem.quantity) === 1 && Number(lastItem.unitPriceFob) === 0;
                        if (isLastEmpty) {
                          handleItemChange(items.length - 1, 'productCode', found.sku);
                          handleItemChange(items.length - 1, 'description', found.description);
                          handleItemChange(items.length - 1, 'hsCode', found.hsCode ?? '');
                        } else {
                          setItems((prev) => [
                            ...prev,
                            {
                              productCode: found.sku,
                              description: found.description,
                              hsCode: found.hsCode ?? '',
                              quantity: 1,
                              quantityText: '1',
                              unitPriceFob: 0,
                              unitPriceFobText: '',
                            },
                          ]);
                        }
                        e.target.value = '';
                        setTimeout(() => {
                          const targetIdx = isLastEmpty ? items.length - 1 : items.length;
                          document.getElementById(`item-fob-${targetIdx}`)?.focus();
                        }, 50);
                      }
                    }}
                    className="h-7 w-48 pl-7 pr-2 text-xs rounded-md border border-input bg-background font-mono placeholder:font-sans placeholder:text-muted-foreground"
                  />
                  <datalist id="catalog-quick-sku-list">
                    {catalogo.map((p) => (
                      <option key={`${p.warehouseCode}-${p.sku}`} value={p.sku}>
                        {p.sku} — {p.description}
                      </option>
                    ))}
                  </datalist>
                </div>
              )}

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleAddItem(true)}
                className="h-7 text-xs gap-1 font-medium"
              >
                <Plus className="h-3.5 w-3.5" />
                Agregar Fila
              </Button>
            </div>
            )}
          </div>

          <div className="border rounded-md overflow-x-auto bg-card">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b bg-muted/60 text-muted-foreground uppercase text-[10px]">
                  <th className="p-2 w-28">Código / SKU</th>
                  <th className="p-2">Descripción Arancelaria *</th>
                  <th className="p-2 w-32">Partida (SPN)</th>
                  <th className="p-2 w-24 text-right">Cantidad *</th>
                  <th className="p-2 w-28 text-right">P. Unit FOB *</th>
                  <th className="p-2 w-28 text-right">Total FOB</th>
                  {!isLinkedToQuotation && <th className="p-2 w-10 text-center"></th>}
                </tr>
              </thead>
              <tbody className="divide-y">
                {items.map((it, idx) => {
                  const lineFob = (Number(it.quantity) || 0) * (Number(it.unitPriceFob) || 0);
                  return (
                    <tr key={idx} className="hover:bg-muted/20">
                      <td className="p-2">
                        {isLinkedToQuotation ? (
                          <Input
                            value={it.productCode || 'S/N'}
                            readOnly
                            aria-label={`SKU ítem ${idx + 1}`}
                            className="h-7 text-xs font-mono bg-muted/40 text-muted-foreground cursor-not-allowed"
                          />
                        ) : (
                          <select
                            value={it.productCode}
                            onChange={(e) => {
                              const codigo = e.target.value;
                              const producto = catalogo.find((p) => p.sku === codigo);
                              handleItemChange(idx, 'productCode', codigo);
                              if (producto) {
                                handleItemChange(idx, 'description', producto.description);
                                handleItemChange(idx, 'hsCode', producto.hsCode ?? '');
                              }
                            }}
                            className="h-7 w-full rounded-md border border-input bg-background px-1 text-xs font-mono"
                          >
                            <option value="">Seleccionar SKU…</option>
                            {catalogo.map((p) => (
                              <option key={`${p.warehouseCode}-${p.sku}`} value={p.sku}>
                                {p.sku} — {p.description}
                              </option>
                            ))}
                          </select>
                        )}
                      </td>
                      <td className="p-2">
                        <Input
                          id={`item-desc-${idx}`}
                          placeholder="Descripción comercial y técnica..."
                          value={it.description}
                          readOnly={isLinkedToQuotation}
                          onChange={(e) => handleItemChange(idx, 'description', e.target.value)}
                          onKeyDown={(e) => {
                            if (!isLinkedToQuotation && e.key === 'Enter') {
                              e.preventDefault();
                              document.getElementById(`item-qty-${idx}`)?.focus();
                            }
                          }}
                          className={`h-7 text-xs ${isLinkedToQuotation ? 'bg-muted/40 text-muted-foreground cursor-not-allowed' : ''}`}
                          required
                        />
                      </td>
                      <td className="p-2">
                        <Input
                          placeholder="3208100000"
                          aria-label={`Partida SPN ítem ${idx + 1}`}
                          maxLength={13}
                          value={it.hsCode}
                          onChange={(e) =>
                            handleItemChange(idx, 'hsCode', e.target.value.replace(/[^\d.]/g, '').slice(0, 13))
                          }
                          className="h-7 text-xs font-mono"
                        />
                      </td>
                      <td className="p-2">
                        <Input
                          id={`item-qty-${idx}`}
                          type="text"
                          inputMode="decimal"
                          value={it.quantityText}
                          readOnly={isLinkedToQuotation}
                          onKeyDown={(e) => blockInvalidNumericKeys(e)}
                          onPaste={(e) => blockInvalidNumericPaste(e)}
                          onChange={(e) => handleOrderItemNumericChange(idx, 'quantity', e.target.value)}
                          onKeyDownCapture={(e) => {
                            if (!isLinkedToQuotation && e.key === 'Enter') {
                              e.preventDefault();
                              document.getElementById(`item-fob-${idx}`)?.focus();
                            }
                          }}
                          className={`h-7 text-xs text-right font-mono ${isLinkedToQuotation ? 'bg-muted/40 text-muted-foreground cursor-not-allowed' : ''}`}
                          required
                        />
                      </td>
                      <td className="p-2">
                        <Input
                          id={`item-fob-${idx}`}
                          type="text"
                          inputMode="decimal"
                          placeholder="0.00"
                          value={it.unitPriceFobText}
                          readOnly={isLinkedToQuotation}
                          onKeyDown={(e) => blockInvalidNumericKeys(e)}
                          onPaste={(e) => blockInvalidNumericPaste(e)}
                          onChange={(e) => handleOrderItemNumericChange(idx, 'unitPriceFob', e.target.value)}
                          onKeyDownCapture={(e) => {
                            if (!isLinkedToQuotation && e.key === 'Enter') {
                              e.preventDefault();
                              if (idx === items.length - 1) {
                                handleAddItem(true);
                              } else {
                                document.getElementById(`item-desc-${idx + 1}`)?.focus();
                              }
                            }
                          }}
                          className={`h-7 text-xs text-right font-mono font-medium ${isLinkedToQuotation ? 'bg-muted/40 text-muted-foreground cursor-not-allowed' : ''}`}
                          required
                        />
                      </td>
                      <td className="p-2 text-right font-mono font-bold">
                        {currencyCode} {lineFob.toFixed(2)}
                      </td>
                      {!isLinkedToQuotation && (
                        <td className="p-2 text-center">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleRemoveItem(idx)}
                            disabled={items.length <= 1}
                            className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                            title="Eliminar fila"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {!isLinkedToQuotation && (
            <div className="flex items-center justify-between text-[11px] text-muted-foreground px-1 pt-1">
              <span>
                💡 <b>Navegación ágil:</b> Presiona <kbd className="px-1 py-0.5 bg-muted rounded border font-mono text-[10px]">Enter</kbd> en el precio para crear una nueva fila automáticamente.
              </span>
              <span>
                Valores numéricos seleccionables al tabular/enfocar.
              </span>
            </div>
          )}
        </div>
      )}

          {/* Resumen Totalizador */}
          <div className="bg-muted p-3.5 rounded-lg border flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <div className="space-y-0.5 text-muted-foreground text-[11px]">
              <div>Total Ítems: <span className="font-bold text-foreground">{items.length}</span></div>
              <div>Moneda de la Operación: <span className="font-bold text-foreground">{currencyCode}</span></div>
            </div>

            <div className="flex items-center gap-4 text-right">
              <div>
                <span className="text-[10px] text-muted-foreground uppercase block">Total FOB</span>
                <span className="font-mono font-bold text-sm">
                  {currencyCode} {totalFob.toFixed(2)}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-muted-foreground uppercase block">Flete + Seguro</span>
                <span className="font-mono text-xs text-muted-foreground">
                  {currencyCode} {(estimatedFreightValue + estimatedInsuranceValue).toFixed(2)}
                </span>
              </div>
              <div className="pl-3 border-l">
                <span className="text-[10px] text-primary uppercase font-bold block">Valor CIF Estimado</span>
                <span className="font-mono font-extrabold text-base text-primary">
                  {currencyCode} {totalCif.toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting} className="gap-1.5 bg-primary">
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Registrando Pedido...
                </>
              ) : (
                <>
                  <Ship className="h-4 w-4" />
                  Registrar Pedido al Exterior
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
