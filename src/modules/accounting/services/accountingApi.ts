import { apiClient } from '@/lib/axios';
import { cachedGet } from '@/lib/offlineCache';
import {
  type AccountingAccount,
  type AccountingGlobalMapping,
  type UpdateAccountResponse,
  type ClosingPreview,
  type AccountingEntry,
  type AccountingPeriod,
  type CreateAccountingEntryInput,
  type LedgerResponse,
  type TrialBalanceResponse,
  type IncomeStatementResponse,
  type BalanceSheetResponse,
  type PleExportConfig,
} from '../types/accounting.types';

export interface TreasuryAccount {
  id: string;
  code: string;
  name: string;
  kind: 'CAJA' | 'BANCO';
  currency: string;
  bankCode?: string;
  bankName?: string;
  accountNumber?: string;
  isActive: boolean;
}

/** Hallazgo de la auditoría contable. */
export interface AuditIssue {
  severity: 'ERROR' | 'WARN';
  code: string;
  process?: string;
  lineOrder?: number;
  accountCode?: string;
  message: string;
}

export interface AuditEntryIssue {
  id: string;
  entryNumber: number;
  period: string;
  sourceModule: string;
  sourceReferenceId: string | null;
  debe: number;
  haber: number;
  diferencia: number;
  detalle: string;
}

export interface AuditInvoiceIssue {
  id: string;
  numero: string;
  tipoComprobante: string;
  fechaEmision: string;
  total: number;
  detalle: string;
}

export interface AuditPurchaseIssue {
  id: string;
  numero: string;
  documento: string;
  proveedor: string;
  fecha: string;
  total: number;
  detalle: string;
}

export interface AuditCollectionIssue {
  id: string;
  invoiceId: string;
  comprobante: string;
  cliente: string;
  fecha: string;
  monto: number;
  detalle: string;
}

export interface AuditExpenseIssue {
  id: string;
  descripcion: string;
  proveedor: string;
  documento: string;
  fecha: string;
  total: number;
  detalle: string;
}

export interface AccountingAudit {
  companyId: string;
  period: string | null;
  generatedAt: string;
  ok: boolean;
  catalogo: { total: number; activas: number };
  reglas: { procesos: string[]; total: number; issues: AuditIssue[] };
  mapeos: { total: number; issues: AuditIssue[] };
  asientos: {
    revisados: number;
    truncado: boolean;
    descuadrados: AuditEntryIssue[];
    sinLineas: AuditEntryIssue[];
    duplicados: Array<{ sourceModule: string; sourceReferenceId: string; asientos: number; detalle: string }>;
    conCuentaInvalida: Array<{ id: string; entryNumber: number; issues: AuditIssue[] }>;
  };
  comprobantes: {
    revisados: number;
    truncado: boolean;
    sinAsiento: AuditInvoiceIssue[];
    sinCosto: AuditInvoiceIssue[];
  };
  compras: {
    revisadas: number;
    truncado: boolean;
    sinAsiento: AuditPurchaseIssue[];
  };
  gastos: {
    revisados: number;
    truncado: boolean;
    sinAsiento: AuditExpenseIssue[];
  };
  cobros: {
    deComprobantesAnulados: AuditCollectionIssue[];
  };
  resumen: { errors: number; warnings: number };
}

export interface RegularizationResult {
  dryRun: boolean;
  revisados: number;
  pendientes: number;
  regularizados: number;
  omitidos: number;
  fallidos: Array<{ id: string; numero: string; tipoComprobante: string; motivo: string }>;
  detalle: Array<{ id: string; numero: string; tipoComprobante: string }>;
}

