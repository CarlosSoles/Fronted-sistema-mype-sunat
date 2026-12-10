import React, { useState, useEffect, useMemo } from 'react';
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
import { useCreateImportQuotation } from '../hooks/useImportQuotations';
import { masterDataApi } from '../services/masterDataApi';
import { FALLBACK_CURRENCIES, FALLBACK_INCOTERMS } from '../lib/customsConstants';
import {
  CUSTOMS_NUMERIC_LIMITS,
  blockInvalidNumericKeys,
  blockInvalidNumericPaste,
  parseNumericText,
  sanitizePositiveNumericString,
} from '../lib/numericInput';
import { inventoryApi } from '@/modules/inventory/services/inventoryApi';
import {
  FileQuestion,
  Save,
  AlertCircle,
  Plus,
  Trash2,
  Package,
} from 'lucide-react';

interface NewQuotationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: (quotationId: string) => void;
}

interface ProductItemRow {
  productId?: string;
  sku: string;
  description: string;
  quantity: number;
  quantityText: string;
  targetPrice: number;
  targetPriceText: string;
  unitCode: string;
  hsCode: string;
}

interface InventoryProductOption {
  id: string;
  sku: string;
  description: string;
  barcode?: string;
  unitCode: string;
  costPrice?: number;
  hsCode?: string;
}

