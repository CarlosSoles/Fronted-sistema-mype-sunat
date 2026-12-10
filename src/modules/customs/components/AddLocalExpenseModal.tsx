import React, { useEffect, useState } from 'react';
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
import {
  type AddLocalExpensePayload,
  type LocalExpenseInvoiceRecord,
  type ProrationMethod,
} from '../types';
import { landedCostApi } from '../services/landedCostApi';
import { documentoTerceroValido } from '../libPartnerValidation';
import { FileSpreadsheet, Info } from 'lucide-react';

interface AddLocalExpenseModalProps {
  shipmentId: string;
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: AddLocalExpensePayload) => Promise<unknown>;
  existingExpenses?: LocalExpenseInvoiceRecord[];
}

export const AddLocalExpenseModal: React.FC<AddLocalExpenseModalProps> = ({
  shipmentId,
  isOpen,
  onClose,
  onSubmit,
  existingExpenses = [],
}) => {
  const eligibleInvoicesQuery = useQuery({
    queryKey: ['customs', 'eligible-purchase-invoices'],
    queryFn: landedCostApi.getEligibleInvoices,
    enabled: isOpen,
  });

  const todayStr = new Date().toISOString().split('T')[0];
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>('MANUAL');
  const [purchaseId, setPurchaseId] = useState<string | undefined>(undefined);
  const [ruc, setRuc] = useState('');
  const [name, setName] = useState('');
  const [concept, setConcept] = useState('ALMACENAJE_PORTUARIO');
  const [serial, setSerial] = useState('');
  const [date, setDate] = useState(todayStr);
  const [netInput, setNetInput] = useState('');
  const [igvInput, setIgvInput] = useState('');
  const [method, setMethod] = useState<ProrationMethod>('PESO_BRUTO');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const resetManualFields = () => {
    setSelectedInvoiceId('MANUAL');
    setPurchaseId(undefined);
    setRuc('');
    setName('');
    setConcept('ALMACENAJE_PORTUARIO');
    setSerial('');
    setDate(new Date().toISOString().split('T')[0]);
    setNetInput('');
    setIgvInput('');
    setMethod('PESO_BRUTO');
    setFormError(null);
  };

  useEffect(() => {
    if (!isOpen) {
      resetManualFields();
    }
  }, [isOpen]);

  const isLinkedInvoice = selectedInvoiceId !== 'MANUAL';

  const handleSelectInvoice = (id: string) => {
    setFormError(null);
    if (id === 'MANUAL') {
      resetManualFields();
      return;
    }
    setSelectedInvoiceId(id);
    const inv = eligibleInvoicesQuery.data?.find((i) => i.id === id);
    if (inv) {
      setPurchaseId(inv.id);
      setRuc(inv.supplier_doc_number || '');
      setName(inv.supplier_name || '');
      setSerial(`${inv.document_serial}-${inv.document_number}`);
      setDate(String(inv.issue_date).slice(0, 10));
      const net = Number(inv.net_amount) || 0;
      const igv = Number(inv.igv_amount) || 0;
      setNetInput(net > 0 ? net.toFixed(2) : '');
      setIgvInput(igv >= 0 && net > 0 ? igv.toFixed(2) : '');
    }
  };

  const netAmount = Math.max(0, Number.parseFloat(netInput) || 0);
  const igvAmount = Math.max(0, Number.parseFloat(igvInput) || 0);

  const handleNetChange = (rawVal: string) => {
    setNetInput(rawVal);
    const parsed = Number.parseFloat(rawVal);
    if (Number.isFinite(parsed) && parsed > 0) {
      setIgvInput((parsed * 0.18).toFixed(2));
    } else if (!rawVal.trim()) {
      setIgvInput('');
    }
  };

  const total = Number((netAmount + igvAmount).toFixed(2));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanRuc = ruc.replace(/\D/g, '');
    if (!/^(10|20)\d{9}$/.test(cleanRuc)) {
      setFormError('El RUC del proveedor local debe iniciar con 10 o 20 y tener 11 dígitos.');
      return;
    }
    if (!documentoTerceroValido('6', cleanRuc)) {
      setFormError('El RUC ingresado no pasa la validación de dígito verificador SUNAT (módulo 11).');
      return;
    }
    if (name.trim().length < 3 || name.trim().length > 120) {
      setFormError('La razón social del proveedor debe tener entre 3 y 120 caracteres.');
      return;
    }
    const cleanSerial = serial.trim().toUpperCase();
    if (!/^[A-Za-z0-9]{3,4}-[A-Za-z0-9]{1,15}$/.test(cleanSerial)) {
      setFormError('Serie y número inválidos (formato esperado ej. F001-00045812).');
      return;
    }
    const isDuplicate = existingExpenses.some(
      (exp) =>
        exp.supplier_ruc === cleanRuc &&
        exp.invoice_serial_number.trim().toUpperCase() === cleanSerial
    );
    if (isDuplicate) {
      setFormError(`La factura ${cleanSerial} del proveedor ${cleanRuc} ya fue registrada en este expediente.`);
      return;
    }
    const today = new Date().toISOString().split('T')[0];
    if (!date || date > today) {
      setFormError('La fecha de emisión es obligatoria y no puede ser futura.');
      return;
    }
    if (!(netAmount > 0)) {
      setFormError('El monto neto capitalizable debe ser mayor a S/ 0.00.');
      return;
    }
    const maxAllowedIgv = Number((netAmount * 0.18).toFixed(2)) + 0.05;
    if (igvAmount < 0 || igvAmount > maxAllowedIgv) {
      setFormError(
        `El IGV no puede exceder el 18% del monto neto (máx. S/ ${(netAmount * 0.18).toFixed(2)}).`
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        shipment_id: shipmentId,
        purchase_id: purchaseId,
        supplier_ruc: cleanRuc,
        supplier_name: name.trim(),
        expense_concept: concept,
        invoice_serial_number: cleanSerial,
        issue_date: date,
        net_amount_pen: Number(netAmount.toFixed(2)),
        igv_amount_pen: Number(igvAmount.toFixed(2)),
        total_amount_pen: total,
        is_capitalizable: true,
        proration_method: method,
      });
      onClose();
    } catch (err: any) {
      setFormError(err?.response?.data?.message || err?.message || 'No se pudo registrar la factura local.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-base font-bold">
            Registrar Factura Local de Desaduanaje — Opcional (NIC 2)
          </DialogTitle>
          <p className="text-[11px] text-muted-foreground">
            Úsalo solo si tuviste gastos locales adicionales (almacenaje, agente aduanero o flete local) para sumar su monto neto al costo en Kardex.
          </p>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3 py-2 text-xs">
          {formError && (
            <div className="p-2.5 rounded-md border border-destructive/40 bg-destructive/10 text-destructive">
              {formError}
            </div>
          )}
          {/* Selector de Comprobante de Compras Registrado en el ERP (Obs 12) */}
          <div className="bg-primary/5 p-3 rounded-xl border border-primary/20 space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-primary flex items-center gap-1.5 text-xs">
                <FileSpreadsheet className="h-4 w-4 text-primary" />
                Vincular con Factura de Compra Local Registrada (Módulo Compras / Facturación)
              </label>
            </div>
            <select
              value={selectedInvoiceId}
              onChange={(e) => handleSelectInvoice(e.target.value)}
              className="w-full h-8 px-2 text-xs rounded-md border border-input bg-background font-medium"
            >
              <option value="MANUAL">— Digitación manual de factura física externa —</option>
              {(eligibleInvoicesQuery.data ?? []).map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.document_serial}-{inv.document_number} · {inv.supplier_name} (S/ {Number(inv.total_amount).toFixed(2)})
                </option>
              ))}
            </select>
            <p className="text-[10px] text-muted-foreground flex items-center gap-1">
              <Info className="h-3 w-3 text-primary shrink-0" />
              Selecciona comprobantes reales de compras nacionales para vincular su desembolso con el expediente.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="font-semibold text-foreground block mb-1">RUC Proveedor Local *</label>
              <Input
                placeholder="20XXXXXXXXX"
                value={ruc}
                onChange={(e) => setRuc(e.target.value.replace(/\D/g, '').slice(0, 11))}
                maxLength={11}
                readOnly={isLinkedInvoice}
                required
                className={`h-8 text-xs font-mono font-medium ${isLinkedInvoice ? 'bg-muted/50' : ''}`}
              />
            </div>
            <div>
              <label className="font-semibold text-foreground block mb-1">Concepto de Gasto de Desaduanaje *</label>
              <select value={concept} onChange={(e) => setConcept(e.target.value)} className="w-full h-8 px-2 text-xs rounded-md border border-input bg-background font-medium">
                <option value="ALMACENAJE_PORTUARIO">Almacenaje Portuario / Extraportuario</option>
                <option value="HONORARIOS_AGENCIA">Comisión / Honorarios Agencia de Aduana</option>
                <option value="TRANSPORTE_LOCAL">Flete Local (Puerto a Almacén Central)</option>
                <option value="CUADRILLA_ESTIBA">Cuadrilla de Estiba y Desestiba</option>
                <option value="INSPECCION_SENASA">Inspección Sanitaria SENASA / DIGESA</option>
                <option value="GASTOS_OPERATIVOS">Otros Gastos Operativos Directos NIC 2</option>
              </select>
            </div>
          </div>

          <div>
            <label className="font-semibold text-foreground block mb-1">Razón Social del Proveedor Local *</label>
            <Input
              placeholder="ej: APM Terminals Callao S.A. / Ransa Comercial S.A."
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={120}
              readOnly={isLinkedInvoice}
              required
              className={`h-8 text-xs font-medium ${isLinkedInvoice ? 'bg-muted/50' : ''}`}
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="font-semibold text-foreground block mb-1">Serie y Número del Comprobante *</label>
              <Input
                placeholder="ej: F001-00045812"
                value={serial}
                onChange={(e) => setSerial(e.target.value)}
                maxLength={30}
                readOnly={isLinkedInvoice}
                required
                className={`h-8 text-xs font-mono uppercase font-medium ${isLinkedInvoice ? 'bg-muted/50' : ''}`}
              />
            </div>
            <div>
              <label className="font-semibold text-foreground block mb-1">Fecha de Emisión *</label>
              <Input
                type="date"
                value={date}
                max={todayStr}
                onChange={(e) => setDate(e.target.value)}
                readOnly={isLinkedInvoice}
                required
                className={`h-8 text-xs font-mono font-medium ${isLinkedInvoice ? 'bg-muted/50' : ''}`}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 p-2.5 rounded-lg border border-border/40 bg-muted/20">
            <div>
              <label className="text-[10px] font-bold text-foreground block">Neto (Al Costo)</label>
              <Input
                type="number"
                min={0.01}
                step="0.01"
                placeholder="0.00"
                value={netInput}
                onKeyDown={(e) => ['-', '+', 'e', 'E'].includes(e.key) && e.preventDefault()}
                onChange={(e) => handleNetChange(e.target.value)}
                readOnly={isLinkedInvoice}
                required
                className={`h-7 text-xs font-mono font-bold text-primary ${isLinkedInvoice ? 'bg-muted/50' : ''}`}
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-emerald-600 block">IGV (Crédito Fiscal)</label>
              <Input
                type="number"
                min={0}
                step="0.01"
                placeholder="0.00"
                value={igvInput}
                onKeyDown={(e) => ['-', '+', 'e', 'E'].includes(e.key) && e.preventDefault()}
                onChange={(e) => setIgvInput(e.target.value)}
                readOnly={isLinkedInvoice}
                required
                className={`h-7 text-xs font-mono ${isLinkedInvoice ? 'bg-muted/50' : ''}`}
              />
            </div>
            <div>
              <label className="text-[10px] text-muted-foreground block">Total Factura</label>
              <Input
                type="text"
                value={total > 0 ? total.toFixed(2) : ''}
                placeholder="0.00"
                readOnly
                className="h-7 text-xs font-mono bg-background/50"
              />
            </div>
          </div>

          <div>
            <label className="font-semibold text-foreground block mb-1">Criterio de Prorrateo NIC 2</label>
            <select value={method} onChange={(e) => setMethod(e.target.value as ProrationMethod)} className="w-full h-8 px-2 text-xs rounded-md border border-input bg-background font-medium">
              <option value="PESO_BRUTO">Por Peso Bruto (Fletes y Almacenaje)</option>
              <option value="VALOR_FOB">Por Valor FOB (Comisiones de Agencia)</option>
              <option value="UNIDADES">Por Unidades Físicas</option>
            </select>
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>Cancelar</Button>
            <Button type="submit" size="sm" disabled={isSubmitting}>{isSubmitting ? 'Guardando...' : 'Cargar Factura'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
