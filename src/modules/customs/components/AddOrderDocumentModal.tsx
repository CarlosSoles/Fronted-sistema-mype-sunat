import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button, Input } from '@/components/ui';
import { FileUp, ShieldCheck, UploadCloud, Paperclip, FileText, CheckCircle2, Loader2, Lock } from 'lucide-react';
import type { AddOrderDocumentPayload, ImportOrderRecord } from '../services/importOrdersApi';

interface AddOrderDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: ImportOrderRecord;
  onSuccess: () => void;
  onSubmit: (payload: AddOrderDocumentPayload) => Promise<void>;
  defaultStageIndex?: number;
  lockStage?: boolean;
}

const STAGE_OPTIONS = [
  { index: 0, name: 'Solicitud', defaultDoc: 'SOLICITUD', defaultLabel: 'Requerimiento Interno', allowedDocs: ['SOLICITUD', 'OTRO'] },
  { index: 1, name: 'Aprobación / OC', defaultDoc: 'ORDEN_COMPRA', defaultLabel: 'Orden de Compra', allowedDocs: ['ORDEN_COMPRA', 'OTRO'] },
  { index: 2, name: 'Proforma', defaultDoc: 'PROFORMA', defaultLabel: 'Factura Proforma', allowedDocs: ['PROFORMA', 'FACTURA_COMERCIAL', 'OTRO'] },
  { index: 3, name: 'Embarque', defaultDoc: 'BL_GUIA_AEREA', defaultLabel: 'B/L o Guía Aérea', allowedDocs: ['BL_GUIA_AEREA', 'FACTURA_COMERCIAL', 'CERTIFICADO_ORIGEN', 'OTRO'] },
  { index: 4, name: 'Tránsito', defaultDoc: 'POLIZA_SEGURO', defaultLabel: 'Póliza de Seguro / Packing List', allowedDocs: ['POLIZA_SEGURO', 'PACKING_LIST', 'CERTIFICADO_ORIGEN', 'OTRO'] },
  { index: 5, name: 'Arribo', defaultDoc: 'AVISO_LLEGADA', defaultLabel: 'Aviso de Llegada / Volante', allowedDocs: ['AVISO_LLEGADA', 'OTRO'] },
  { index: 6, name: 'Almacén Aduanero', defaultDoc: 'INGRESO_ALMACEN', defaultLabel: 'Tarja / Depósito Temporal', allowedDocs: ['INGRESO_ALMACEN', 'OTRO'] },
  { index: 7, name: 'DAM', defaultDoc: 'DAM_DUA', defaultLabel: 'Declaración Aduanera DAM / DUA 10', allowedDocs: ['DAM_DUA', 'OTRO'] },
  { index: 8, name: 'Canal', defaultDoc: 'ASIGNACION_CANAL', defaultLabel: 'Control de Canal SUNAT', allowedDocs: ['ASIGNACION_CANAL', 'OTRO'] },
  { index: 9, name: 'Tributos', defaultDoc: 'LIQUIDACION_TRIBUTOS', defaultLabel: 'Pago CDA Tributos', allowedDocs: ['LIQUIDACION_TRIBUTOS', 'OTRO'] },
  { index: 10, name: 'Levante', defaultDoc: 'LEVANTE_AUTORIZADO', defaultLabel: 'Constancia de Levante Autorizado', allowedDocs: ['LEVANTE_AUTORIZADO', 'OTRO'] },
  { index: 11, name: 'Retiro', defaultDoc: 'GUIA_RETIRO', defaultLabel: 'Guía de Remisión / Pase de Salida', allowedDocs: ['GUIA_RETIRO', 'OTRO'] },
  { index: 12, name: 'Recepción', defaultDoc: 'ACTA_RECEPCION', defaultLabel: 'Acta de Recepción de Mercancías', allowedDocs: ['ACTA_RECEPCION', 'OTRO'] },
  { index: 13, name: 'Costeo', defaultDoc: 'HOJA_COSTEO', defaultLabel: 'Liquidación Landed Cost NIC 2', allowedDocs: ['HOJA_COSTEO', 'OTRO'] },
];