export const NewQuotationModal: React.FC<NewQuotationModalProps> = ({
  isOpen,
  onClose,
  onCreated,
}) => {
  const [title, setTitle] = useState('');
  const [targetIncoterm, setTargetIncoterm] = useState('FOB');
  const [targetCurrency, setTargetCurrency] = useState('USD');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Inventario disponible
  const [inventoryProducts, setInventoryProducts] = useState<InventoryProductOption[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);

  // Items seleccionados
  const [items, setItems] = useState<ProductItemRow[]>([]);

  const createMutation = useCreateImportQuotation();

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

  const incotermOptions = useMemo(() => {
    const active = (incotermsQuery.data || []).filter((i) => i.is_active !== false);
    return active.length > 0 ? active : FALLBACK_INCOTERMS;
  }, [incotermsQuery.data]);

  const currencyOptions = useMemo(() => {
    const active = (currenciesQuery.data || []).filter((c) => c.is_active !== false);
    return active.length > 0 ? active : FALLBACK_CURRENCIES;
  }, [currenciesQuery.data]);

  useEffect(() => {
    if (incotermOptions.length > 0 && !incotermOptions.some((i) => i.code === targetIncoterm)) {
      setTargetIncoterm(incotermOptions[0].code);
    }
  }, [incotermOptions, targetIncoterm]);

  useEffect(() => {
    if (currencyOptions.length > 0 && !currencyOptions.some((c) => c.code === targetCurrency)) {
      setTargetCurrency(currencyOptions[0].code);
    }
  }, [currencyOptions, targetCurrency]);

  // Cargar catálogo de productos al abrir el modal
  useEffect(() => {
    if (isOpen) {
      setIsLoadingProducts(true);
      inventoryApi
        .getAllProducts({ includeServices: false })
        .then((data) => {
          setInventoryProducts(
            (data || []).map((p) => ({
              id: p.id,
              sku: p.sku,
              description: p.description,
              barcode: p.barcode,
              unitCode: p.unitCode || 'NIU',
              costPrice: p.costPrice || 0,
              hsCode: p.hsCode || '',
            }))
          );
        })
        .catch((err) => {
          console.error('Error cargando inventario:', err);
        })
        .finally(() => {
          setIsLoadingProducts(false);
        });

      // Inicializar con al menos 1 fila
      setItems([
        {
          productId: '',
          sku: '',
          description: '',
          quantity: 100,
          quantityText: '100',
          targetPrice: 0,
          targetPriceText: '',
          unitCode: 'NIU',
          hsCode: '',
        },
      ]);
    }
  }, [isOpen]);

  const handleAddItem = () => {
    setItems((prev) => [
      ...prev,
      {
        productId: '',
        sku: '',
        description: '',
        quantity: 100,
        quantityText: '100',
        targetPrice: 0,
        targetPriceText: '',
        unitCode: 'NIU',
        hsCode: '',
      },
    ]);
  };

  const handleRemoveItem = (index: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSelectProduct = (index: number, productId: string) => {
    const selected = inventoryProducts.find((p) => p.id === productId);
    const updated = [...items];
    if (selected) {
      const price = Number(selected.costPrice) || 0;
      updated[index] = {
        ...updated[index],
        productId: selected.id,
        sku: selected.sku,
        description: selected.description,
        unitCode: selected.unitCode || 'NIU',
        targetPrice: price,
        targetPriceText: price > 0 ? String(price) : '',
        hsCode: selected.hsCode || '',
      };

      // Si el título está vacío, sugerir uno dentro del límite de 100 caracteres
      if (!title.trim()) {
        setTitle(`Importación ${selected.sku} — ${selected.description.substring(0, 45)}`.slice(0, 100));
      }
    } else {
      updated[index] = {
        ...updated[index],
        productId: '',
        sku: '',
        description: '',
        hsCode: '',
      };
    }
    setItems(updated);
  };

  const handleItemChange = (index: number, field: keyof ProductItemRow, value: any) => {
    const updated = [...items];
    updated[index] = { ...updated[index], [field]: value };
    setItems(updated);
  };

  const handlePositiveNumberChange = (
    index: number,
    field: 'quantity' | 'targetPrice',
    rawValue: string,
  ) => {
    const isQuantity = field === 'quantity';
    const text = sanitizePositiveNumericString(rawValue, {
      maxIntegerDigits: 7,
      maxDecimals: 4,
      max: isQuantity ? CUSTOMS_NUMERIC_LIMITS.MAX_QUANTITY : CUSTOMS_NUMERIC_LIMITS.MAX_UNIT_PRICE,
    });
    const updated = [...items];
    updated[index] = {
      ...updated[index],
      [field]: parseNumericText(text),
      [isQuantity ? 'quantityText' : 'targetPriceText']: text,
    };
    setItems(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('El título del requerimiento / proyecto es obligatorio.');
      return;
    }
    if (trimmedTitle.length > 100) {
      setError('El título del requerimiento / proyecto no puede exceder los 100 caracteres.');
      return;
    }

    if (!targetIncoterm.trim() || !targetCurrency.trim()) {
      setError('Debes seleccionar el Incoterm objetivo y la moneda objetivo.');
      return;
    }

    if (items.length === 0) {
      setError('Debes incluir al menos un producto a cotizar.');
      return;
    }

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!it.description.trim()) {
        setError(`Completa la descripción comercial del producto #${i + 1}.`);
        return;
      }
      if (!(Number(it.quantity) > 0) || Number(it.quantity) > CUSTOMS_NUMERIC_LIMITS.MAX_QUANTITY) {
        setError(`La cantidad solicitada del producto #${i + 1} debe ser mayor a 0 y no superar 9,999,999.`);
        return;
      }
      if (!(Number(it.targetPrice) > 0) || Number(it.targetPrice) > CUSTOMS_NUMERIC_LIMITS.MAX_UNIT_PRICE) {
        setError(`Ingresa el precio Target ($ FOB) mayor a 0 (máx. 9,999,999.99) para el producto #${i + 1}.`);
        return;
      }
      const cleanHs = it.hsCode.replace(/[.\-\s]/g, '').trim();
      if (cleanHs && !/^\d{10}$/.test(cleanHs)) {
        setError(`La partida arancelaria del producto #${i + 1} debe tener 10 dígitos numéricos (ej. 3208100000).`);
        return;
      }
    }

    const trimmedNotes = notes.trim();
    if (!trimmedNotes) {
      setError('Las notas / especificaciones técnicas y requisitos de calidad son obligatorias.');
      return;
    }
    if (trimmedNotes.length > 150) {
      setError('Las notas / especificaciones técnicas no pueden exceder los 150 caracteres.');
      return;
    }

    try {
      const res = await createMutation.mutateAsync({
        title: trimmedTitle,
        targetIncoterm: targetIncoterm.trim(),
        targetCurrency: targetCurrency.trim(),
        notes: trimmedNotes,
        items: items.map((it) => {
          const cleanHs = it.hsCode.replace(/[.\-\s]/g, '').trim();
          return {
            productId: it.productId || undefined,
            sku: it.sku || undefined,
            description: it.description.trim(),
            quantity: Number(it.quantity),
            targetPrice: Number(it.targetPrice),
            unitCode: it.unitCode || 'NIU',
            hsCode: cleanHs || undefined,
          };
        }),
      });

      setTitle('');
      setNotes('');
      setItems([]);
      onClose();
      if (onCreated) onCreated(res.id);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Error al crear la solicitud de cotización.');
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-5xl w-[95vw] max-h-[90vh] overflow-y-auto text-xs">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-primary">
            <FileQuestion className="h-4 w-4" />
            Nueva Solicitud de Cotización Internacional (RFQ)
          </DialogTitle>
          <p className="text-xs text-muted-foreground">
            Abre una mesa de negociación para registrar los productos que necesitas importar y contrastar las ofertas de múltiples proveedores extranjeros.
          </p>
        </DialogHeader>

        {error && (
          <div className="flex items-center gap-2 p-2.5 rounded bg-destructive/10 text-destructive text-xs">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 py-1">
          {/* Título y condiciones generales */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-3">
              <div className="flex items-center justify-between mb-1">
                <label className="font-semibold block">Título del Requerimiento / Proyecto *</label>
                <span className={`text-[10px] font-mono ${title.trim().length > 100 ? 'text-destructive font-bold' : 'text-muted-foreground'}`}>
                  {title.length}/100
                </span>
              </div>
              <Input
                placeholder="ej. Importación 500 Cajas Porcelanato Carrara White 60x60"
                value={title}
                onChange={(e) => setTitle(e.target.value.slice(0, 100))}
                maxLength={100}
                required
                className="h-8 text-xs font-medium"
              />
            </div>

            <div>
              <label className="font-semibold block mb-1">Incoterm Objetivo *</label>
              <select
                value={targetIncoterm}
                onChange={(e) => setTargetIncoterm(e.target.value)}
                required
                className="w-full h-8 px-2 text-xs rounded-md border border-input bg-background font-medium"
              >
                {incotermOptions.map((inc) => (
                  <option key={inc.code} value={inc.code}>
                    {inc.code} — {inc.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-semibold block mb-1">Moneda Objetivo *</label>
              <select
                value={targetCurrency}
                onChange={(e) => setTargetCurrency(e.target.value)}
                required
                className="w-full h-8 px-2 text-xs rounded-md border border-input bg-background font-medium"
              >
                {currencyOptions.map((cur) => (
                  <option key={cur.code} value={cur.code}>
                    {cur.code} — {cur.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-semibold block mb-1">Catálogo de Referencia</label>
              <div className="h-8 px-2.5 flex items-center text-xs text-muted-foreground bg-muted/40 rounded-md border font-medium">
                {isLoadingProducts ? 'Cargando inventario...' : `${inventoryProducts.length} productos en inventario`}
              </div>
            </div>
          </div>

          {/* Sección de Selección de Productos del Inventario */}
          <div className="border rounded-lg p-3 bg-muted/15 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="font-bold text-xs text-foreground flex items-center gap-1.5">
                  <Package className="h-4 w-4 text-primary" />
                  Productos del Inventario a Cotizar *
                </span>
                <p className="text-[11px] text-muted-foreground">
                  Selecciona uno o más productos de nuestro inventario que entrarán a la mesa de cotización con proveedores.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddItem}
                className="h-7 text-xs gap-1 font-semibold"
              >
                <Plus className="h-3 w-3" />
                Agregar Producto
              </Button>
            </div>

            <div className="space-y-2">
              {items.map((item, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 sm:grid-cols-[1.4fr_1.4fr_105px_110px_130px_36px] gap-2.5 items-center bg-card p-2.5 rounded-md border shadow-2xs"
                >
                  {/* Selector de producto del inventario */}
                  <div className="col-span-12 sm:col-span-1">
                    <label className="text-[11px] text-muted-foreground font-semibold block mb-1">
                      Producto / SKU
                    </label>
                    <select
                      value={item.productId || ''}
                      onChange={(e) => handleSelectProduct(idx, e.target.value)}
                      className="w-full h-8 px-2 text-xs rounded border border-input bg-background font-medium"
                    >
                      <option value="">-- Seleccionar de inventario (o escribir manual) --</option>
                      {inventoryProducts.map((p) => (
                        <option key={p.id} value={p.id}>
                          [{p.sku}] {p.description.substring(0, 45)} {p.barcode ? `(EAN: ${p.barcode})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Descripción editable */}
                  <div className="col-span-12 sm:col-span-1">
                    <label className="text-[11px] text-muted-foreground font-semibold block mb-1">
                      Descripción del Ítem *
                    </label>
                    <Input
                      placeholder="Descripción comercial"
                      value={item.description}
                      onChange={(e) => handleItemChange(idx, 'description', e.target.value)}
                      className="h-8 text-xs font-medium"
                      required
                    />
                  </div>

                  {/* Cantidad solicitada */}
                  <div className="col-span-4 sm:col-span-1">
                    <label className="text-[11px] text-muted-foreground font-semibold block mb-1">
                      Cant. Solicitada *
                    </label>
                    <Input
                      type="text"
                      inputMode="decimal"
                      value={item.quantityText}
                      onKeyDown={(e) => blockInvalidNumericKeys(e)}
                      onPaste={(e) => blockInvalidNumericPaste(e)}
                      onChange={(e) => handlePositiveNumberChange(idx, 'quantity', e.target.value)}
                      className="h-8 text-xs text-right font-bold font-mono"
                      required
                    />
                  </div>

                  {/* Precio FOB Objetivo */}
                  <div className="col-span-4 sm:col-span-1">
                    <label className="text-[11px] text-muted-foreground font-semibold block mb-1">
                      Target ($ FOB) *
                    </label>
                    <Input
                      type="text"
                      inputMode="decimal"
                      placeholder="0.00"
                      value={item.targetPriceText}
                      onKeyDown={(e) => blockInvalidNumericKeys(e)}
                      onPaste={(e) => blockInvalidNumericPaste(e)}
                      onChange={(e) => handlePositiveNumberChange(idx, 'targetPrice', e.target.value)}
                      className="h-8 text-xs text-right font-mono"
                      required
                    />
                  </div>

                  {/* Partida Arancelaria SPN */}
                  <div className="col-span-3 sm:col-span-1">
                    <label className="text-[11px] text-muted-foreground font-semibold block mb-1">
                      Partida (SPN)
                    </label>
                    <Input
                      type="text"
                      inputMode="numeric"
                      aria-label={`Partida arancelaria ítem ${idx + 1}`}
                      placeholder="ej. 3208100000"
                      maxLength={13}
                      value={item.hsCode}
                      onChange={(e) =>
                        handleItemChange(idx, 'hsCode', e.target.value.replace(/[^\d.]/g, '').slice(0, 13))
                      }
                      className="h-8 text-xs font-mono"
                    />
                  </div>

                  {/* Eliminar fila */}
                  <div className="col-span-1 sm:col-span-1 flex justify-center items-end pb-0.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemoveItem(idx)}
                      disabled={items.length <= 1}
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                      title="Eliminar ítem"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Especificaciones y requerimientos técnicos */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-semibold block">Notas / Especificaciones Técnicas y Requisitos de Calidad *</label>
              <span className={`text-[10px] font-mono ${notes.trim().length > 150 ? 'text-destructive font-bold' : 'text-muted-foreground'}`}>
                {notes.length}/150
              </span>
            </div>
            <textarea
              rows={2}
              placeholder="Especificaciones requeridas (ej. norma ISO, porcentaje de absorción de agua, espesor, empaque paletizado, etc.)..."
              value={notes}
              onChange={(e) => setNotes(e.target.value.slice(0, 150))}
              maxLength={150}
              required
              className="w-full p-2 text-xs rounded-md border border-input bg-background font-normal resize-none"
            />
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancelar
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={createMutation.isPending}
              className="gap-1.5 font-semibold"
            >
              <Save className="h-3.5 w-3.5" />
              {createMutation.isPending ? 'Creando...' : 'Crear Negociación'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
