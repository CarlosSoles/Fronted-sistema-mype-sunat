import React, { useEffect, useRef, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Upload, FileCheck2 } from 'lucide-react';
import {
  type AddDocumentPayload,
  type CustomsDocumentRecord,
  type CustomsDocumentType,
} from '../types';

interface AddDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: AddDocumentPayload) => Promise<unknown>;
  existingDocuments?: CustomsDocumentRecord[];
  defaultSupplierName?: string;
  defaultCarrierName?: string;
}

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'application/xml',
  'text/xml',
];
const DOC_NUMBER_REGEX = /^[A-Z0-9]+([-/][A-Z0-9]+)*$/;
const VUCE_DR_REGEX = /^[A-Z0-9]+(-[A-Z0-9]+)*$/;
const ISSUER_REGEX = /^[A-Za-z0-9ÁÉÍÓÚáéíóúÑñ\s.&/-]{3,100}$/;

const getLocalTodayInput = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const AddDocumentModal: React.FC<AddDocumentModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  existingDocuments = [],
  defaultSupplierName = '',
  defaultCarrierName = '',
}) => {
  const [docType, setDocType] = useState<CustomsDocumentType>('FAC');
  const [docNumber, setDocNumber] = useState('');
  const [issueDate, setIssueDate] = useState(getLocalTodayInput);
  const [issuer, setIssuer] = useState('');
  const [vuceDr, setVuceDr] = useState('');
  const [fileName, setFileName] = useState('');
  const [storageUrl, setStorageUrl] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const suggestIssuerForType = (type: CustomsDocumentType): string => {
    if (type === 'FAC' || type === 'CRO') return defaultSupplierName;
    if (type === 'TRA') return defaultCarrierName;
    return '';
  };

  useEffect(() => {
    if (isOpen) {
      setIssueDate(getLocalTodayInput());
      setErrorMessage('');
      setIssuer((prev) => prev || suggestIssuerForType(docType));
    }
  }, [isOpen, defaultSupplierName, defaultCarrierName]);

  const handleDocTypeChange = (nextType: CustomsDocumentType) => {
    const prevSuggestion = suggestIssuerForType(docType);
    setDocType(nextType);
    const nextSuggestion = suggestIssuerForType(nextType);
    if (!issuer.trim() || issuer.trim() === prevSuggestion.trim()) {
      setIssuer(nextSuggestion);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMessage('');
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size === 0) {
      setErrorMessage('El archivo seleccionado está vacío (0 bytes).');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setErrorMessage('El archivo supera el máximo permitido de 10 MB.');
      return;
    }
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const isAllowedExt = ['pdf', 'jpg', 'jpeg', 'png', 'xml'].includes(ext);
    if (file.type && !ALLOWED_MIME.includes(file.type) && !isAllowedExt) {
      setErrorMessage('Formato no admitido. Adjunta un archivo PDF, JPG, PNG o XML.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFileName(file.name);
        setStorageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const resetForm = () => {
    setDocNumber('');
    setIssuer('');
    setVuceDr('');
    setFileName('');
    setStorageUrl('');
    setIssueDate(getLocalTodayInput());
    setErrorMessage('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const normalizedNumber = docNumber.trim().toUpperCase();
    const normalizedIssuer = issuer.trim();
    const normalizedVuce = vuceDr.trim().toUpperCase();
    const todayLocal = getLocalTodayInput();

    if (!storageUrl.trim()) {
      setErrorMessage('Debes adjuntar el archivo PDF/imagen del documento para garantizar trazabilidad.');
      return;
    }
    if (
      normalizedNumber.length < 4 ||
      normalizedNumber.length > 40 ||
      !DOC_NUMBER_REGEX.test(normalizedNumber)
    ) {
      setErrorMessage(
        'El N° de Comprobante debe tener entre 4 y 40 caracteres alfanuméricos válidos (solo letras, números, - o /, sin espacios).'
      );
      return;
    }
    if (!issueDate) {
      setErrorMessage('La fecha de emisión es obligatoria.');
      return;
    }
    if (issueDate > todayLocal) {
      setErrorMessage('La fecha de emisión del documento no puede ser futura.');
      return;
    }
    if (
      normalizedIssuer.length < 3 ||
      normalizedIssuer.length > 100 ||
      !ISSUER_REGEX.test(normalizedIssuer)
    ) {
      setErrorMessage('El Emisor es obligatorio y debe tener entre 3 y 100 caracteres válidos.');
      return;
    }
    if (!/[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(normalizedIssuer)) {
      setErrorMessage('El Emisor debe incluir un nombre válido (no solo números o símbolos).');
      return;
    }
    if (
      docType === 'AUT' &&
      (normalizedVuce.length < 6 ||
        normalizedVuce.length > 40 ||
        !VUCE_DR_REGEX.test(normalizedVuce))
    ) {
      setErrorMessage(
        'Para resoluciones VUCE (AUT), ingresa un N° Resolutivo válido de 6 a 40 caracteres sin espacios.'
      );
      return;
    }

    const duplicate = existingDocuments.find(
      (d) =>
        String(d.document_type).toUpperCase() === docType &&
        String(d.document_number).trim().toUpperCase() === normalizedNumber
    );
    if (duplicate) {
      setErrorMessage(
        `El documento ${docType} N° '${normalizedNumber}' ya se encuentra adjunto en este expediente.`
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        document_type: docType,
        document_number: normalizedNumber,
        issue_date: issueDate,
        issuer_name: normalizedIssuer,
        storage_url: storageUrl,
        vuce_dr_number: normalizedVuce || undefined,
      });
      resetForm();
      onClose();
    } catch (err: any) {
      const apiMsg = err?.response?.data?.message;
      const normalized = Array.isArray(apiMsg) ? apiMsg.join('. ') : apiMsg;
      setErrorMessage(
        normalized ||
          (err instanceof Error ? err.message : 'No se pudo adjuntar el documento al expediente.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base font-bold">Adjuntar Documento Probatorio / VUCE</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3 py-2 text-xs" noValidate>
          {errorMessage && (
            <div className="p-2.5 rounded-md border border-red-500/40 bg-red-500/10 text-red-400 text-xs">
              {errorMessage}
            </div>
          )}

          <div>
            <label className="font-medium text-foreground block mb-1">Archivo del Documento *</label>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.xml"
              onChange={handleFileChange}
              className="hidden"
              aria-label="Seleccionar archivo del documento"
            />
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border border-dashed border-border hover:border-primary/60 rounded-lg p-3 text-center cursor-pointer transition-colors bg-muted/20"
            >
              {fileName ? (
                <div className="flex items-center justify-center gap-2 text-emerald-500 font-medium">
                  <FileCheck2 className="h-4 w-4 shrink-0" />
                  <span className="truncate">{fileName}</span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1 text-muted-foreground">
                  <Upload className="h-4 w-4" />
                  <span>Haz clic para subir PDF, XML, JPG o PNG (máx. 10 MB)</span>
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="font-medium text-foreground block mb-1">Tipo de Documento</label>
            <select
              value={docType}
              onChange={(e) => handleDocTypeChange(e.target.value as CustomsDocumentType)}
              aria-label="Tipo de Documento"
              className="w-full h-8 px-2 text-xs rounded-md border border-input bg-background"
            >
              <option value="FAC">Factura Comercial (FAC)</option>
              <option value="TRA">Documento de Transporte / BL (TRA)</option>
              <option value="SEG">Póliza de Seguro de Transporte (SEG)</option>
              <option value="CRO">Certificado de Origen TLC (CRO)</option>
              <option value="AUT">Autorización / Documento Resolutivo VUCE (AUT)</option>
              <option value="DAV">Declaración Andina del Valor (DAV)</option>
            </select>
          </div>

          <div>
            <label className="font-medium text-foreground block mb-1">
              Número de Comprobante / Trámite *
            </label>
            <Input
              value={docNumber}
              onChange={(e) => {
                const cleaned = e.target.value.toUpperCase().replace(/[^A-Z0-9-/]/g, '');
                setDocNumber(cleaned);
              }}
              placeholder="Ej. INV-2026-0891 o COSU6349123450"
              maxLength={40}
              aria-label="Número de Comprobante / Trámite"
              className="h-8 text-xs font-mono uppercase"
            />
            <p className="text-[10px] text-muted-foreground mt-0.5">
              4–40 caracteres (letras, números, - o / sin espacios).
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="font-medium text-foreground block mb-1">Fecha de Emisión *</label>
              <Input
                type="date"
                value={issueDate}
                max={getLocalTodayInput()}
                onChange={(e) => setIssueDate(e.target.value)}
                aria-label="Fecha de Emisión"
                className="h-8 text-xs"
              />
            </div>
            <div>
              <label className="font-medium text-foreground block mb-1">Emisor *</label>
              <Input
                value={issuer}
                onChange={(e) => setIssuer(e.target.value)}
                placeholder="Proveedor / Naviera / VUCE"
                maxLength={100}
                aria-label="Emisor"
                className="h-8 text-xs"
              />
            </div>
          </div>

          {docType === 'AUT' && (
            <div>
              <label className="font-medium text-foreground block mb-1">
                N° Documento Resolutivo VUCE (ej. MTC, DIGEMID) *
              </label>
              <Input
                value={vuceDr}
                onChange={(e) => {
                  const cleaned = e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '');
                  setVuceDr(cleaned);
                }}
                placeholder="DR-MTC-2026-008941"
                maxLength={40}
                aria-label="N° Documento Resolutivo VUCE"
                className="h-8 text-xs font-mono uppercase"
              />
            </div>
          )}

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" size="sm" disabled={isSubmitting}>
              {isSubmitting ? 'Guardando...' : 'Cargar Documento'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
