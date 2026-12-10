import React, { useState, useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { useQuery } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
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
import { shipmentSchema, type ShipmentFormData } from '../validators';
import { catalogsApi, type CountryItem } from '../services/catalogsApi';
import { SupplierSelector } from './SupplierSelector';
import { CountrySelector } from './CountrySelector';
import { FALLBACK_CURRENCIES, FALLBACK_INCOTERMS } from '../lib/customsConstants';
import { masterDataApi } from '../services/masterDataApi';
import { importOrdersApi } from '../services/importOrdersApi';
import { type ForeignSupplierSummary } from '../types';
import { Globe, Ship, ClipboardList, Info } from 'lucide-react';

interface NewShipmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: ShipmentFormData) => Promise<unknown>;
}

const numeroExpedienteInicial = (): string =>
  `EXP-2026-${Math.floor(10000 + Math.random() * 90000)}`;

export const NewShipmentModal: React.FC<NewShipmentModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
}) => {
  const [suppliers, setSuppliers] = useState<ForeignSupplierSummary[]>([]);
  const [countries, setCountries] = useState<CountryItem[]>([]);

  // Catálogos configurables: si la API no responde, se usa el respaldo local.
  const incotermsQuery = useQuery({
    queryKey: ['master-data', 'incoterms'],
    queryFn: masterDataApi.getIncoterms,
    staleTime: 1000 * 60 * 10,
    retry: 0,
  });
  const currenciesQuery = useQuery({
    queryKey: ['master-data', 'currencies'],
    queryFn: masterDataApi.getCurrencies,
    staleTime: 1000 * 60 * 10,
    retry: 0,
  });
  const countriesQuery = useQuery({
    queryKey: ['master-data', 'countries'],
    queryFn: masterDataApi.getCountries,
    staleTime: 1000 * 60 * 10,
    retry: 0,
  });

  useEffect(() => {
    if (countriesQuery.data && countriesQuery.data.length > 0) {
      const mapped: CountryItem[] = countriesQuery.data.map((c) => ({
        code: c.code,
        name: c.name,
        flag: '🌐',
      }));
      setCountries(mapped);
    }
  }, [countriesQuery.data]);
  const incotermOptions =
    incotermsQuery.data && incotermsQuery.data.length > 0
      ? incotermsQuery.data
      : FALLBACK_INCOTERMS;
  const currencyOptions =
    currenciesQuery.data && currenciesQuery.data.length > 0
      ? currenciesQuery.data
      : FALLBACK_CURRENCIES;

  const ordersQuery = useQuery({
    queryKey: ['customs', 'orders-for-shipment'],
    queryFn: () => importOrdersApi.listOrders(),
    enabled: isOpen,
    staleTime: 1000 * 60 * 2,
  });

  const officesQuery = useQuery({
    queryKey: ['customs', 'catalogs', 'offices'],
    queryFn: catalogsApi.getCustomsOffices,
    enabled: isOpen,
    staleTime: 1000 * 60 * 10,
  });
  const brokersQuery = useQuery({
    queryKey: ['customs', 'catalogs', 'brokers'],
    queryFn: () => catalogsApi.searchBrokers(),
    enabled: isOpen,
    staleTime: 1000 * 60 * 10,
  });
  const customsOffices = officesQuery.data || [];
  const customsBrokers = brokersQuery.data || [];
  const availableOrders = (ordersQuery.data?.items ?? []).filter(
    (ord) => !ord.shipment && ord.status !== 'PENDIENTE_COMPRA' && ord.status !== 'CANCELADA'
  );
  const [selectedOrderId, setSelectedOrderId] = useState<string>('');
  const firstInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        firstInputRef.current?.focus();
        firstInputRef.current?.select();
      }, 80);
    }
  }, [isOpen]);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<ShipmentFormData>({
    resolver: zodResolver(shipmentSchema),
    defaultValues: {
      shipment_number: numeroExpedienteInicial(),
      supplier_id: suppliers[0]?.id || 'a0000000-0000-0000-0000-000000000001',
      order_reference: '',
      incoterm: 'FOB',
      currency_code: 'USD',
      transport_mode: 'MARITIMO',
      origin_country_code: 'CN',
      destination_customs: '118',
      customs_broker_id: '',
      etd_date: '',
      eta_date: '',
    },
  });

  const selectedSupplierId = watch('supplier_id');

  const handleSelectOrder = (orderId: string) => {
    setSelectedOrderId(orderId);
    if (!orderId) return;
    const order = ordersQuery.data?.items.find((o) => o.id === orderId);
    if (!order) return;

    const descItems = order.items.map((i) => i.description).join(', ');
    setValue('order_reference', `${order.orderNumber}: ${descItems}`.slice(0, 100));
    setValue('incoterm', (order.incoterm || 'FOB') as any);
    setValue('currency_code', order.currencyCode || 'USD');
    if (['MARITIMO', 'AEREO', 'TERRESTRE', 'FLUVIAL'].includes(order.transportMode)) {
      setValue('transport_mode', order.transportMode as any);
    }
    if (order.supplierCountry) {
      setValue('origin_country_code', order.supplierCountry);
    }
    if (order.expectedArrivalDate) {
      setValue('eta_date', order.expectedArrivalDate.slice(0, 10));
    }
    const matchedSupplier = suppliers.find(
      (s) =>
        (order.supplierId && s.id === order.supplierId) ||
        s.business_name.toLowerCase().includes(order.supplierName.toLowerCase()) ||
        (order.supplierTaxId && s.tax_id === order.supplierTaxId)
    );
    if (matchedSupplier) {
      setValue('supplier_id', matchedSupplier.id);
    } else if (order.supplierId) {
      setValue('supplier_id', order.supplierId);
    }
  };

  useEffect(() => {
    if (
      isOpen &&
      availableOrders.length > 0 &&
      (!selectedOrderId || !availableOrders.some((o) => o.id === selectedOrderId))
    ) {
      handleSelectOrder(availableOrders[0].id);
    }
  }, [isOpen, availableOrders.length]);

  useEffect(() => {
    void catalogsApi.getForeignSuppliers().then(setSuppliers).catch(() => setSuppliers([]));
  }, []);

  useEffect(() => {
    const supplier = suppliers.find((s) => s.id === selectedSupplierId);
    if (supplier?.country_code) setValue('origin_country_code', supplier.country_code);
  }, [selectedSupplierId, suppliers, setValue]);

  const handleFormSubmit = async (data: ShipmentFormData) => {
    await onSubmit(data);
    reset({ ...data, shipment_number: numeroExpedienteInicial() });
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-2xl max-w-[95vw] p-6 text-xs max-h-[90vh] overflow-y-auto">
        <DialogHeader className="pb-3 border-b border-border">
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-primary">
            <Ship className="h-5 w-5" />
            Registrar Embarque Internacional y Documento de Transporte (BL / Guía Aérea)
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Vinculación del medio de transporte, naviera/aerolínea, conocimiento de embarque y fechas estimadas de travesía (ETD / ETA).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4 py-2">
          {/* Selector de Pedido Previo para Autocompletar */}
          <div className="bg-primary/5 p-3 rounded-xl border border-primary/20 space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-primary flex items-center gap-1.5 text-xs">
                <ClipboardList className="h-4 w-4 text-primary" />
                Pedido de Importación Aprobado *
              </label>
              <span className="text-[10px] text-muted-foreground hidden sm:inline">
                Importa automáticamente proveedor, incoterm y mercancía
              </span>
            </div>
            {availableOrders.length === 0 ? (
              <div className="p-2.5 rounded-md border border-amber-500/40 bg-amber-500/10 text-amber-400 text-[11px]">
                No hay pedidos aprobados pendientes de embarque. Completa primero la compra en Compras y genera/aprueba la orden en el Apartado 2.
              </div>
            ) : (
              <select
                value={selectedOrderId}
                onChange={(e) => handleSelectOrder(e.target.value)}
                required
                className="w-full h-8 px-2 text-xs rounded-md border border-input bg-background font-medium"
              >
                {availableOrders.map((ord) => (
                  <option key={ord.id} value={ord.id}>
                    {ord.orderNumber} · {ord.supplierName} ({ord.currencyCode} {Number(ord.totalFob).toFixed(2)}) — {ord.currentStage}
                  </option>
                ))}
              </select>
            )}
            <p className="text-[10px] text-muted-foreground flex items-center gap-1">
              <Info className="h-3 w-3 text-primary shrink-0" />
              Solo se permiten embarques vinculados a una Orden de Importación aprobada.
            </p>
          </div>

          {/* Bloque 1: Datos Comerciales */}
          <div className="bg-muted/20 p-4 rounded-xl border border-border space-y-3">
            <div className="flex items-center gap-2 pb-1 border-b border-border/50">
              <Globe className="h-4 w-4 text-primary" />
              <h4 className="font-bold text-foreground uppercase tracking-wide text-[11px]">
                1. Datos Comerciales de Compra
              </h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-medium text-foreground block mb-1">N° Expediente *</label>
                <Input
                  {...register('shipment_number')}
                  ref={(e) => {
                    register('shipment_number').ref(e);
                    firstInputRef.current = e;
                  }}
                  onFocus={(e) => e.target.select()}
                  className="h-8 text-xs font-mono font-semibold"
                />
                {errors.shipment_number && (
                  <p className="text-[11px] text-red-500 mt-0.5">{errors.shipment_number.message}</p>
                )}
              </div>

              <SupplierSelector
                suppliers={suppliers}
                onSuppliersChange={setSuppliers}
                selectedSupplierId={selectedSupplierId}
                onSelectSupplier={(id) => setValue('supplier_id', id, { shouldValidate: true })}
                countryCode={watch('origin_country_code')}
                errorMessage={errors.supplier_id?.message}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="font-medium text-foreground block mb-1">Incoterm (ICC 2020)</label>
                <select
                  {...register('incoterm')}
                  className="w-full h-8 px-2 text-xs rounded-md border border-input bg-background font-medium"
                >
                  {incotermOptions.map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.code} — {item.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-medium text-foreground block mb-1">Moneda</label>
                <select
                  {...register('currency_code')}
                  className="w-full h-8 px-2 text-xs rounded-md border border-input bg-background font-medium"
                >
                  {currencyOptions.map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.code} ({item.symbol}) — {item.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-medium text-foreground block mb-1">Referencia Comercial / O.C.</label>
                <Input
                  {...register('order_reference')}
                  placeholder="PO-2026-88: 100 Laptops"
                  onFocus={(e) => e.target.select()}
                  className="h-8 text-xs"
                />
              </div>
            </div>
          </div>

          {/* Bloque 2: Logística y Aduana */}
          <div className="bg-muted/20 p-4 rounded-xl border border-border space-y-3">
            <div className="flex items-center gap-2 pb-1 border-b border-border/50">
              <Ship className="h-4 w-4 text-primary" />
              <h4 className="font-bold text-foreground uppercase tracking-wide text-[11px]">
                2. Logística y Despacho Aduanero
              </h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="font-medium text-foreground block mb-1">Vía de Transporte</label>
                <select
                  {...register('transport_mode')}
                  className="w-full h-8 px-2 text-xs rounded-md border border-input bg-background font-medium"
                >
                  <option value="MARITIMO">Marítimo (Buque)</option>
                  <option value="AEREO">Aéreo (Vuelo)</option>
                  <option value="TERRESTRE">Terrestre</option>
                  <option value="FLUVIAL">Fluvial</option>
                </select>
              </div>

              <CountrySelector
                countries={countries}
                onCountriesChange={setCountries}
                selectedCountryCode={watch('origin_country_code')}
                onSelectCountry={(code) => setValue('origin_country_code', code, { shouldValidate: true })}
                errorMessage={errors.origin_country_code?.message}
              />

              <div>
                <label className="font-medium text-foreground block mb-1">Aduana de Ingreso</label>
                <select
                  {...register('destination_customs')}
                  className="w-full h-8 px-2 text-xs rounded-md border border-input bg-background font-medium"
                >
                  {customsOffices.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} — {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="font-medium text-foreground block mb-1">
                Agente de Aduanas Autorizado (Opcional)
              </label>
              <select
                {...register('customs_broker_id')}
                className="w-full h-8 px-2 text-xs rounded-md border border-input bg-background font-medium"
              >
                <option value="">— Asignar más adelante en Tránsito y Arribo —</option>
                {customsBrokers.map((broker) => (
                  <option key={broker.id} value={broker.id}>
                    {broker.broker_code} — {broker.business_name}
                    {broker.jurisdiction ? ` (${broker.jurisdiction})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="font-medium text-foreground block mb-1">Fecha Salida (ETD)</label>
                <Input type="date" {...register('etd_date')} className="h-8 text-xs font-mono" />
              </div>

              <div>
                <label className="font-medium text-foreground block mb-1">Fecha Arribo (ETA)</label>
                <Input type="date" {...register('eta_date')} className="h-8 text-xs font-mono" />
              </div>
            </div>
          </div>

          <DialogFooter className="pt-3 border-t border-border flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose} className="h-8 text-xs">
              Cancelar
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isSubmitting || availableOrders.length === 0 || !selectedOrderId}
              className="h-8 text-xs font-semibold px-4"
            >
              {isSubmitting ? 'Aperturando Expediente...' : 'Crear Expediente'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
