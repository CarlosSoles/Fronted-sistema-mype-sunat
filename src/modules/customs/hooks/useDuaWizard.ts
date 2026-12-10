import { useState, useEffect, useCallback } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { customsDeclarationsApi } from '../services/customsDeclarationsApi';
import { useExchangeRate } from './useExchangeRate';
import { customsShipmentsApi } from '../services/customsShipmentsApi';
import { importOrdersApi } from '../services/importOrdersApi';
import { catalogsApi } from '../services/catalogsApi';
import {
  type CustomsDeclarationRecord,
  type RegisterDuaWizardPayload,
  type RegisterDuaWizardItemPayload,
} from '../types';

const DRAFT_PREFIX = 'customs_dua_wizard_draft_';

const getLocalTodayInput = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const defaultCorrelative = (): string =>
  String(Math.floor(100000 + Math.random() * 899999));

export const useDuaWizard = (shipmentId: string, orderId?: string | null) => {
  const queryClient = useQueryClient();
  const { rate: tipoCambio } = useExchangeRate();
  const [currentStep, setCurrentStep] = useState<number>(1);
  const draftKey = `${DRAFT_PREFIX}${shipmentId || orderId || 'default'}`;

  const [formData, setFormData] = useState<Partial<RegisterDuaWizardPayload>>(() => {
    if (shipmentId || orderId) {
      try {
        const saved = localStorage.getItem(draftKey);
        if (saved) {
          const parsed = JSON.parse(saved);
          const safeRate =
            Number(parsed.exchange_rate) > 0
              ? Number(parsed.exchange_rate)
              : tipoCambio && tipoCambio > 0
                ? tipoCambio
                : 3.82;
          return {
            ...parsed,
            exchange_rate: safeRate,
            declaration_year: parsed.declaration_year || new Date().getFullYear(),
            numeration_date: parsed.numeration_date || getLocalTodayInput(),
            correlative_number: parsed.correlative_number || defaultCorrelative(),
          };
        }
      } catch {
        // Ignorar error de JSON parse
      }
    }
    return {
      shipment_id: shipmentId || '',
      customs_code: '118',
      declaration_year: new Date().getFullYear(),
      correlative_number: defaultCorrelative(),
      numeration_date: getLocalTodayInput(),
      dispatch_mode: '00',
      channel: 'PENDIENTE',
      fob_total_usd: 0,
      freight_total_usd: 0,
      insurance_total_usd: 0,
      exchange_rate: tipoCambio && tipoCambio > 0 ? tipoCambio : 3.82,
      has_article_160_guarantee: false,
      items: [],
    };
  });

  useEffect(() => {
    if (tipoCambio && tipoCambio > 0) {
      setFormData((prev) => {
        if (prev.exchange_rate && prev.exchange_rate > 0) return prev;
        return { ...prev, exchange_rate: tipoCambio };
      });
    }
  }, [tipoCambio]);

  useEffect(() => {
    let isMounted = true;

    const populateFromRealSource = async () => {
      try {
        if (orderId) {
          const order = await importOrdersApi.getOrderById(orderId);
          if (isMounted && order && order.items && order.items.length > 0) {
            const mappedItems: RegisterDuaWizardItemPayload[] = order.items.map((it, idx) => {
              const qty = Number(it.quantity) || 1;
              const unitPrice = Number(it.unitPriceFob) || 0;
              const totalFob = Number(it.totalFob) || Number((qty * unitPrice).toFixed(2));
              return {
                series_order: idx + 1,
                product_code: it.productCode || `PROD-${idx + 1}`,
                hs_code: it.hsCode ? it.hsCode.replace(/\D/g, '').padEnd(10, '0').slice(0, 10) : '8471300000',
                commercial_description: it.description,
                goods_state: 'NUEVO' as const,
                tpi_code: '800',
                physical_quantity: qty,
                physical_unit: it.unitCode || 'NIU',
                net_weight_kg: Number((qty * 2.5).toFixed(2)) || 10,
                gross_weight_kg: Number((qty * 2.8).toFixed(2)) || 12,
                fob_usd: totalFob,
                ad_valorem_rate: 0,
              };
            });

            setFormData((prev) => {
              if (prev.items && prev.items.length > 0) return prev;
              return {
                ...prev,
                shipment_id: order.shipment?.id || prev.shipment_id || '',
                shipment_number: order.shipment?.shipment_number,
                shipment_status: order.shipment?.status,
                has_order_items: mappedItems.length > 0,
                supplier_name: order.supplierName,
                order_number: order.orderNumber,
                fob_total_usd:
                  Number(order.totalFob) ||
                  mappedItems.reduce((acc, i) => acc + i.fob_usd, 0),
                freight_total_usd: Number(order.estimatedFreight || 0),
                insurance_total_usd: Number(order.estimatedInsurance || 0),
                transport_doc_number: prev.transport_doc_number || order.proformaNumber || '',
                items: mappedItems,
              };
            });
            return;
          }
        }

        if (shipmentId) {
          const shipment: any = await customsShipmentsApi.getShipmentById(shipmentId);
          if (isMounted && shipment) {
            const firstOrder =
              Array.isArray(shipment.orders) && shipment.orders.length > 0
                ? shipment.orders[0]
                : null;
            const blDoc = Array.isArray(shipment.documents)
              ? shipment.documents.find((d: any) => d.document_type === 'TRA')
              : null;
            const manifestEvt = Array.isArray(shipment.events)
              ? shipment.events.find((e: any) =>
                  ['LLEGADA_MEDIO_TRANSPORTE', 'ARRIBO', 'TERMINO_DESCARGA'].includes(
                    String(e.event_type).toUpperCase()
                  ) && e.reference_code
                )
              : null;

            const orderItems = Array.isArray(firstOrder?.items) ? firstOrder.items : [];
            const mappedItems: RegisterDuaWizardItemPayload[] = orderItems.map(
              (it: any, idx: number) => {
                const qty = Number(it.quantity) || 1;
                const unitPrice = Number(it.unit_price_fob ?? it.unitPriceFob ?? 0);
                const totalFob =
                  Number(it.total_fob ?? it.totalFob ?? 0) ||
                  Number((qty * unitPrice).toFixed(2));
                const cleanHs = String(it.hs_code ?? it.hsCode ?? '').replace(/\D/g, '');
                return {
                  series_order: idx + 1,
                  product_code: it.product_code || it.productCode || `PROD-${idx + 1}`,
                  hs_code: cleanHs.length === 10 ? cleanHs : '8471300000',
                  commercial_description: it.description || 'Mercancía de importación',
                  goods_state: 'NUEVO' as const,
                  tpi_code: '800',
                  physical_quantity: qty,
                  physical_unit: it.unit_code || it.unitCode || 'NIU',
                  net_weight_kg: Number((qty * 2.5).toFixed(2)) || 10,
                  gross_weight_kg: Number((qty * 2.8).toFixed(2)) || 12,
                  fob_usd: totalFob,
                  ad_valorem_rate: 0,
                };
              }
            );

            const rawBl = blDoc?.document_number || shipment.transport_doc_number || '';
            const cleanBl = String(rawBl).replace(/\s+/g, '').toUpperCase();
            const rawManifest = manifestEvt?.reference_code || '';
            const cleanManifest = String(rawManifest)
              .replace(/\s+/g, '')
              .replace(/[^A-Za-z0-9-/]/g, '')
              .toUpperCase();

            setFormData((prev) => ({
              ...prev,
              shipment_id: shipment.id || shipmentId,
              shipment_number: shipment.shipment_number || prev.shipment_number,
              shipment_status: shipment.status || prev.shipment_status,
              transport_mode: shipment.transport_mode || prev.transport_mode,
              etd_date: shipment.etd_date
                ? String(shipment.etd_date).slice(0, 10)
                : prev.etd_date,
              has_inherited_bl: Boolean(cleanBl) || prev.has_inherited_bl,
              has_order_items:
                mappedItems.length > 0 || Boolean(prev.has_order_items),
              supplier_name:
                shipment.supplier?.business_name ||
                shipment.supplier_name ||
                firstOrder?.supplier_name ||
                prev.supplier_name,
              order_number: firstOrder?.order_number || shipment.order_reference || prev.order_number,
              broker_name:
                shipment.customs_broker?.business_name ||
                shipment.broker_name ||
                prev.broker_name,
              customs_code:
                shipment.destination_customs?.slice(0, 3) || prev.customs_code || '118',
              dispatch_mode:
                shipment.status === 'ARRIBADO' ? '00' : prev.dispatch_mode || '10',
              correlative_number: prev.correlative_number || defaultCorrelative(),
              numeration_date: prev.numeration_date || getLocalTodayInput(),
              exchange_rate:
                prev.exchange_rate && prev.exchange_rate > 0
                  ? prev.exchange_rate
                  : tipoCambio && tipoCambio > 0
                    ? tipoCambio
                    : 3.82,
              transport_doc_number: cleanBl || prev.transport_doc_number || '',
              manifest_number: cleanManifest || prev.manifest_number || '',
              fob_total_usd:
                prev.items && prev.items.length > 0
                  ? prev.fob_total_usd
                  : Number(firstOrder?.total_fob || 0) ||
                    mappedItems.reduce((acc, i) => acc + i.fob_usd, 0),
              freight_total_usd:
                prev.freight_total_usd || Number(firstOrder?.estimated_freight || 0),
              insurance_total_usd:
                prev.insurance_total_usd || Number(firstOrder?.estimated_insurance || 0),
              items:
                prev.items && prev.items.length > 0 ? prev.items : mappedItems,
            }));
          }
        }
      } catch {
        // Si no responde la API, mantener los valores en borrador
      }
    };

    if ((shipmentId || orderId) && (!formData.items || formData.items.length === 0 || !formData.shipment_number)) {
      void populateFromRealSource();
    }

    return () => {
      isMounted = false;
    };
  }, [orderId, shipmentId]);

  useEffect(() => {
    if (shipmentId || orderId) {
      try {
        localStorage.setItem(draftKey, JSON.stringify(formData));
      } catch {
        // Cuota excedida de LocalStorage
      }
    }
  }, [formData, draftKey, shipmentId, orderId]);

  const updateFormData = useCallback((partial: Partial<RegisterDuaWizardPayload>) => {
    setFormData((prev) => ({ ...prev, ...partial }));
  }, []);

  const clearDraft = useCallback(() => {
    localStorage.removeItem(draftKey);
    setCurrentStep(1);
    setFormData({
      shipment_id: shipmentId || '',
      customs_code: '118',
      declaration_year: new Date().getFullYear(),
      correlative_number: defaultCorrelative(),
      numeration_date: getLocalTodayInput(),
      dispatch_mode: '00',
      channel: 'PENDIENTE',
      fob_total_usd: 0,
      freight_total_usd: 0,
      insurance_total_usd: 0,
      exchange_rate: tipoCambio && tipoCambio > 0 ? tipoCambio : 3.82,
      has_article_160_guarantee: false,
      items: [],
    });
  }, [draftKey, shipmentId, tipoCambio]);

  const computeCalculatedInsurance = useCallback(() => {
    if ((formData.insurance_total_usd ?? 0) > 0) {
      return formData.insurance_total_usd ?? 0;
    }
    const items = formData.items ?? [];
    if (items.length === 0) return 0;

    let computed = 0;
    for (const item of items) {
      const tppsRate = catalogsApi.getTppsRate(item.hs_code || '84');
      computed += item.fob_usd * (tppsRate / 100);
    }
    return Number(computed.toFixed(2));
  }, [formData.insurance_total_usd, formData.items]);

  const registerDuaMutation = useMutation<
    CustomsDeclarationRecord,
    Error,
    RegisterDuaWizardPayload
  >({
    mutationFn: customsDeclarationsApi.registerDuaWizard,
    onSuccess: () => {
      localStorage.removeItem(draftKey);
      queryClient.invalidateQueries({ queryKey: ['customs-shipment', shipmentId] });
      queryClient.invalidateQueries({ queryKey: ['customs-shipments'] });
      queryClient.invalidateQueries({ queryKey: ['customs-declarations'] });
      queryClient.invalidateQueries({ queryKey: ['customs-declarations-list'] });
      queryClient.invalidateQueries({ queryKey: ['customs-settlements'] });
      queryClient.invalidateQueries({ queryKey: ['customs', 'orders'] });
    },
  });

  return {
    currentStep,
    setCurrentStep,
    nextStep: () => setCurrentStep((prev) => Math.min(prev + 1, 4)),
    prevStep: () => setCurrentStep((prev) => Math.max(prev - 1, 1)),
    formData,
    updateFormData,
    clearDraft,
    calculatedInsurance: computeCalculatedInsurance(),
    submitDuaWizard: registerDuaMutation.mutateAsync,
    isSubmitting: registerDuaMutation.isPending,
    submitError: registerDuaMutation.error,
    isSuccess: registerDuaMutation.isSuccess,
    declarationResult: registerDuaMutation.data,
  };
};