const DOCUMENT_TYPES = [
  { code: 'DAM_DUA', label: 'Declaración Aduanera de Mercancías (DAM / DUA 10)' },
  { code: 'BL_GUIA_AEREA', label: 'Conocimiento de Embarque (B/L) o Guía Aérea' },
  { code: 'FACTURA_COMERCIAL', label: 'Factura Comercial Internacional (Invoice)' },
  { code: 'PROFORMA', label: 'Factura Proforma' },
  { code: 'ORDEN_COMPRA', label: 'Orden de Compra / Purchase Order (PO)' },
  { code: 'POLIZA_SEGURO', label: 'Póliza de Seguro de Transporte' },
  { code: 'CERTIFICADO_ORIGEN', label: 'Certificado de Origen (TLC / Trato Preferencial)' },
  { code: 'PACKING_LIST', label: 'Lista de Empaque (Packing List)' },
  { code: 'AVISO_LLEGADA', label: 'Aviso de Llegada / Volante de Despacho' },
  { code: 'INGRESO_ALMACEN', label: 'Tarja / Ingreso a Depósito Temporal' },
  { code: 'ASIGNACION_CANAL', label: 'Notificación de Canal SUNAT (Verde / Naranja / Rojo)' },
  { code: 'LIQUIDACION_TRIBUTOS', label: 'Liquidación y Pago CDA Tributos Aduaneros' },
  { code: 'LEVANTE_AUTORIZADO', label: 'Constancia de Levante Autorizado' },
  { code: 'GUIA_RETIRO', label: 'Guía de Remisión / Pase de Salida' },
  { code: 'ACTA_RECEPCION', label: 'Acta de Recepción en Almacén' },
  { code: 'HOJA_COSTEO', label: 'Liquidación Landed Cost (NIC 2 Inventarios)' },
  { code: 'SOLICITUD', label: 'Requerimiento Interno de Compra' },
  { code: 'OTRO', label: 'Otro Documento Adicional de esta Etapa' },
];

const MAX_DOC_SIZE_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg', '.xml', '.xlsx', '.xls'];