export const accountingApi = {
  getEntries: async (period?: string): Promise<AccountingEntry[]> => {
    return cachedGet(`accounting-entries:${period ?? 'actual'}`, async () => {
      const response = await apiClient.get<AccountingEntry[]>('/accounting/entries', {
        params: { period },
      });
      return response.data;
    });
  },

  createEntry: async (entry: CreateAccountingEntryInput): Promise<AccountingEntry> => {
    const response = await apiClient.post<AccountingEntry>('/accounting/entries', entry);
    return response.data;
  },

  createAccount: async (payload: { code: string; name: string; parentCode?: string }): Promise<AccountingAccount> => {
    const response = await apiClient.post<AccountingAccount>('/accounting/accounts', payload);
    return response.data;
  },

  getRules: async (): Promise<AccountingRule[]> => {
    const response = await apiClient.get<AccountingRule[]>('/accounting/rules');
    return response.data;
  },

  upsertRule: async (payload: AccountingRuleInput): Promise<AccountingRule> => {
    const response = await apiClient.put<AccountingRule>('/accounting/rules', payload);
    return response.data;
  },

  /** Cambia el nombre, el tipo y/o el estado de una cuenta del catálogo. */
  updateAccount: async (
    code: string,
    cambios: { name?: string; element?: string; isActive?: boolean },
  ): Promise<UpdateAccountResponse> => {
    const response = await apiClient.patch<UpdateAccountResponse>(
      `/accounting/accounts/${encodeURIComponent(code)}`,
      cambios,
    );
    return response.data;
  },

  getAccounts: async (opciones?: { includeInactive?: boolean }): Promise<AccountingAccount[]> => {
    const key = opciones?.includeInactive ? 'accounting-accounts-all' : 'accounting-accounts';
    return cachedGet(key, async () => {
      const response = await apiClient.get<AccountingAccount[]>('/accounting/accounts', {
        params: opciones?.includeInactive ? { includeInactive: 'true' } : undefined,
      });
      return response.data;
    });
  },

  /** Catálogo PCGE desde el endpoint en español que publica el backend. */
  getPlanCuentas: async (): Promise<AccountingAccount[]> => {
    const response = await apiClient.get<AccountingAccount[]>('/contabilidad/plan-cuentas');
    return response.data;
  },

  /** Mapeo contable global por proceso/rol (cuentas heredadas). */
  getAccountingMappings: async (): Promise<AccountingGlobalMapping[]> => {
    const response = await apiClient.get<Array<Record<string, unknown>>>('/accounting/mappings');
    const text = (value: unknown): string => (typeof value === 'string' ? value : '');
    return response.data.map((item) => ({
      processCode: text(item.process_code ?? item.processCode),
      roleCode: text(item.role_code ?? item.roleCode),
      accountCode: text(item.account_code ?? item.accountCode),
      description: text(item.description),
      isCustom: item.is_custom === true || item.isCustom === true,
    }));
  },

  getPeriods: async (): Promise<AccountingPeriod[]> => {
    return cachedGet('accounting-periods', async () => {
      const response = await apiClient.get<AccountingPeriod[]>('/accounting/periods');
      return response.data;
    });
  },

  openPeriod: async (year: number, month: number): Promise<AccountingPeriod> => {
    const response = await apiClient.post<AccountingPeriod>('/accounting/periods', { year, month });
    return response.data;
  },

  /** Borra un período sin asientos. El backend rechaza los que tienen movimientos. */
  deletePeriod: async (period: string): Promise<{ period: string; deleted: boolean }> => {
    const response = await apiClient.delete<{ period: string; deleted: boolean }>(
      `/accounting/periods/${encodeURIComponent(period)}`,
    );
    return response.data;
  },

  generateClosingEntry: async (year: number): Promise<{ resultado: number; totalIngresos: number; totalGastos: number }> => {
    const response = await apiClient.post(`/accounting/closing-entry/${year}`);
    return response.data;
  },

  openFiscalYear: async (year: number): Promise<AccountingPeriod[]> => {
    const response = await apiClient.post<AccountingPeriod[]>(`/accounting/periods/year/${year}/open`);
    return response.data;
  },

  closeAnnual: async (year: number): Promise<{ closingEntryCreated: boolean; periods: AccountingPeriod[] }> => {
    const { data } = await apiClient.post(`/accounting/periods/year/${year}/close-annual`);
    return data;
  },

  /** Vista previa del cierre: ingresos, gastos y resultado del ejercicio. */
  getClosingPreview: async (year: number): Promise<ClosingPreview> => {
    const response = await apiClient.get<ClosingPreview>(`/accounting/closing-preview/${year}`);
    return response.data;
  },

  closeFiscalYear: async (year: number): Promise<AccountingPeriod[]> => {
    const response = await apiClient.post<AccountingPeriod[]>(`/accounting/periods/year/${year}/close`);
    return response.data;
  },

  closePeriod: async (period: string): Promise<AccountingPeriod> => {
    const response = await apiClient.post<AccountingPeriod>(`/accounting/periods/${period}/close`);
    return response.data;
  },

  /**
   * Reabre un período cerrado. El motivo es obligatorio y queda auditado en el
   * backend; devuelve advertencias sobre períodos posteriores.
   */
  reopenPeriod: async (
    period: string,
    motivo: string,
    opciones: { anularCierre?: boolean } = {},
  ): Promise<{ period: AccountingPeriod; advertencias: string[] }> => {
    const response = await apiClient.post<{ period: AccountingPeriod; advertencias: string[] }>(
      `/accounting/periods/${period}/reopen`,
      { motivo, ...(opciones.anularCierre ? { anularCierre: true } : {}) },
    );
    return response.data;
  },

  getLedger: async (
    period: string,
    accountCode: string,
    opciones: { soloDirectos?: boolean; desde?: string; hasta?: string } = {},
  ): Promise<LedgerResponse> => {
    const soloDirectos = opciones.soloDirectos === true;
    const desde = opciones.desde?.trim() ?? '';
    const hasta = opciones.hasta?.trim() ?? '';
    const clave = `accounting-ledger:${period}:${accountCode}:${soloDirectos}:${desde}:${hasta}`;
    return cachedGet(clave, async () => {
      const response = await apiClient.get<LedgerResponse>('/accounting/ledger', {
        params: {
          period,
          accountCode,
          ...(soloDirectos ? { soloDirectos: 'true' } : {}),
          ...(desde && hasta ? { desde, hasta } : {}),
        },
      });
      return response.data;
    });
  },

  /** Códigos de cuenta con movimientos en el período. */
  getAccountsWithMovements: async (period: string): Promise<string[]> => {
    const response = await apiClient.get<string[]>('/accounting/accounts/with-movements', {
      params: { period },
    });
    return response.data;
  },

  getIgvReconciliation: async (period: string) => {
    const { data } = await apiClient.get('/accounting/reconciliation/igv', { params: { period } });
    return data as { period: string; sales: { igv: number }; purchases: { igv: number }; expenses: { igv: number }; expected: number; accounting: number; difference: number; reconciled: boolean };
  },

  getTrialBalance: async (period: string): Promise<TrialBalanceResponse> => {
    return cachedGet(`accounting-trial-balance:${period}`, async () => {
      const response = await apiClient.get<TrialBalanceResponse>('/accounting/trial-balance', {
        params: { period },
      });
      return response.data;
    });
  },

  getIncomeStatement: async (period: string): Promise<IncomeStatementResponse> => {
    return cachedGet(`accounting-income-statement:${period}`, async () => {
      const response = await apiClient.get<IncomeStatementResponse>('/accounting/income-statement', {
        params: { period },
      });
      return response.data;
    });
  },

  getBalanceSheet: async (period: string): Promise<BalanceSheetResponse> => {
    return cachedGet(`accounting-balance-sheet:${period}`, async () => {
      const response = await apiClient.get<BalanceSheetResponse>('/accounting/balance-sheet', {
        params: { period },
      });
      return response.data;
    });
  },

/** Subcuentas de caja/banco configuradas por la empresa. */
  getTreasuryAccounts: async (): Promise<TreasuryAccount[]> => {
    const { data } = await apiClient.get<TreasuryAccount[]>('/accounting/treasury-accounts');
    return data;
  },

  createTreasuryAccount: async (payload: {
    code: string;
    name: string;
    kind?: 'CAJA' | 'BANCO';
    currency?: string;
    bankCode?: string;
    bankName?: string;
    accountNumber?: string;
  }): Promise<TreasuryAccount> => {
    const { data } = await apiClient.post<TreasuryAccount>('/accounting/treasury-accounts', payload);
    return data;
  },

  updateTreasuryAccount: async (
    id: string,
    payload: {
      name?: string;
      kind?: 'CAJA' | 'BANCO';
      currency?: string;
      bankCode?: string;
      bankName?: string;
      accountNumber?: string;
      isActive?: boolean;
    },
  ): Promise<TreasuryAccount> => {
    const { data } = await apiClient.put<TreasuryAccount>(`/accounting/treasury-accounts/${id}`, payload);
    return data;
  },
  /**
   * Auditoría contable (solo lectura): reglas inválidas, asientos descuadrados o
   * duplicados y comprobantes aceptados sin asiento o sin costo.
   */
  getAudit: async (period?: string): Promise<AccountingAudit> => {
    const { data } = await apiClient.get<AccountingAudit>('/accounting/audit', { params: { period } });
    return data;
  },

  /**
   * Regulariza comprobantes aceptados sin asiento. Trabaja en seco por defecto;
   * solo escribe si se envía `dryRun: false`.
   */
  regularizarComprobantes: async (
    options: { dryRun?: boolean; limit?: number; ids?: string[] } = {},
  ): Promise<RegularizationResult> => {
    const { data } = await apiClient.post<RegularizationResult>('/invoices/accounting/reprocess', options);
    return data;
  },

  exportPleBook: async (config: PleExportConfig): Promise<Blob> => {
    const response = await apiClient.post('/accounting/ple/export', config, {
      responseType: 'blob',
    });
    return response.data;
  },
};

export interface AccountingRule {
  id: string;
  process_code: string;
  document_type: string;
  line_order: number;
  account_code: string;
  side: 'DEBE' | 'HABER';
  base_calculation: string;
  description?: string | null;
  is_active: boolean;
  /** Auditoría de la última modificación (si existe). */
  updated_at?: string | null;
  updated_by?: string | null;
}

export interface AccountingRuleInput {
  processCode: string;
  documentType?: string;
  lineOrder: number;
  accountCode: string;
  side: 'DEBE' | 'HABER';
  baseCalculation: string;
  description?: string;
}
