import { apiClient } from '@/lib/axios';
import {
  type CustomsChannel,
  type CustomsDeclarationRecord,
  type CustomsSettlementRecord,
  type PaySettlementPayload,
  type RegisterDuaWizardPayload,
} from '../types';

export const normalizeSettlementRecord = (
  raw: Record<string, unknown>
): CustomsSettlementRecord => ({
  ...(raw as unknown as CustomsSettlementRecord),
  amount_usd: Number(raw.amount_usd ?? 0) || 0,
  amount_pen: Number(raw.amount_pen ?? 0) || 0,
});

export const normalizeDeclarationRecord = (
  input: Record<string, unknown>
): CustomsDeclarationRecord => {
  const unwrapped: Record<string, unknown> =
    input.declaration && typeof input.declaration === 'object'
      ? {
          ...(input.declaration as Record<string, unknown>),
          ...(input.taxBreakdown && typeof input.taxBreakdown === 'object'
            ? (input.taxBreakdown as Record<string, unknown>)
            : {}),
          settlements: input.settlements ?? (input.declaration as Record<string, unknown>).settlements,
        }
      : input;
  const raw: Record<string, unknown> = unwrapped;

  const fob = Number(raw.fob_total_usd ?? raw.fobTotalUsd ?? raw.fob_value_usd ?? raw.fobValueUsd ?? 0);
  const freight = Number(raw.freight_total_usd ?? raw.freightTotalUsd ?? raw.freight_value_usd ?? raw.freightValueUsd ?? 0);
  const insurance = Number(raw.insurance_total_usd ?? raw.insuranceTotalUsd ?? raw.insurance_value_usd ?? raw.insuranceValueUsd ?? 0);
  const cifUsd = Number(raw.cif_total_usd ?? raw.cifTotalUsd ?? raw.cif_value_usd ?? raw.cifValueUsd ?? (fob + freight + insurance));
  const tc = Number(raw.exchange_rate ?? raw.exchangeRate ?? 3.82);
  const cifPen = Number(raw.cif_total_pen ?? raw.cifTotalPen ?? raw.cif_value_pen ?? raw.cifValuePen ?? (cifUsd * tc));

  const adValoremPen = Number(
    raw.total_ad_valorem_pen ?? raw.totalAdValoremPen ?? raw.adValoremAmountPen ?? raw.adValoremPen ?? 0
  );
  const combinedIgvIpmPen = Number(raw.igv_ipm_amount_pen ?? raw.igvIpmAmountPen ?? 0);
  const igvPen = Number(
    raw.total_igv_pen ??
      raw.totalIgvPen ??
      raw.igvPen ??
      (combinedIgvIpmPen > 0 ? Number((combinedIgvIpmPen * (16 / 18)).toFixed(2)) : 0)
  );
  const ipmPen = Number(
    raw.total_ipm_pen ??
      raw.totalIpmPen ??
      raw.ipmPen ??
      (combinedIgvIpmPen > 0 ? Number((combinedIgvIpmPen - igvPen).toFixed(2)) : 0)
  );
  const perceptionPen = Number(
    raw.total_perception_pen ?? raw.totalPerceptionPen ?? raw.perceptionAmountPen ?? raw.perceptionPen ?? 0
  );
  const totalTaxesPen = Number(
    raw.total_customs_taxes_pen ??
      raw.totalCustomsTaxesPen ??
      raw.totalPayableToSunatPen ??
      (adValoremPen + igvPen + ipmPen + perceptionPen)
  );
  const settlementsArr = Array.isArray(raw.settlements) ? (raw.settlements as any[]) : undefined;
  const pendingDebtPen =
    raw.pending_debt_pen !== undefined
      ? Number(raw.pending_debt_pen)
      : raw.pendingDebtPen !== undefined
      ? Number(raw.pendingDebtPen)
      : settlementsArr
      ? settlementsArr
          .filter((s) => s.status !== 'PAGADA' && s.status !== 'ANULADA')
          .reduce((acc, s) => acc + Number(s.amount_pen ?? s.amountPen ?? 0), 0)
      : totalTaxesPen;

  let seriesList: any[] = [];
  if (Array.isArray(raw.series) && raw.series.length > 0) {
    seriesList = raw.series;
  } else if (Array.isArray(raw.items) && raw.items.length > 0) {
    seriesList = (raw.items as any[]).map((it, idx) => ({
      series_order: it.seriesOrder || it.series_order || it.itemOrder || it.item_order || idx + 1,
      product_code: it.productCode || it.product_code || it.itemCode || it.item_code || `PROD-${idx + 1}`,
      hs_code: it.hsCode || it.hs_code || '8471.30.00.00',
      commercial_description: it.commercialDescription || it.commercial_description || 'Mercancía importada',
      destination_type: it.destinationType || it.destination_type || 'MERCADERIA',
      physical_quantity: Number(it.quantity || it.physical_quantity || 1),
      physical_unit: it.unitCode || it.unit_code || 'NIU',
      net_weight_kg: Number(it.netWeightKg || it.net_weight_kg || 0),
      gross_weight_kg: Number(it.grossWeightKg || it.gross_weight_kg || 0),
      fob_usd: Number(it.fobTotalUsd || it.fob_total_usd || (Number(it.quantity || 0) * Number(it.fobUnitUsd || 0)) || 0),
      ad_valorem_rate: Number(it.adValoremRate ?? it.ad_valorem_rate ?? raw.adValoremRate ?? raw.ad_valorem_rate ?? 0),
    }));
  }

  const duaNum = String(raw.dua_number ?? raw.duaNumber ?? '');
  const duaParts = duaNum.split('-');

  return {
    id: String(raw.id || 'dam-001'),
    company_id: String(raw.company_id ?? raw.companyId ?? ''),
    shipment_id: String(raw.shipment_id ?? raw.shipmentId ?? ''),
    shipment_number: (raw.shipment_number ?? raw.shipmentNumber) as string | undefined,
    shipment_status: (raw.shipment_status ?? raw.shipmentStatus) as string | undefined,
    dua_number: duaNum,
    customs_code: String(raw.customs_code ?? raw.customsCode ?? raw.customsAgencyCode ?? duaParts[0] ?? '118'),
    declaration_year: Number(raw.declaration_year ?? raw.declarationYear ?? (Number(duaParts[1]) || new Date().getFullYear())),
    regime_code: String(raw.regime_code ?? raw.regimeCode ?? duaParts[2] ?? '10'),
    correlative_number: String(raw.correlative_number ?? raw.correlativeNumber ?? duaParts[3] ?? ''),
    numeration_date: String(raw.numeration_date ?? raw.numerationDate ?? new Date().toISOString()),
    dispatch_mode: (raw.dispatch_mode ?? raw.dispatchMode ?? '10') as any,
    channel: (raw.channel as CustomsChannel) || 'VERDE',
    transport_doc_number: String(raw.transport_doc_number ?? raw.transportDocNumber ?? ''),
    manifest_number:
      raw.manifest_number != null
        ? String(raw.manifest_number)
        : raw.manifestNumber != null
        ? String(raw.manifestNumber)
        : '',
    fob_total_usd: fob,
    freight_total_usd: freight,
    insurance_total_usd: insurance,
    cif_total_usd: cifUsd,
    exchange_rate: tc,
    cif_total_pen: cifPen,
    total_ad_valorem_pen: adValoremPen,
    total_igv_pen: igvPen,
    total_ipm_pen: ipmPen,
    total_perception_pen: perceptionPen,
    total_customs_taxes_pen: totalTaxesPen,
    pending_debt_pen: Number(pendingDebtPen.toFixed(2)),
    has_article_160_guarantee: Boolean(
      raw.has_article_160_guarantee ?? raw.hasArticle160Guarantee ?? false
    ),
    version: Number(raw.version ?? 1),
    created_at: String(raw.created_at ?? raw.createdAt ?? new Date().toISOString()),
    series: seriesList,
    settlements: settlementsArr as any,
    supplier_name: (raw.supplier_name ?? raw.supplierName) as string | undefined,
    supplier_tax_id: (raw.supplier_tax_id ?? raw.supplierTaxId) as string | undefined,
    supplier_country: (raw.supplier_country ?? raw.supplierCountry) as string | undefined,
    commercial_invoice_number: (raw.commercial_invoice_number ?? raw.commercialInvoiceNumber ?? raw.invoice_number) as string | undefined,
    incoterm: (raw.incoterm ?? raw.incoterms) as string | undefined,
  };
};