export const AddOrderDocumentModal: React.FC<AddOrderDocumentModalProps> = ({
  isOpen,
  onClose,
  order,
  onSuccess,
  onSubmit,
  defaultStageIndex,
  lockStage = false,
}) => {
  const initialIndex = defaultStageIndex !== undefined ? defaultStageIndex : order.currentStageIndex;
  const initialStage = STAGE_OPTIONS[initialIndex] || STAGE_OPTIONS[0];

  const fileInputRef = useRef<HTMLInputElement>(null);
  const docNumberInputRef = useRef<HTMLInputElement>(null);

  const [stageIndex, setStageIndex] = useState<number>(initialStage.index);
  const [documentType, setDocumentType] = useState<string>(initialStage.defaultDoc);
  const [documentNumber, setDocumentNumber] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');
  const [storageUrl, setStorageUrl] = useState<string>('');
  const [fileHash, setFileHash] = useState<string>('');
  const [fileSizeBytes, setFileSizeBytes] = useState<number>(0);
  const [mimeType, setMimeType] = useState<string>('application/pdf');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isReadingFile, setIsReadingFile] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const maxAllowedStage =
    order.status === 'PENDIENTE_COMPRA' || order.status === 'CANCELADA'
      ? -1
      : order.shipment
        ? Math.min(13, Math.max(3, order.currentStageIndex + 1))
        : Math.min(2, order.currentStageIndex + 1);

  const availableStageOptions = useMemo(
    () =>
      STAGE_OPTIONS.filter((st) =>
        lockStage ? st.index === stageIndex : st.index <= Math.max(0, maxAllowedStage),
      ),
    [lockStage, maxAllowedStage, stageIndex],
  );

  const currentStageOption = useMemo(
    () => STAGE_OPTIONS.find((s) => s.index === stageIndex) || STAGE_OPTIONS[0],
    [stageIndex],
  );

  const allowedDocumentOptions = useMemo(
    () => DOCUMENT_TYPES.filter((dt) => currentStageOption.allowedDocs.includes(dt.code)),
    [currentStageOption],
  );

  const calculateRealSha256 = async (file: File): Promise<string> => {
    const arrayBuffer = await file.arrayBuffer();
    const digestBuffer = await window.crypto.subtle.digest('SHA-256', arrayBuffer);
    const hashArray = Array.from(new Uint8Array(digestBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  };

  const readFileAsDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') resolve(reader.result);
        else reject(new Error('No se pudo leer el archivo.'));
      };
      reader.onerror = () => reject(new Error('Error leyendo archivo.'));
      reader.readAsDataURL(file);
    });

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    const hasAllowedExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    if (!hasAllowedExt) {
      setError('Formato de archivo no permitido. Usa PDF, XML, XLSX, XLS, JPG o PNG.');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_DOC_SIZE_BYTES) {
      setError('El archivo excede el límite máximo permitido de 10 MB.');
      e.target.value = '';
      return;
    }

    setError(null);
    setIsReadingFile(true);
    setSelectedFile(file);
    setFileName(file.name);
    setFileSizeBytes(file.size);
    setMimeType(file.type || 'application/pdf');

    try {
      const [dataUrl, realHash] = await Promise.all([
        readFileAsDataUrl(file),
        calculateRealSha256(file).catch(() => ''),
      ]);
      setStorageUrl(dataUrl);
      setFileHash(realHash);
    } catch {
      setSelectedFile(null);
      setFileName('');
      setStorageUrl('');
      setFileHash('');
      setError('No se pudo procesar el archivo seleccionado.');
    } finally {
      setIsReadingFile(false);
    }
  };

  const resetForStage = (idx: number) => {
    const st = STAGE_OPTIONS[idx] || STAGE_OPTIONS[0];
    setStageIndex(st.index);
    setDocumentType(st.defaultDoc);
    setDocumentNumber('');
    setSelectedFile(null);
    setFileName('');
    setStorageUrl('');
    setFileHash('');
    setFileSizeBytes(0);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleStageChange = (idx: number) => {
    if (lockStage) return;
    setError(null);
    resetForStage(idx);
  };

  useEffect(() => {
    if (isOpen) {
      const requested = defaultStageIndex !== undefined ? defaultStageIndex : order.currentStageIndex;
      const safeIdx = lockStage
        ? requested
        : Math.min(requested, Math.max(0, maxAllowedStage));
      resetForStage(safeIdx);
      setError(null);
      setTimeout(() => {
        docNumberInputRef.current?.focus();
      }, 80);
    }
  }, [isOpen, defaultStageIndex, order.currentStageIndex, lockStage, maxAllowedStage]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!currentStageOption.allowedDocs.includes(documentType)) {
      setError(`El tipo de documento seleccionado no corresponde a la etapa "${currentStageOption.name}".`);
      return;
    }

    const trimmedDocNum = documentNumber.trim().toUpperCase();
    if (!/^[A-Z0-9\-_.\/]{3,60}$/.test(trimmedDocNum)) {
      setError('El N° de Documento / Comprobante oficial debe tener entre 3 y 60 caracteres válidos (letras, números, -, _, . o /).');
      return;
    }

    if (!selectedFile || !storageUrl) {
      setError('Debe seleccionar y cargar el archivo físico real del documento (PDF, XML, XLSX o imagen).');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        stageIndex: currentStageOption.index,
        stageName: currentStageOption.name,
        documentType,
        documentNumber: trimmedDocNum,
        fileName: selectedFile.name,
        storageUrl,
        fileHash: fileHash.trim() || undefined,
        fileSizeBytes: selectedFile.size,
        mimeType: selectedFile.type || mimeType || 'application/pdf',
        isMandatory: true,
        uploadedBy: 'Operador Comercio Exterior',
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Error al adjuntar documento');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open: boolean) => !open && onClose()}>
      <DialogContent className="max-w-xl text-xs">
        <form onSubmit={handleSubmit}>
          <DialogHeader className="pb-3 border-b border-border/50">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-primary/10 rounded-lg text-primary">
                <FileUp className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold text-foreground">
                  Adjuntar Documento a Checklist
                </DialogTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Orden <span className="font-mono font-semibold text-primary">{order.orderNumber}</span> — Etapa{' '}
                  <strong>{currentStageOption.index}. {currentStageOption.name}</strong>
                </p>
              </div>
            </div>
          </DialogHeader>

          <div className="p-4 space-y-4">
            {error && (
              <div className="p-2.5 rounded-md text-xs bg-destructive/15 text-destructive border border-destructive/20 font-medium">
                {error}
              </div>
            )}

            {/* Zona de Carga de Archivo */}
            <div className="rounded-xl border-2 border-dashed border-primary/30 bg-primary/5 p-4 text-center transition-all hover:border-primary/50">
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.xml,.xlsx,.xls"
                onChange={handleFileChange}
                className="hidden"
                id="order-doc-file-input"
              />
              {selectedFile ? (
                <div className="flex items-center justify-between bg-card p-3 rounded-lg border text-xs shadow-xs">
                  <div className="flex items-center gap-3 overflow-hidden text-left">
                    <div className="p-2 bg-primary/10 rounded-md text-primary shrink-0">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="truncate">
                      <p className="font-bold text-foreground truncate">{fileName}</p>
                      <p className="text-[11px] text-muted-foreground flex items-center gap-1.5 mt-0.5">
                        <span>{(fileSizeBytes / 1024).toFixed(1)} KB</span>
                        <span>·</span>
                        <span className="uppercase">{fileName.split('.').pop() || 'PDF'}</span>
                        <span>·</span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-0.5">
                          <CheckCircle2 className="h-3 w-3" />
                          {isReadingFile || !storageUrl ? 'Procesando archivo...' : 'Archivo real listo'}
                        </span>
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs font-semibold px-3 shrink-0"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Cambiar archivo
                  </Button>
                </div>
              ) : (
                <div className="space-y-2 py-2">
                  <UploadCloud className="h-9 w-9 text-primary mx-auto opacity-80" />
                  <div>
                    <p className="text-xs font-semibold text-foreground">
                      Selecciona el archivo correspondiente a {currentStageOption.defaultLabel} *
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Admite PDF, XML, XLSX, JPG o PNG (máx. 10 MB · obligatorio)
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="h-8 text-xs gap-1.5 font-semibold px-4"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Paperclip className="h-3.5 w-3.5" />
                    Examinar archivo
                  </Button>
                </div>
              )}
            </div>

            {/* Clasificación del Documento */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="doc-stage-select"
                  className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide flex items-center justify-between mb-1"
                >
                  <span>Etapa del Flujo Aduanero</span>
                  {lockStage && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] text-amber-600 font-normal normal-case">
                      <Lock className="h-2.5 w-2.5" /> Fijada
                    </span>
                  )}
                </label>
                <select
                  id="doc-stage-select"
                  value={stageIndex}
                  disabled={lockStage}
                  onChange={(e) => handleStageChange(parseInt(e.target.value, 10))}
                  className="w-full h-8 text-xs bg-background border border-input rounded-md px-2 font-medium focus:ring-1 focus:ring-primary disabled:opacity-65 disabled:cursor-not-allowed"
                >
                  {availableStageOptions.map((st) => (
                    <option key={st.index} value={st.index}>
                      {st.index}. {st.name} ({st.defaultLabel})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="doc-type-select"
                  className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide block mb-1"
                >
                  Tipo de Documento Permitido
                </label>
                <select
                  id="doc-type-select"
                  value={documentType}
                  onChange={(e) => setDocumentType(e.target.value)}
                  className="w-full h-8 text-xs bg-background border border-input rounded-md px-2 font-medium focus:ring-1 focus:ring-primary"
                >
                  {allowedDocumentOptions.map((dt) => (
                    <option key={dt.code} value={dt.code}>
                      {dt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Identificación Oficial del Comprobante */}
            <div>
              <label
                htmlFor="doc-official-number"
                className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide block mb-1"
              >
                N° de Documento / Comprobante Oficial *
              </label>
              <Input
                id="doc-official-number"
                ref={docNumberInputRef}
                value={documentNumber}
                maxLength={60}
                onChange={(e) => setDocumentNumber(e.target.value.toUpperCase())}
                placeholder={`ej: ${currentStageOption.defaultDoc}-${order.orderNumber}`}
                className="h-8 text-xs font-mono font-semibold uppercase"
                required
              />
              <p className="text-[11px] text-muted-foreground mt-1">
                Solo se muestran documentos válidos para la etapa <strong>{currentStageOption.name}</strong>.
              </p>
            </div>

            {/* Insignia de Seguridad e Integridad Criptográfica */}
            <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 p-3 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  Custodia Digital e Integridad Tributaria (SUNAT)
                </span>
                {isReadingFile ? (
                  <span className="text-[10px] text-primary animate-pulse font-mono flex items-center gap-1">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Calculando SHA-256...
                  </span>
                ) : fileHash ? (
                  <span
                    className="text-[10px] font-mono bg-background/80 px-2 py-0.5 rounded border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 font-semibold"
                    title={`Hash SHA-256 completo:\n${fileHash}`}
                  >
                    SHA-256: {fileHash.slice(0, 10)}…{fileHash.slice(-8)}
                  </span>
                ) : null}
              </div>
              <p className="text-[11px] text-muted-foreground">
                El archivo se almacena en el repositorio documental seguro bajo foliación electrónica inmutable para fiscalizaciones tributarias y despacho aduanero.
              </p>
            </div>
          </div>

          <DialogFooter className="pt-3 border-t border-border/50 flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={isSubmitting} className="h-8 text-xs">
              Cancelar
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isSubmitting || isReadingFile}
              className="gap-1.5 h-8 text-xs font-semibold px-4 bg-primary"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Guardando Documento...
                </>
              ) : (
                <>
                  <FileUp className="h-3.5 w-3.5" />
                  Guardar y Verificar Documento
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
