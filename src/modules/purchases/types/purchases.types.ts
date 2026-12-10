export interface PurchaseItemPayload {
  sku: string;
  quantity: number;
  receivedQuantity?: number;
  unitCost: number;
  description?: string;
}

export interface CreatePurchasePayload {
  supplierDocNumber: string;
  supplierName: string;
  supplierId?: string;
  documentTypeCode: string;
  documentSerial: string;
  documentNumber: string;
  issueDate: string;
  warehouseCode?: string;
  currencyCode?: string;
  /** Los costos unitarios del comprobante ya incluyen IGV (18 %). */
  pricesIncludeIgv?: boolean;
  responsible?: string;
  notes?: string;
  shipmentId?: string;
  items: PurchaseItemPayload[];
}

export interface PurchaseItemRecord {
  id: string;
  sku: string;
  description: string;
  quantity: number;
  receivedQuantity?: number;
  unitCost: number;
  subtotal: number;
  igvAmount: number;
  totalAmount: number;
}

export interface PurchaseRecord {
  id: string;
  purchaseNumber: string;
  supplierDocNumber: string;
  supplierName: string;
  documentTypeCode: string;
  documentSerial: string;
  documentNumber: string;
  issueDate: string;
  createdAt?: string;
  warehouseCode: string;
  currencyCode: string;
  exchangeRate?: number;
  netAmount: number;
  igvAmount: number;
  totalAmount: number;
  paidAmount: number;
  creditAmount?: number;
  pendingAmount: number;
  status: 'PENDIENTE' | 'PENDIENTE_COMPRA' | 'PAGO_PARCIAL' | 'PAGADA' | 'ANULADA';
  receptionStatus?: 'PENDIENTE' | 'PARCIAL' | 'RECIBIDA';
  hasDifferences?: boolean;
  notes?: string | null;
  responsible?: string | null;
  isImportOrder?: boolean;
  importOrderStatus?: string;
  incoterm?: string;
  portOfOrigin?: string | null;
  portOfDestination?: string | null;
  transportMode?: string;
  proformaNumber?: string | null;
  purchaseDocNumber?: string | null;
  purchaseDocUrl?: string | null;
  purchaseConfirmedAt?: string | null;
  purchaseConfirmedBy?: string | null;
  quotationNumber?: string | null;
  awardReason?: string | null;
  supplierEmail?: string | null;
  supplierPhone?: string | null;
  supplierAddress?: string | null;
  supplierBankName?: string | null;
  supplierBankSwift?: string | null;
  supplierBankIban?: string | null;
  supplierBankAccount?: string | null;
  supplierBankCurrency?: string | null;
  totalFob?: number;
  estimatedFreight?: number;
  estimatedInsurance?: number;
  documents?: Array<{ id: string; document_type?: string; document_number?: string; file_name?: string; storage_url?: string }>;
  itemsCount: number;
  items: PurchaseItemRecord[];
}

export interface PurchasePaymentRecord {
  id: string;
  date: string;
  amount: number;
  paymentMethod: string;
  bankName?: string | null;
  concept: string;
}

export interface PayPurchasePayload {
  amount?: number;
  paymentDate?: string;
  paymentMethod?: string;
  bankName?: string;
  treasuryAccountId?: string;
  referenceNumber?: string;
  documentUrl?: string;
  documentFileName?: string;
}

export interface ConfirmImportPurchasePayload {
  purchaseDocNumber?: string;
  purchaseDocUrl?: string;
  documentFileName?: string;
  paidAmount?: number;
  paymentDate?: string;
  paymentMethod?: string;
  bankName?: string;
  treasuryAccountId?: string;
  notes?: string;
}