export const customsDeclarationsApi = {
  /**
   * Registra y numera la DAM oficial mediante el Asistente Wizard en 4 Pasos.
   */
  registerDuaWizard: async (
    payload: RegisterDuaWizardPayload
  ): Promise<CustomsDeclarationRecord> => {
    const customsCode = String(payload.customs_code || '118').trim().slice(0, 3);
    const year = Number(payload.declaration_year) || new Date().getFullYear();
    const correlative = String(payload.correlative_number || '004200')
      .replace(/\D/g, '')
      .padStart(6, '0')
      .slice(-6);
    const duaNumber = `${customsCode}-${year}-10-${correlative}`;

    const mappedItems = (payload.items || []).map((it, idx) => {
      const qty = Number(it.physical_quantity) || 1;
      const unitFob = Number((Number(it.fob_usd || 0) / qty).toFixed(4));
      return {
        item_order: idx + 1,
        series_order: it.series_order || idx + 1,
        product_code: it.product_code || `PROD-${idx + 1}`,
        hs_code: String(it.hs_code || '').replace(/\D/g, ''),
        commercial_description: it.commercial_description,
        goods_state: it.goods_state || 'NUEVO',
        quantity: qty,
        unit_code: it.physical_unit || 'NIU',
        net_weight_kg: Number(it.net_weight_kg || 0),
        gross_weight_kg: Number(it.gross_weight_kg || 0),
        fob_unit_usd: unitFob > 0 ? unitFob : 0.01,
      };
    });

    const computedFobHeader = Number(
      mappedItems
        .reduce((sum, item) => sum + Number((item.quantity * item.fob_unit_usd).toFixed(2)), 0)
        .toFixed(2)
    );
    const highestAdValorem = Math.max(
      0,
      ...(payload.items || []).map((it) => Number(it.ad_valorem_rate || 0))
    );
    const numerationIso = payload.numeration_date
      ? payload.numeration_date.includes('T')
        ? payload.numeration_date
        : `${payload.numeration_date}T12:00:00.000Z`
      : new Date().toISOString();

    const dtoPayload = {
      shipment_id: payload.shipment_id || undefined,
      dua_number: duaNumber,
      customs_agency_code: customsCode,
      regime_code: '10',
      dispatch_mode: payload.dispatch_mode || '10',
      numeration_date: numerationIso,
      fob_value_usd: computedFobHeader > 0 ? computedFobHeader : Number(payload.fob_total_usd || 0),
      freight_value_usd: Number(payload.freight_total_usd || 0),
      insurance_value_usd: Number(payload.insurance_total_usd || 0),
      exchange_rate: Number(payload.exchange_rate || 3.82),
      ad_valorem_rate: highestAdValorem,
      perception_rate: 3.5,
      transport_doc_number: payload.transport_doc_number || undefined,
      manifest_number: payload.manifest_number || undefined,
      channel: payload.channel || 'PENDIENTE',
      items: mappedItems,
    };

    const response = await apiClient.post<Record<string, unknown>>(
      '/customs/declarations/wizard',
      dtoPayload
    );
    return normalizeDeclarationRecord(response.data);
  },

  /**
   * Consulta las declaraciones aduaneras registradas de la empresa activa desde el backend.
   */
  getDeclarations: async (): Promise<CustomsDeclarationRecord[]> => {
    const response = await apiClient.get<Record<string, unknown>[]>('/customs/declarations');
    const list = Array.isArray(response.data) ? response.data : [];
    return list.map(normalizeDeclarationRecord);
  },

  /**
   * Consulta el detalle completo de una DAM con sus series y liquidaciones con CDA.
   */
  getDeclarationById: async (id: string): Promise<CustomsDeclarationRecord> => {
    const response = await apiClient.get<Record<string, unknown>>(`/customs/declarations/${id}`);
    return normalizeDeclarationRecord(response.data);
  },

  /**
   * Asigna o simula el Canal de Control SUNAT (VERDE / NARANJA / ROJO) para una DAM.
   */
  assignChannel: async (
    declarationId: string,
    payload: { channel?: 'VERDE' | 'NARANJA' | 'ROJO' | 'AUTO'; notes?: string }
  ): Promise<{
    id: string;
    dua_number: string;
    channel: CustomsChannel;
    levante_granted: boolean;
    message: string;
  }> => {
    const response = await apiClient.post(
      `/customs/declarations/${declarationId}/channel`,
      payload
    );
    return response.data;
  },

  /**
   * Autoriza el Levante SUNAT tras el pago completo del CDA (y revisión documental/física).
   */
  grantRelease: async (
    declarationId: string,
    payload?: { inspection_notes?: string }
  ): Promise<{
    id: string;
    dua_number: string;
    shipment_id: string;
    shipment_status: string;
    levante_granted: boolean;
    message: string;
  }> => {
    const response = await apiClient.post(
      `/customs/declarations/${declarationId}/release`,
      payload || {}
    );
    return response.data;
  },

  /**
   * Obtiene todas las liquidaciones tributarias (pendientes y pagadas) de la empresa activa.
   */
  getAllSettlements: async (): Promise<CustomsSettlementRecord[]> => {
    const response = await apiClient.get<Record<string, unknown>[]>('/customs/settlements');
    return Array.isArray(response.data) ? response.data.map(normalizeSettlementRecord) : [];
  },

  /**
   * Obtiene la lista de liquidaciones de cobranza tributaria pendientes de pago desde el backend.
   */
  getPendingSettlements: async (): Promise<CustomsSettlementRecord[]> => {
    const response = await apiClient.get<Record<string, unknown>[]>('/customs/settlements/pending');
    return Array.isArray(response.data) ? response.data.map(normalizeSettlementRecord) : [];
  },

  /**
   * Obtiene las liquidaciones asociadas a una DAM específica desde el backend.
   */
  getSettlementsByDeclaration: async (
    declarationId: string
  ): Promise<CustomsSettlementRecord[]> => {
    const response = await apiClient.get<Record<string, unknown>[]>(
      `/customs/settlements/declaration/${declarationId}`
    );
    return Array.isArray(response.data) ? response.data.map(normalizeSettlementRecord) : [];
  },

  /**
   * Envía la liquidación CDA a Cuentas por Pagar (Compras) dejándola vinculada hasta su pago en Compras.
   */
  sendSettlementToPayables: async (
    settlementId: string
  ): Promise<{
    settlement: CustomsSettlementRecord;
    payable_id: string;
    payable_number: string;
    status: string;
    message: string;
  }> => {
    const response = await apiClient.post(
      `/customs/settlements/${settlementId}/send-to-payables`,
      {}
    );
    return response.data;
  },

  /**
   * Asienta el pago bancario Teledespacho de una liquidación aduanera.
   */
  paySettlement: async (
    settlementId: string,
    payload: PaySettlementPayload
  ): Promise<{ message: string; levante_granted: boolean }> => {
    const response = await apiClient.post<{ message: string; levante_granted: boolean }>(
      `/customs/settlements/${settlementId}/pay`,
      payload
    );
    return response.data;
  },

  /**
   * Carga y asocia un documento oficial DAM (Formatos A, B, C o Sustento).
   */
  uploadDocument: async (
    declarationId: string,
    payload: {
      format_type: string;
      document_number?: string;
      file_name: string;
      storage_url: string;
      mime_type?: string;
      file_size_bytes?: number;
      uploaded_by?: string;
    }
  ) => {
    const response = await apiClient.post(
      `/customs/declarations/${declarationId}/documents`,
      payload
    );
    return response.data;
  },

  /**
   * Obtiene los documentos oficiales adjuntos a la declaración.
   */
  getDocuments: async (declarationId: string) => {
    const response = await apiClient.get<Array<{
      id: string;
      format_type: string;
      document_number?: string;
      file_name: string;
      storage_url: string;
      mime_type?: string;
      created_at: string;
    }>>(`/customs/declarations/${declarationId}/documents`);
    return response.data;
  },

  /**
   * Simulación matemática pura de tributos sin persistencia en base de datos.
   */
  simulateTaxes: async (payload: Record<string, unknown>): Promise<Record<string, unknown>> => {
    const response = await apiClient.post<Record<string, unknown>>('/customs/calculate', payload);
    return response.data;
  },
};
