import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CreditCard,
  Receipt,
  Plus,
  Search,
  Eye,
  History,
  AlertCircle,
  PackageCheck,
  Ship,
  XCircle,
  CheckCircle2,
} from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { accountingApi } from '@/modules/accounting/services/accountingApi';
import {
  Badge,
  Button,
  Card,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Page,
  PageHeader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui';
import { purchasesApi } from '../services/purchasesApi';
import type { PurchaseRecord, PurchasePaymentRecord } from '../types/purchases.types';
import { NationalPurchaseModal } from '../components/NationalPurchaseModal';
import { PurchaseDetailModal } from '../components/PurchaseDetailModal';
import { formatDateTimeToPeru } from '@/lib/formatters';
import { accountingApi } from '@/modules/accounting/services/accountingApi';
import { catalogsApi } from '@/modules/customs/services/catalogsApi';

const formatMoney = (n: number, currency = 'PEN') =>
  `${currency === 'USD' ? '$' : currency === 'EUR' ? '€' : 'S/'} ${Number(n || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function PurchasesPage() {
  const queryClient = useQueryClient();

  // Estados de control de modales
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [confirmImportTarget, setConfirmImportTarget] = useState<PurchaseRecord | null>(null);
  const [confirmDocNumber, setConfirmDocNumber] = useState('');
  const [confirmPaidAmount, setConfirmPaidAmount] = useState('');
  const [confirmMethod, setConfirmMethod] = useState('TRANSFERENCIA');
  const [confirmBank, setConfirmBank] = useState('');
  const [confirmTreasuryId, setConfirmTreasuryId] = useState('');
  const [confirmManualBank, setConfirmManualBank] = useState(false);
  const [confirmDocUrl, setConfirmDocUrl] = useState('');
  const [confirmDocFileName, setConfirmDocFileName] = useState('');
  const [confirmNotes, setConfirmNotes] = useState('');
  const [purchaseFeedback, setPurchaseFeedback] = useState<string | null>(null);
  const [detailPurchase, setDetailPurchase] = useState<PurchaseRecord | null>(null);
  const [paymentPurchase, setPaymentPurchase] = useState<PurchaseRecord | null>(null);
  const [paymentHistory, setPaymentHistory] = useState<PurchasePaymentRecord[] | null>(null);
  const [receiveTarget, setReceiveTarget] = useState<PurchaseRecord | null>(null);
  const [creditTarget, setCreditTarget] = useState<PurchaseRecord | null>(null);
  const [creditAmount, setCreditAmount] = useState('');
  const [creditReason, setCreditReason] = useState('FALTANTE');
  const [receiveQty, setReceiveQty] = useState<Record<string, string>>({});
  const [rejectQty, setRejectQty] = useState<Record<string, string>>({});
  const [rejectReason, setRejectReason] = useState<Record<string, string>>({});
  const abrirRecepcion = (p: PurchaseRecord) => {
    setReceiveTarget(p);
    setReceiveQty(Object.fromEntries(p.items.map((i) => [i.id, String(Math.max(0, i.quantity - (i.receivedQuantity ?? 0)))])));
  };
  const anular = useMutation({
    mutationFn: (id: string) => purchasesApi.cancelPurchase(id),
    onSuccess: () => { void refetch(); void queryClient.invalidateQueries({ queryKey: ['purchase-payables'] }); void queryClient.invalidateQueries({ queryKey: ['accounting-entries'] }); },
    onError: (e: any) => setErrorMessage(e?.response?.data?.message ?? 'No se pudo anular la compra.'),
  });

  const notaCredito = useMutation({
    mutationFn: () => purchasesApi.createCreditNote(creditTarget!.id, { amount: Number(creditAmount), reason: creditReason }),
    onSuccess: async () => { setCreditTarget(null); setCreditAmount(''); void refetch(); void queryClient.invalidateQueries({ queryKey: ['accounting-entries'] }); },
    onError: (e: any) => setErrorMessage(e?.response?.data?.message ?? 'No se pudo registrar la nota de crédito.'),
  });

  const recepcion = useMutation({
    mutationFn: () => purchasesApi.receivePurchase(receiveTarget!.id, { items: receiveTarget!.items.map((i) => ({ itemId: i.id, quantity: Number(receiveQty[i.id] ?? 0), rejectedQuantity: Number(rejectQty[i.id] ?? 0), ...(Number(rejectQty[i.id] ?? 0) > 0 ? { reason: rejectReason[i.id] ?? 'NO_CONFORME' } : {}) })).filter((i) => i.quantity > 0 || (i.rejectedQuantity ?? 0) > 0) }),
    onSuccess: () => { setReceiveTarget(null); setReceiveQty({}); setRejectQty({}); setRejectReason({}); void refetch(); void queryClient.invalidateQueries({ queryKey: ['purchase-payables'] }); void queryClient.invalidateQueries({ queryKey: ['inventory-stocks'] }); void queryClient.invalidateQueries({ queryKey: ['inventory-movements'] }); void queryClient.invalidateQueries({ queryKey: ['accounting-entries'] }); },
  });

  // Estados para formulario de pago
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('TRANSFERENCIA');
  const [paymentBank, setPaymentBank] = useState('');
  const [paymentTreasuryId, setPaymentTreasuryId] = useState('');
  const [paymentManualBank, setPaymentManualBank] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const { data: treasuryAccounts = [] } = useQuery({
    queryKey: ['treasury-accounts'],
    queryFn: async () => {
      try {
        return await accountingApi.getTreasuryAccounts();
      } catch {
        return [];
      }
    },
    retry: false,
  });

  const { data: catalogBanks = [] } = useQuery({
    queryKey: ['customs', 'catalogs', 'banks'],
    queryFn: async () => {
      try {
        return await catalogsApi.getAuthorizedBanks();
      } catch {
        return [];
      }
    },
    retry: false,
  });

  const bankCatalogOptions = useMemo(() => {
    if (catalogBanks.length > 0) return catalogBanks;
    return [
      { code: '002', name: 'Banco de Crédito del Perú (BCP)' },
      { code: '003', name: 'Interbank' },
      { code: '009', name: 'Scotiabank Perú' },
      { code: '011', name: 'BBVA Perú' },
      { code: '018', name: 'Banco de la Nación' },
    ];
  }, [catalogBanks]);

  const activeBankAccounts = useMemo(
    () => treasuryAccounts.filter((t) => t.isActive && t.kind === 'BANCO'),
    [treasuryAccounts],
  );
  const activeCashAccounts = useMemo(
    () => treasuryAccounts.filter((t) => t.isActive && t.kind === 'CAJA'),
    [treasuryAccounts],
  );

  const confirmImportMutation = useMutation({
    mutationFn: () =>
      purchasesApi.confirmImportPurchase(confirmImportTarget!.id, {
        purchaseDocNumber: confirmDocNumber.trim() || undefined,
        paidAmount: confirmPaidAmount.trim() !== '' ? Number(confirmPaidAmount) : 0,
        paymentMethod: Number(confirmPaidAmount) > 0 ? confirmMethod : undefined,
        bankName: Number(confirmPaidAmount) > 0 && confirmMethod !== 'EFECTIVO' ? confirmBank.trim() || undefined : undefined,
        treasuryAccountId: Number(confirmPaidAmount) > 0 && confirmTreasuryId ? confirmTreasuryId : undefined,
        purchaseDocUrl: confirmDocUrl.trim() || undefined,
        documentFileName: confirmDocFileName.trim() || undefined,
        notes: confirmNotes.trim() || undefined,
      }),
    onSuccess: async (res) => {
      const targetOrder = confirmImportTarget;
      setConfirmImportTarget(null);
      setErrorMessage(null);
      setPurchaseFeedback(
        `Compra al exterior ${targetOrder?.purchaseNumber ?? ''} confirmada (${res.purchaseDocNumber || 'OC'}). Importaciones ya puede iniciar la trazabilidad aduanera.`,
      );
      await queryClient.invalidateQueries({ queryKey: ['purchases-module-list'] });
      await queryClient.invalidateQueries({ queryKey: ['import-orders'] });
      await queryClient.invalidateQueries({ queryKey: ['purchase-payables'] });
      await queryClient.invalidateQueries({ queryKey: ['accounting-entries'] });
    },
    onError: (e: any) => {
      setErrorMessage(
        e?.response?.data?.message || 'No se pudo confirmar la compra al exterior.',
      );
    },
  });

  const handleOpenConfirmImport = (p: PurchaseRecord) => {
    setConfirmImportTarget(p);
    setConfirmDocNumber(p.proformaNumber || p.purchaseNumber);
    const total = p.pendingAmount ?? p.totalAmount - (p.paidAmount ?? 0);
    setConfirmPaidAmount(total > 0 ? String(total.toFixed(2)) : '0');
    setConfirmMethod('TRANSFERENCIA');
    const matchingCurrencyAcc =
      activeBankAccounts.find((a) => a.currency === (p.currencyCode || 'USD')) || activeBankAccounts[0];
    if (matchingCurrencyAcc) {
      setConfirmTreasuryId(matchingCurrencyAcc.id);
      setConfirmBank(matchingCurrencyAcc.bankName || matchingCurrencyAcc.name);
    } else {
      setConfirmTreasuryId('');
      setConfirmBank('');
    }
    setConfirmManualBank(false);
    setConfirmDocUrl('');
    setConfirmDocFileName('');
    setConfirmNotes('');
    setErrorMessage(null);
  };

  // Filtros
  const [searchTerm, setSearchTerm] = useState('');
  const [originFilter, setOriginFilter] = useState<'ALL' | 'NATIONAL' | 'EXTERIOR'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDIENTE_COMPRA' | 'PENDIENTE' | 'PAGO_PARCIAL' | 'PAGADA'>('ALL');

  // Consulta de Compras
  const { data, isLoading, error: queryError, refetch } = useQuery({
    queryKey: ['purchases-module-list'],
    queryFn: () => purchasesApi.listPurchases(),
  });

  // Mutación de Pago
  const tesoreria = useQuery({ queryKey: ['treasury-accounts'], queryFn: accountingApi.getTreasuryAccounts });
  const paymentMutation = useMutation({
    mutationFn: () =>
      purchasesApi.payPurchase(paymentPurchase!.id, {
        amount: paymentAmount ? Number(paymentAmount) : undefined,
        paymentMethod,
        bankName: paymentMethod === 'EFECTIVO' ? undefined : paymentBank || undefined,
        treasuryAccountId: paymentTreasuryId || undefined,
      }),
    onSuccess: async () => {
      setPaymentPurchase(null);
      setErrorMessage(null);
      await queryClient.invalidateQueries({ queryKey: ['purchases-module-list'] });
      await queryClient.invalidateQueries({ queryKey: ['import-orders'] });
      await queryClient.invalidateQueries({ queryKey: ['purchase-payables'] });
      await queryClient.invalidateQueries({ queryKey: ['national-purchases'] });
      await queryClient.invalidateQueries({ queryKey: ['accounting-entries'] });
      await queryClient.invalidateQueries({ queryKey: ['customs-settlements'] });
      await queryClient.invalidateQueries({ queryKey: ['customs-declarations-list'] });
      await queryClient.invalidateQueries({ queryKey: ['customs-declarations'] });
      await queryClient.invalidateQueries({ queryKey: ['customs-shipments'] });
      await queryClient.invalidateQueries({ queryKey: ['customs-shipment'] });
      await queryClient.invalidateQueries({ queryKey: ['customs', 'landed-cost', 'eligible-shipments'] });
    },
    onError: (err: any) => {
      setErrorMessage(
        err?.response?.data?.message || 'No se pudo registrar el pago. Verifica el saldo y el monto.',
      );
    },
  });

  const handleOpenPayments = async (p: PurchaseRecord) => {
    try {
      const pagos = await purchasesApi.listPayments(p.id);
      setPaymentHistory(pagos);
    } catch {
      setErrorMessage('No se pudo cargar el historial de pagos de la compra.');
    }
  };

  const handleOpenPayModal = (p: PurchaseRecord) => {
    setPaymentPurchase(p);
    setPaymentMethod('TRANSFERENCIA');
    const matchingAcc =
      activeBankAccounts.find((a) => a.currency === (p.currencyCode || 'PEN')) || activeBankAccounts[0];
    if (matchingAcc) {
      setPaymentTreasuryId(matchingAcc.id);
      setPaymentBank(matchingAcc.bankName || matchingAcc.name);
    } else {
      setPaymentTreasuryId('');
      setPaymentBank('');
    }
    setPaymentManualBank(false);
    const saldo = p.pendingAmount ?? p.totalAmount - (p.paidAmount ?? 0);
    setPaymentAmount(String(saldo > 0 ? saldo.toFixed(2) : ''));
    setErrorMessage(null);
  };

  // Filtrado de compras
  const items = data?.items ?? [];
  const pendingForeignCount = useMemo(
    () =>
      items.filter(
        (p) => (p.isImportOrder || p.documentSerial === 'IMP' || p.purchaseNumber?.startsWith('OC-')) && p.status === 'PENDIENTE_COMPRA',
      ).length,
    [items],
  );
  const filteredPurchases = useMemo(() => {
    return items.filter((p) => {
      const isForeign = Boolean(p.isImportOrder) || p.documentSerial === 'IMP' || p.purchaseNumber?.startsWith('OC-');
      const matchOrigin =
        originFilter === 'ALL' || (originFilter === 'EXTERIOR' ? isForeign : !isForeign);
      const matchStatus = statusFilter === 'ALL' || p.status === statusFilter;
      const term = searchTerm.trim().toLowerCase();
      const matchSearch =
        !term ||
        p.supplierName.toLowerCase().includes(term) ||
        p.supplierDocNumber.toLowerCase().includes(term) ||
        `${p.documentSerial}-${p.documentNumber}`.toLowerCase().includes(term) ||
        p.purchaseNumber.toLowerCase().includes(term);
      return matchOrigin && matchStatus && matchSearch;
    });
  }, [items, originFilter, searchTerm, statusFilter]);

  // Cálculos para tarjetas de métricas
  return (
    <Page>
      <PageHeader
        title="Módulo de Compras"
        description="Gestión de compras nacionales, revisión/ejecución de pedidos al exterior recibidos desde Importaciones, asientos contables y cuentas por pagar"
      >
        <div className="flex flex-wrap items-center gap-2">
          <Button
            onClick={() => setIsCreateModalOpen(true)}
            className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
          >
            <Plus className="h-4 w-4" />
            Nueva Compra Nacional
          </Button>
          {pendingForeignCount > 0 && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setOriginFilter('EXTERIOR');
                setStatusFilter('PENDIENTE_COMPRA');
              }}
              className="gap-2 border-amber-500/50 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 shadow-xs"
            >
              <Ship className="h-4 w-4" />
              Pedidos al Exterior por comprar ({pendingForeignCount})
            </Button>
          )}
        </div>
      </PageHeader>

      {purchaseFeedback && (
        <Alert className="mb-4 border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 py-2 text-xs">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <AlertDescription>{purchaseFeedback}</AlertDescription>
        </Alert>
      )}

      {(errorMessage || queryError) && (
        <Card className="p-3 mb-4 text-xs text-destructive border-destructive/30 bg-destructive/5 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMessage || 'Error al conectar con el servicio de compras.'}</span>
        </Card>
      )}

      {/* Barra de Filtros y Búsqueda */}
      <div className="flex flex-col sm:flex-row gap-2 justify-between items-stretch sm:items-center mb-4">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="inline-flex rounded-md border bg-muted/40 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setOriginFilter('ALL')}
              className={`px-2.5 py-1 rounded font-medium ${originFilter === 'ALL' ? 'bg-background shadow-xs text-foreground' : 'text-muted-foreground'}`}
            >
              Todas
            </button>
            <button
              type="button"
              onClick={() => setOriginFilter('NATIONAL')}
              className={`px-2.5 py-1 rounded font-medium ${originFilter === 'NATIONAL' ? 'bg-background shadow-xs text-foreground' : 'text-muted-foreground'}`}
            >
              Nacionales
            </button>
            <button
              type="button"
              onClick={() => setOriginFilter('EXTERIOR')}
              className={`px-2.5 py-1 rounded font-medium inline-flex items-center gap-1 ${originFilter === 'EXTERIOR' ? 'bg-background shadow-xs text-sky-600' : 'text-muted-foreground'}`}
            >
              <Ship className="h-3 w-3" />
              Pedidos al Exterior
              {pendingForeignCount > 0 && (
                <span className="ml-0.5 rounded-full bg-amber-500/20 px-1.5 text-[10px] font-bold text-amber-600">
                  {pendingForeignCount}
                </span>
              )}
            </button>
          </div>
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por RUC, Tax ID, proveedor o N° compra..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8 text-xs h-9"
            />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="h-9 rounded-md border border-input bg-background px-3 text-xs"
          >
            <option value="ALL">Todos los estados</option>
            <option value="PENDIENTE_COMPRA">Por comprar (Exterior)</option>
            <option value="PENDIENTE">Pendientes de pago</option>
            <option value="PAGO_PARCIAL">Pago parcial</option>
            <option value="PAGADA">Pagadas</option>
          </select>
          <Button variant="outline" size="sm" onClick={() => refetch()} className="h-9 text-xs">
            Actualizar
          </Button>
        </div>
      </div>

      {/* Tabla Principal de Compras */}
      <Card flush>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>N° Compra</TableHead>
              <TableHead>Proveedor</TableHead>
              <TableHead>Comprobante</TableHead>
              <TableHead>Fecha</TableHead>
              <TableHead>Almacén</TableHead>
              <TableHead>Registrado</TableHead>
              <TableHead align="right">Total Factura</TableHead>
              <TableHead align="right">Pagado</TableHead>
              <TableHead align="right">Saldo CxP</TableHead>
              <TableHead>Recepción</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead align="right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && (
              <TableRow>
                <TableCell colSpan={12} className="text-center py-8 text-muted-foreground">
                  Cargando compras registradas...
                </TableCell>
              </TableRow>
            )}
            {!isLoading && filteredPurchases.length === 0 && (
              <TableRow>
                <TableCell colSpan={12} className="text-center py-8 text-muted-foreground">
                  No se encontraron comprobantes de compra.
                </TableCell>
              </TableRow>
            )}
            {filteredPurchases.map((p) => {
              const isImport = Boolean(p.isImportOrder) || p.documentSerial === 'IMP' || p.purchaseNumber?.startsWith('OC-');
              const saldo = p.pendingAmount ?? p.totalAmount - (p.paidAmount ?? 0);
              return (
                <TableRow key={p.id}>
                  <TableCell className="font-mono text-xs font-semibold text-emerald-600">
                    <div className="flex items-center gap-1.5">
                      <span>{p.purchaseNumber}</span>
                      {isImport && (
                        <Badge variant="outline" className="text-[9px] bg-sky-50 text-sky-700 border-sky-300 dark:bg-sky-950 dark:text-sky-300 font-sans">
                          EXTERIOR
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="font-medium text-xs text-foreground">{p.supplierName}</div>
                    <div className="text-[11px] text-muted-foreground font-mono">
                      {isImport ? 'Tax ID / País:' : 'RUC:'} {p.supplierDocNumber}
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {isImport ? (
                      <span className="text-sky-600 font-semibold">{p.purchaseNumber}</span>
                    ) : (
                      `${p.documentSerial}-${p.documentNumber}`
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {new Date(p.issueDate).toLocaleDateString('es-PE')}
                  </TableCell>
                  <TableCell className="text-xs font-mono">{p.warehouseCode}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{p.createdAt ? formatDateTimeToPeru(p.createdAt) : '-'}</TableCell>
                  <TableCell align="right" className="font-mono text-xs font-semibold">
                    {formatMoney(p.totalAmount, p.currencyCode)}
                  </TableCell>
                  <TableCell align="right" className="font-mono text-xs text-emerald-600">
                    {formatMoney(p.paidAmount ?? 0, p.currencyCode)}
                  </TableCell>
                  <TableCell
                    align="right"
                    className={`font-mono text-xs font-bold ${saldo > 0 ? 'text-amber-600' : 'text-muted-foreground'
                      }`}
                  >
                    {formatMoney(saldo, p.currencyCode)}
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1"><Badge variant={p.receptionStatus === 'RECIBIDA' ? 'default' : p.receptionStatus === 'PARCIAL' ? 'secondary' : 'outline'} className="text-[10px]">{p.receptionStatus ?? 'RECIBIDA'}</Badge>{p.hasDifferences ? <Badge variant="outline" className="block w-fit text-[9px] text-amber-600">CON DIFERENCIAS</Badge> : null}</div>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        p.status === 'PAGADA'
                          ? 'default'
                          : p.status === 'PAGO_PARCIAL'
                            ? 'secondary'
                            : 'outline'
                      }
                      className={`text-[10px] ${p.status === 'PENDIENTE_COMPRA'
                          ? 'border-amber-500/50 bg-amber-500/10 text-amber-600 dark:text-amber-400 font-semibold'
                          : ''
                        }`}
                    >
                      {p.status === 'PENDIENTE_COMPRA' ? 'POR COMPRAR' : p.status}
                    </Badge>
                  </TableCell>
                  <TableCell align="right">
                    <div className="flex justify-end gap-1 items-center">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setDetailPurchase(p)}
                        className="h-7 px-2 text-xs gap-1"
                        title="Ver detalle de mercaderías"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Detalle
                      </Button>
                      {(p.paidAmount ?? 0) > 0 && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleOpenPayments(p)}
                          className="h-7 px-2 text-xs gap-1"
                          title="Ver historial de pagos"
                        >
                          <History className="h-3.5 w-3.5" />
                          Pagos
                        </Button>
                      )}
                      {!isImport && p.receptionStatus !== 'RECIBIDA' && p.status !== 'ANULADA' && (
                        <Button size="sm" variant="ghost" onClick={() => abrirRecepcion(p)} className="h-7 px-2 text-xs gap-1" title="Registrar ingreso a almacén">
                          <PackageCheck className="h-3.5 w-3.5" />
                          Recibir
                        </Button>
                      )}
                      {!isImport && p.status !== 'ANULADA' && (p.pendingAmount ?? 0) > 0 ? (
                        <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-amber-600" onClick={() => { setCreditTarget(p); setCreditAmount(String(p.pendingAmount ?? 0)); }}><Receipt className="h-3.5 w-3.5" />Nota crédito</Button>
                      ) : null}
                      {p.status !== 'ANULADA' && (p.paidAmount ?? 0) === 0 && (isImport ? p.status === 'PENDIENTE_COMPRA' : p.receptionStatus === 'PENDIENTE') ? (
                        <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-destructive" onClick={() => { if (window.confirm(`¿Anular ${isImport ? 'el pedido al exterior' : 'la compra'} ${p.purchaseNumber}?`)) anular.mutate(p.id); }}><XCircle className="h-3.5 w-3.5" />Anular</Button>
                      ) : null}
                      {isImport && p.status === 'PENDIENTE_COMPRA' ? (
                        <Button
                          size="sm"
                          onClick={() => handleOpenConfirmImport(p)}
                          className="h-7 px-2.5 text-xs gap-1 bg-sky-600 hover:bg-sky-700 text-white font-semibold"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Confirmar Compra
                        </Button>
                      ) : (
                        p.status !== 'PAGADA' &&
                        p.status !== 'ANULADA' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleOpenPayModal(p)}
                            className="h-7 px-2 text-xs gap-1 text-emerald-600 border-emerald-600/40 hover:bg-emerald-50"
                          >
                            <CreditCard className="h-3.5 w-3.5" />
                            Pagar
                          </Button>
                        )
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>

      {/* Modal Registrar Compra */}
      <NationalPurchaseModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={() => {
          refetch();
          void queryClient.invalidateQueries({ queryKey: ['purchase-payables'] });
          void queryClient.invalidateQueries({ queryKey: ['national-purchases'] });
          void queryClient.invalidateQueries({ queryKey: ['inventory-stocks'] });
          void queryClient.invalidateQueries({ queryKey: ['inventory-movements'] });
          void queryClient.invalidateQueries({ queryKey: ['inventory-dashboard'] });
          void queryClient.invalidateQueries({ queryKey: ['accounting-entries'] });
        }}
      />

      {/* Modal Ver Detalle de Compra */}
      <PurchaseDetailModal
        purchase={detailPurchase}
        onClose={() => setDetailPurchase(null)}
        onRegisterPayment={(p) => handleOpenPayModal(p)}
        onConfirmImport={(p) => handleOpenConfirmImport(p)}
      />

      {/* Modal Recepción de mercadería */}
      <Dialog open={receiveTarget !== null} onOpenChange={(open) => { if (!open) setReceiveTarget(null); }}>
        <DialogContent className="text-xs">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base"><PackageCheck className="h-4 w-4 text-emerald-600" /> Recibir mercadería</DialogTitle>
            <DialogDescription className="text-xs">{receiveTarget?.purchaseNumber} · {receiveTarget?.supplierName}. Puede recepcionar total o parcialmente.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <p className="text-[11px] text-muted-foreground">Recibida = ingresa al stock. Rechazada = queda registrada como diferencia y no ingresa.</p>
            {receiveTarget?.items.map((i) => (
              <div key={i.id} className="grid grid-cols-[1fr_90px_90px_120px] items-end gap-2 rounded border p-2">
                <div><p className="font-medium">{i.sku}</p><p className="text-[10px] text-muted-foreground">{i.description} · Pedido {i.quantity} · Recibido {i.receivedQuantity ?? 0}</p></div>
                <label className="text-[10px]">Recibida<Input aria-label={`Recibida ${i.sku}`} type="number" min="0" max={i.quantity - (i.receivedQuantity ?? 0)} step="0.0001" value={receiveQty[i.id] ?? ''} onChange={(e) => setReceiveQty({ ...receiveQty, [i.id]: e.target.value })} /></label>
                <label className="text-[10px]">Rechazada<Input aria-label={`Rechazada ${i.sku}`} type="number" min="0" max={i.quantity - (i.receivedQuantity ?? 0)} step="0.0001" value={rejectQty[i.id] ?? ''} onChange={(e) => setRejectQty({ ...rejectQty, [i.id]: e.target.value })} /></label>
                <label className="text-[10px]">Motivo<select aria-label={`Motivo ${i.sku}`} className="h-9 w-full rounded-md border bg-background px-1 text-[11px]" value={rejectReason[i.id] ?? 'NO_CONFORME'} onChange={(e) => setRejectReason({ ...rejectReason, [i.id]: e.target.value })} disabled={!(Number(rejectQty[i.id] ?? 0) > 0)}><option value="FALTANTE">Faltante</option><option value="DANADO">Dañado</option><option value="NO_CONFORME">No conforme</option><option value="OTRO">Otro</option></select></label>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReceiveTarget(null)}>Cancelar</Button>
            <Button onClick={() => recepcion.mutate()} disabled={recepcion.isPending || [...Object.values(receiveQty), ...Object.values(rejectQty)].every((v) => !(Number(v) > 0))}>{recepcion.isPending ? 'Registrando…' : 'Registrar recepción'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Nota de crédito proveedor */}
      <Dialog open={creditTarget !== null} onOpenChange={(open) => { if (!open) setCreditTarget(null); }}>
        <DialogContent className="text-xs">
          <DialogHeader><DialogTitle className="text-base">Nota de crédito de proveedor</DialogTitle><DialogDescription>{creditTarget?.purchaseNumber} · {creditTarget?.supplierName}. Reduce la cuenta por pagar.</DialogDescription></DialogHeader>
          <label className="text-xs">Importe<Input type="number" min="0.01" max={creditTarget?.pendingAmount ?? 0} step="0.01" value={creditAmount} onChange={(e) => setCreditAmount(e.target.value)} /></label>
          <label className="mt-2 block text-xs">Motivo<select className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-xs" value={creditReason} onChange={(e) => setCreditReason(e.target.value)}><option value="FALTANTE">Faltante</option><option value="DANADO">Dañado</option><option value="DEVOLUCION">Devolución</option><option value="DESCUENTO">Descuento posterior</option><option value="OTRO">Otro</option></select></label>
          <p className="mt-2 text-[11px] text-muted-foreground">Saldo disponible: S/ {Number(creditTarget?.pendingAmount ?? 0).toFixed(2)}</p>
          <DialogFooter><Button variant="outline" onClick={() => setCreditTarget(null)}>Cancelar</Button><Button disabled={notaCredito.isPending || !(Number(creditAmount) > 0)} onClick={() => notaCredito.mutate()}>{notaCredito.isPending ? 'Registrando…' : 'Registrar nota'}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Registrar Pago / Abono */}
      <Dialog
        open={paymentPurchase !== null}
        onOpenChange={(open) => {
          if (!open) setPaymentPurchase(null);
        }}
      >
        <DialogContent className="text-xs">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Receipt className="h-4 w-4 text-emerald-600" /> Registrar Abono a Proveedor
            </DialogTitle>
            <DialogDescription className="text-xs">
              {paymentPurchase?.purchaseNumber} · {paymentPurchase?.supplierName}
              <br />
              Saldo pendiente CxP:{' '}
              <strong className="text-foreground">
                {paymentPurchase
                  ? formatMoney(
                    paymentPurchase.pendingAmount ??
                    paymentPurchase.totalAmount - (paymentPurchase.paidAmount ?? 0),
                    paymentPurchase.currencyCode,
                  )
                  : ''}
              </strong>
            </DialogDescription>
          </DialogHeader>

          {errorMessage && (
            <Alert variant="destructive" className="py-2 text-xs">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <label htmlFor="purchase-pay-amount" className="font-medium text-foreground">
                Monto a pagar ({paymentPurchase?.currencyCode || 'PEN'}) *
              </label>
              <Input
                id="purchase-pay-amount"
                type="number"
                min="0.01"
                step="0.01"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                className="h-8 text-xs font-mono font-bold"
              />
            </div>
            {(paymentPurchase?.isImportOrder || paymentPurchase?.documentSerial === 'IMP') && (
              <div className="rounded-md border border-emerald-500/30 bg-emerald-500/5 p-2.5 space-y-1 text-[11px]">
                <div className="font-semibold text-emerald-700 dark:text-emerald-300">
                  Banco Destino / Beneficiario (Proveedor Internacional)
                </div>
                {paymentPurchase?.supplierBankName || paymentPurchase?.supplierBankSwift || paymentPurchase?.supplierBankAccount ? (
                  <p className="font-mono text-foreground">
                    {[
                      paymentPurchase.supplierBankName,
                      paymentPurchase.supplierBankSwift ? `SWIFT: ${paymentPurchase.supplierBankSwift}` : '',
                      paymentPurchase.supplierBankIban ? `IBAN: ${paymentPurchase.supplierBankIban}` : '',
                      paymentPurchase.supplierBankAccount ? `Cta: ${paymentPurchase.supplierBankAccount}` : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                ) : (
                  <p className="text-muted-foreground italic">
                    Este proveedor no tiene cuenta SWIFT/IBAN registrada en Proveedores del exterior.
                  </p>
                )}
              </div>
            )}

            <div className="space-y-1">
              <label htmlFor="purchase-pay-method" className="font-medium text-foreground">
                Medio de Pago *
              </label>
              <select
                id="purchase-pay-method"
                value={paymentMethod}
                onChange={(e) => {
                  const m = e.target.value;
                  setPaymentMethod(m);
                  if (m === 'EFECTIVO') {
                    setPaymentTreasuryId(activeCashAccounts[0]?.id || '');
                    setPaymentBank('');
                  } else {
                    const acc = activeBankAccounts[0];
                    setPaymentTreasuryId(acc?.id || '');
                    setPaymentBank(acc ? acc.bankName || acc.name : '');
                  }
                  setPaymentManualBank(false);
                }}
                className="h-8 w-full rounded-md border border-input bg-background px-3 text-xs"
              >
                <option value="TRANSFERENCIA">Transferencia Bancaria</option>
                <option value="DEPOSITO">Depósito en Cuenta</option>
                <option value="EFECTIVO">Efectivo (Caja Chica)</option>
                <option value="CHEQUE">Cheque Comercial</option>
              </select>
            </div>
            {paymentMethod === 'EFECTIVO' && activeCashAccounts.length > 0 && (
              <div className="space-y-1">
                <label htmlFor="purchase-pay-cash-account" className="font-medium text-foreground">
                  Cuenta de Caja (Tesorería)
                </label>
                <select
                  id="purchase-pay-cash-account"
                  value={paymentTreasuryId}
                  onChange={(e) => setPaymentTreasuryId(e.target.value)}
                  className="h-8 w-full rounded-md border border-input bg-background px-3 text-xs"
                >
                  <option value="">Caja principal (por defecto)</option>
                  {activeCashAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.code} · {acc.name} ({acc.currency})
                    </option>
                  ))}
                </select>
              </div>
            )}
            {paymentMethod !== 'EFECTIVO' && (
              <div className="space-y-1">
                <label htmlFor="purchase-pay-bank" className="font-medium text-foreground">
                  Cuenta / Banco Emisor (Empresa)
                </label>
                <select
                  id="purchase-pay-bank"
                  value={paymentManualBank ? '__MANUAL__' : paymentTreasuryId || paymentBank}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '__MANUAL__') {
                      setPaymentManualBank(true);
                      setPaymentTreasuryId('');
                      setPaymentBank('');
                      return;
                    }
                    setPaymentManualBank(false);
                    const treasuryAcc = activeBankAccounts.find((a) => a.id === val);
                    if (treasuryAcc) {
                      setPaymentTreasuryId(treasuryAcc.id);
                      setPaymentBank(treasuryAcc.bankName || treasuryAcc.name);
                    } else {
                      setPaymentTreasuryId('');
                      setPaymentBank(val);
                    }
                  }}
                  className="h-8 w-full rounded-md border border-input bg-background px-3 text-xs"
                >
                  <option value="">Seleccionar cuenta o banco emisor...</option>
                  {activeBankAccounts.length > 0 && (
                    <optgroup label="Cuentas de Tesorería (Empresa)">
                      {activeBankAccounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.code} · {acc.name}
                          {acc.bankName ? ` — ${acc.bankName}` : ''}
                          {acc.accountNumber ? ` (${acc.accountNumber})` : ''} [{acc.currency}]
                        </option>
                      ))}
                    </optgroup>
                  )}
                  <optgroup label="Entidades Bancarias">
                    {bankCatalogOptions.map((b) => (
                      <option key={b.code} value={b.name}>
                        {b.name} ({b.code})
                      </option>
                    ))}
                  </optgroup>
                  <option value="__MANUAL__">+ Escribir otro banco manualmente...</option>
                </select>
                {paymentManualBank && (
                  <Input
                    value={paymentBank}
                    maxLength={120}
                    onChange={(e) => setPaymentBank(e.target.value)}
                    placeholder="Nombre del banco emisor..."
                    className="mt-1.5 h-8 text-xs"
                  />
                )}
              </div>
            )}
            <div className="space-y-1">
              <label htmlFor="purchase-pay-treasury" className="font-medium text-foreground">
                Cuenta de tesorería (caja o banco)
              </label>
              <select
                id="purchase-pay-treasury"
                value={paymentTreasuryAccountId}
                onChange={(e) => setPaymentTreasuryAccountId(e.target.value)}
                className="h-8 w-full rounded-md border border-input bg-background px-3 text-xs"
              >
                <option value="">Usar la cuenta de la regla PAGO</option>
                {(tesoreria.data ?? []).filter((cuenta) => cuenta.isActive).map((cuenta) => (
                  <option key={cuenta.id} value={cuenta.id}>
                    {cuenta.code} · {cuenta.name}
                  </option>
                ))}
              </select>
              {(tesoreria.data ?? []).length === 0 ? (
                <p className="text-[11px] text-muted-foreground">
                  Aún no hay cuentas de tesorería. Créelas en Contabilidad → Plan de cuentas.
                </p>
              ) : null}
            </div>
            <p className="text-[11px] text-muted-foreground bg-muted/40 p-2 rounded border">
              Este abono genera un egreso en tesorería y registra el asiento de cancelación
              42 (Cuentas por pagar) contra la cuenta elegida (104 Bancos o 101 Caja).
            </p>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setPaymentPurchase(null)}>
              Cancelar
            </Button>
            <Button
              onClick={() => paymentMutation.mutate()}
              disabled={paymentMutation.isPending || Number(paymentAmount) <= 0}
              className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
            >
              {paymentMutation.isPending ? 'Registrando...' : 'Confirmar Abono'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Historial de Pagos */}
      <Dialog
        open={paymentHistory !== null}
        onOpenChange={(open) => {
          if (!open) setPaymentHistory(null);
        }}
      >
        <DialogContent className="max-w-lg text-xs">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <History className="h-4 w-4 text-emerald-600" />
              Historial de Abonos Registrados
            </DialogTitle>
            <DialogDescription className="text-xs">
              Egresos registrados en tesorería y cancelaciones contables de la factura.
            </DialogDescription>
          </DialogHeader>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Medio de Pago</TableHead>
                <TableHead align="right">Monto Pagado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(paymentHistory ?? []).map((h) => (
                <TableRow key={h.id}>
                  <TableCell className="font-mono text-xs">
                    {formatDateTimeToPeru(h.date)}
                  </TableCell>
                  <TableCell>
                    {h.paymentMethod}
                    {h.bankName ? ` (${h.bankName})` : ''}
                  </TableCell>
                  <TableCell align="right" className="font-mono font-semibold text-emerald-600">
                    {h.amount.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </TableCell>
                </TableRow>
              ))}
              {(paymentHistory ?? []).length === 0 && (
                <TableRow>
                  <TableCell colSpan={3} className="text-center py-4 text-muted-foreground">
                    Sin abonos registrados en el sistema.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>

          <DialogFooter>
            <Button variant="outline" onClick={() => setPaymentHistory(null)}>
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Modal Confirmar Compra al Exterior (ejecutado por el área de Compras) */}
      <Dialog
        open={confirmImportTarget !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmImportTarget(null);
        }}
      >
        <DialogContent className="max-w-lg text-xs">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Ship className="h-4 w-4 text-sky-600" />
              Confirmar Compra al Exterior · {confirmImportTarget?.purchaseNumber}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Proveedor: <strong className="text-foreground">{confirmImportTarget?.supplierName}</strong> ({confirmImportTarget?.supplierDocNumber})
              <br />
              Total estimado ({confirmImportTarget?.currencyCode || 'USD'}):{' '}
              <strong className="text-foreground">
                {confirmImportTarget
                  ? formatMoney(confirmImportTarget.totalAmount, confirmImportTarget.currencyCode)
                  : ''}
              </strong>{' '}
              · Incoterm {confirmImportTarget?.incoterm || 'FOB'}
            </DialogDescription>
          </DialogHeader>

          {errorMessage && (
            <Alert variant="destructive" className="py-2 text-xs">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-3 py-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="confirm-import-doc" className="font-medium text-foreground">
                  N° Orden / Referencia SWIFT / Invoice
                </label>
                <Input
                  id="confirm-import-doc"
                  value={confirmDocNumber}
                  maxLength={60}
                  onChange={(e) => setConfirmDocNumber(e.target.value.toUpperCase())}
                  placeholder="ej: SWIFT-2026-0091"
                  className="h-8 text-xs font-mono uppercase"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="confirm-import-amount" className="font-medium text-foreground">
                  Monto desembolsado ({confirmImportTarget?.currencyCode || 'USD'})
                </label>
                <Input
                  id="confirm-import-amount"
                  type="number"
                  min="0"
                  max={confirmImportTarget?.totalAmount}
                  step="0.01"
                  value={confirmPaidAmount}
                  onChange={(e) => setConfirmPaidAmount(e.target.value)}
                  placeholder="0.00 si es crédito contra BL"
                  className="h-8 text-xs font-mono font-bold"
                />
              </div>
            </div>

            <div className="rounded-md border border-emerald-500/30 bg-emerald-500/5 p-2.5 space-y-1 text-[11px]">
              <div className="font-semibold text-emerald-700 dark:text-emerald-300">
                Cuenta Bancaria Destino (Proveedor Exterior)
              </div>
              {confirmImportTarget?.supplierBankName ||
                confirmImportTarget?.supplierBankSwift ||
                confirmImportTarget?.supplierBankAccount ? (
                <p className="font-mono text-foreground">
                  {[
                    confirmImportTarget.supplierBankName,
                    confirmImportTarget.supplierBankSwift ? `SWIFT: ${confirmImportTarget.supplierBankSwift}` : '',
                    confirmImportTarget.supplierBankIban ? `IBAN: ${confirmImportTarget.supplierBankIban}` : '',
                    confirmImportTarget.supplierBankAccount ? `Cta: ${confirmImportTarget.supplierBankAccount}` : '',
                    confirmImportTarget.supplierBankCurrency ? `(${confirmImportTarget.supplierBankCurrency})` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              ) : (
                <p className="text-muted-foreground italic">
                  Este proveedor no tiene cuenta bancaria SWIFT/IBAN configurada en Proveedores del exterior.
                </p>
              )}
            </div>

            {Number(confirmPaidAmount) > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="confirm-import-method" className="font-medium text-foreground">
                    Medio de Pago
                  </label>
                  <select
                    id="confirm-import-method"
                    value={confirmMethod}
                    onChange={(e) => {
                      const m = e.target.value;
                      setConfirmMethod(m);
                      if (m === 'EFECTIVO') {
                        setConfirmTreasuryId(activeCashAccounts[0]?.id || '');
                        setConfirmBank('');
                      } else {
                        const acc =
                          activeBankAccounts.find((a) => a.currency === (confirmImportTarget?.currencyCode || 'USD')) ||
                          activeBankAccounts[0];
                        setConfirmTreasuryId(acc?.id || '');
                        setConfirmBank(acc ? acc.bankName || acc.name : '');
                      }
                      setConfirmManualBank(false);
                    }}
                    className="h-8 w-full rounded-md border border-input bg-background px-3 text-xs"
                  >
                    <option value="TRANSFERENCIA">Transferencia Internacional (SWIFT)</option>
                    <option value="DEPOSITO">Depósito / Remesa</option>
                    <option value="CHEQUE">Cheque / Carta de Crédito</option>
                    <option value="EFECTIVO">Efectivo / Caja</option>
                  </select>
                </div>
                {confirmMethod === 'EFECTIVO' ? (
                  activeCashAccounts.length > 0 && (
                    <div className="space-y-1">
                      <label htmlFor="confirm-import-cash" className="font-medium text-foreground">
                        Cuenta de Caja (Tesorería)
                      </label>
                      <select
                        id="confirm-import-cash"
                        value={confirmTreasuryId}
                        onChange={(e) => setConfirmTreasuryId(e.target.value)}
                        className="h-8 w-full rounded-md border border-input bg-background px-3 text-xs"
                      >
                        <option value="">Caja principal (por defecto)</option>
                        {activeCashAccounts.map((acc) => (
                          <option key={acc.id} value={acc.id}>
                            {acc.code} · {acc.name} ({acc.currency})
                          </option>
                        ))}
                      </select>
                    </div>
                  )
                ) : (
                  <div className="space-y-1">
                    <label htmlFor="confirm-import-bank" className="font-medium text-foreground">
                      Cuenta / Banco Emisor (Empresa)
                    </label>
                    <select
                      id="confirm-import-bank"
                      value={confirmManualBank ? '__MANUAL__' : confirmTreasuryId || confirmBank}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '__MANUAL__') {
                          setConfirmManualBank(true);
                          setConfirmTreasuryId('');
                          setConfirmBank('');
                          return;
                        }
                        setConfirmManualBank(false);
                        const treasuryAcc = activeBankAccounts.find((a) => a.id === val);
                        if (treasuryAcc) {
                          setConfirmTreasuryId(treasuryAcc.id);
                          setConfirmBank(treasuryAcc.bankName || treasuryAcc.name);
                        } else {
                          setConfirmTreasuryId('');
                          setConfirmBank(val);
                        }
                      }}
                      className="h-8 w-full rounded-md border border-input bg-background px-3 text-xs"
                    >
                      <option value="">Seleccionar cuenta o banco emisor...</option>
                      {activeBankAccounts.length > 0 && (
                        <optgroup label="Cuentas de Tesorería (Empresa)">
                          {activeBankAccounts.map((acc) => (
                            <option key={acc.id} value={acc.id}>
                              {acc.code} · {acc.name}
                              {acc.bankName ? ` — ${acc.bankName}` : ''}
                              {acc.accountNumber ? ` (${acc.accountNumber})` : ''} [{acc.currency}]
                            </option>
                          ))}
                        </optgroup>
                      )}
                      <optgroup label="Entidades Bancarias">
                        {bankCatalogOptions.map((b) => (
                          <option key={b.code} value={b.name}>
                            {b.name} ({b.code})
                          </option>
                        ))}
                      </optgroup>
                      <option value="__MANUAL__">+ Escribir otro banco manualmente...</option>
                    </select>
                    {confirmManualBank && (
                      <Input
                        value={confirmBank}
                        maxLength={120}
                        onChange={(e) => setConfirmBank(e.target.value)}
                        placeholder="Nombre del banco emisor..."
                        className="mt-1.5 h-8 text-xs"
                      />
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1">
              <label htmlFor="confirm-import-doc-url" className="font-medium text-foreground">
                Sustento / Comprobante de Compra o Transferencia (URL o PDF)
              </label>
              <div className="flex gap-2">
                <Input
                  id="confirm-import-doc-url"
                  value={confirmDocUrl.startsWith('data:') ? '' : confirmDocUrl}
                  placeholder={confirmDocUrl.startsWith('data:') ? `Archivo listo: ${confirmDocFileName}` : 'https://.../comprobante-swift.pdf'}
                  onChange={(e) => {
                    setConfirmDocUrl(e.target.value);
                    if (!e.target.value) setConfirmDocFileName('');
                  }}
                  className="h-8 text-xs"
                />
                <input
                  type="file"
                  id="confirm-import-file"
                  className="hidden"
                  accept=".pdf,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    if (file.size > 5 * 1024 * 1024) {
                      setErrorMessage('El comprobante no debe superar los 5 MB.');
                      return;
                    }
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        setConfirmDocFileName(file.name);
                        setConfirmDocUrl(reader.result);
                      }
                    };
                    reader.readAsDataURL(file);
                  }}
                />
                <label
                  htmlFor="confirm-import-file"
                  className="cursor-pointer h-8 px-2.5 rounded-md border border-input bg-background hover:bg-accent text-[11px] flex items-center shrink-0"
                >
                  {confirmDocFileName || 'Adjuntar PDF'}
                </label>
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="confirm-import-notes" className="font-medium text-foreground">
                Observaciones de Compras / Tesorería
              </label>
              <Input
                id="confirm-import-notes"
                value={confirmNotes}
                maxLength={250}
                onChange={(e) => setConfirmNotes(e.target.value)}
                placeholder="ej: Giro realizado 30% adelanto, saldo contra BL..."
                className="h-8 text-xs"
              />
            </div>

            <p className="text-[11px] text-sky-700 dark:text-sky-300 bg-sky-500/10 p-2 rounded border border-sky-500/30">
              Al confirmar la compra, el pedido pasará a estado <strong>APROBADA</strong> en Importaciones y se habilitará la trazabilidad aduanera (Embarque, Expediente y DAM).
            </p>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmImportTarget(null)}>
              Cancelar
            </Button>
            <Button
              onClick={() => confirmImportMutation.mutate()}
              disabled={
                confirmImportMutation.isPending ||
                (confirmPaidAmount.trim() !== '' && Number(confirmPaidAmount) < 0) ||
                (confirmImportTarget ? Number(confirmPaidAmount) > confirmImportTarget.totalAmount + 0.01 : false)
              }
              className="bg-sky-600 hover:bg-sky-700 text-white gap-1.5"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {confirmImportMutation.isPending ? 'Confirmando...' : 'Confirmar Compra y Desbloquear Importación'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Page>
  );
}
