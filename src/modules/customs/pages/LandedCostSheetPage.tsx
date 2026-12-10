import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Page,
  PageHeader,
  Button,
  Alert,
  AlertTitle,
  AlertDescription,
  Badge,
} from '@/components/ui';
import {
  LocalExpensesTable,
  AddLocalExpenseModal,
  ProrationSimulator,
  LandedCostComparisonTable,
  GoodsReceiptTabContent,
} from '../components';
import { useLandedCost } from '../hooks/useLandedCost';
import { customsDeclarationsApi } from '../services/customsDeclarationsApi';
import { landedCostApi } from '../services/landedCostApi';
import { goodsReceiptApi } from '../services/goodsReceiptApi';
import { inventoryLedgerApi } from '@/modules/inventory/services/inventoryLedgerApi';
import { useRolePermissions } from '@/hooks/useRolePermissions';
import {
  ArrowLeft,
  ArrowRight,
  Layers,
  CheckCircle2,
  ClipboardCheck,
  DollarSign,
  Ship,
  AlertCircle,
  Lock,
} from 'lucide-react';

export default function LandedCostSheetPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  useRolePermissions();

  const eligibleShipmentsQuery = useQuery({
    queryKey: ['customs', 'landed-cost', 'eligible-shipments'],
    queryFn: landedCostApi.getEligibleShipments,
  });

  const warehousesQuery = useQuery({
    queryKey: ['inventory', 'warehouses-for-receipt'],
    queryFn: inventoryLedgerApi.getWarehouses,
    staleTime: 1000 * 60 * 5,
  });

  const [customSelectedId, setCustomSelectedId] = useState<string | null>(null);
  const defaultFirstShipmentId = eligibleShipmentsQuery.data?.[0]?.id || '';
  const shipmentId = id || customSelectedId || defaultFirstShipmentId;

  const [activeTab, setActiveTab] = useState<'RECEIPT' | 'COSTING'>('RECEIPT');
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const declarationsQuery = useQuery({
    queryKey: ['customs-declarations-list'],
    queryFn: customsDeclarationsApi.getDeclarations,
  });

  const selectedShipment = eligibleShipmentsQuery.data?.find(
    (s) => s.id === shipmentId || s.shipment_number === shipmentId
  );

  const declarationId =
    selectedShipment?.declarations?.[0]?.id ||
    declarationsQuery.data?.find(
      (d) =>
        d.shipment_id === shipmentId ||
        (selectedShipment && d.shipment_id === selectedShipment.id)
    )?.id;

  const singleDecQuery = useQuery({
    queryKey: ['customs-declaration-detail', declarationId],
    queryFn: () => customsDeclarationsApi.getDeclarationById(declarationId!),
    enabled: Boolean(declarationId),
  });

  const receiptsQuery = useQuery({
    queryKey: ['customs-goods-receipts', declarationId],
    queryFn: () => goodsReceiptApi.listReceipts({ declarationId: declarationId! }),
    enabled: Boolean(declarationId),
  });

  const existingReceipt = receiptsQuery.data?.[0] || null;
  const hasSignedReceipt = Boolean(existingReceipt);

  const activeDec =
    singleDecQuery.data ||
    declarationsQuery.data?.find(
      (d) =>
        d.shipment_id === shipmentId ||
        (selectedShipment && d.shipment_id === selectedShipment.id)
    );

  const autoCalcTriggeredRef = useRef<string | null>(null);

  useEffect(() => {
    autoCalcTriggeredRef.current = null;
    setErrorBanner(null);
    setSuccessBanner(null);
    setActiveTab('RECEIPT');
  }, [shipmentId]);

  const receiptItems =
    activeDec?.series && activeDec.series.length > 0
      ? activeDec.series.map((s) => ({
          seriesOrder: s.series_order,
          productCode: s.product_code,
          description: s.commercial_description,
          unitCode: s.physical_unit || 'NIU',
          destinationType: (s.destination_type as 'MERCADERIA' | 'ACTIVO_FIJO') || 'MERCADERIA',
          declaredQty: s.physical_quantity,
          receivedQty: s.physical_quantity,
          conformingQty: s.physical_quantity,
          damagedQty: 0,
          discrepancyReason: '',
        }))
      : undefined;

  const conformingQtyBySku: Record<string, number> = {};
  if (existingReceipt?.items) {
    for (const ri of existingReceipt.items) {
      conformingQtyBySku[ri.productCode] = Math.max(
        0,
        Number(ri.receivedQuantity ?? 0) - Number(ri.damagedQuantity ?? 0)
      );
    }
  }

  const {
    expenses,
    sheet,
    addExpense,
    calculateLandedCost,
    approveLandedCost,
    isApproving,
  } = useLandedCost(shipmentId);

  const totalExpensePen = expenses.reduce(
    (acc, e) => acc + (Number(e.net_amount_pen) || 0),
    0
  );

  useEffect(() => {
    if (
      activeTab === 'COSTING' &&
      hasSignedReceipt &&
      !sheet &&
      shipmentId &&
      activeDec?.series &&
      activeDec.series.length > 0 &&
      autoCalcTriggeredRef.current !== shipmentId
    ) {
      autoCalcTriggeredRef.current = shipmentId;
      void calculateLandedCost().catch(() => {});
    }
  }, [activeTab, hasSignedReceipt, sheet, shipmentId, activeDec, calculateLandedCost]);

  const handleApproveCost = async () => {
    setErrorBanner(null);
    setSuccessBanner(null);
    try {
      if (!sheet) {
        await calculateLandedCost();
      }
      const res = await approveLandedCost();
      setSuccessBanner(
        res?.message ||
          'Hoja de costos aprobada e ingreso valorizado registrado en el Kardex de Inventario.'
      );
    } catch (err: any) {
      setErrorBanner(
        err?.response?.data?.message ||
          err?.message ||
          'No se pudo aprobar la hoja de costos ni transmitir al inventario.'
      );
    }
  };

  const isSheetApproved = Boolean(
    sheet?.approved_by_accountant && sheet?.status === 'DEFINITIVO'
  );

  const totalUnits =
    activeDec?.series?.reduce((acc, s) => acc + (Number(s.physical_quantity) || 0), 0) || 0;

  return (
    <Page>
      <PageHeader
        title="5. Recojo y Almacén (Recepción Física, Landed Cost NIC 2 y Kardex)"
        description="Flujo en 2 pasos: 1) Firma el Acta de Recepción Física en Almacén y 2) Prorratea gastos locales y aprueba el ingreso valorizado al Kardex."
      >
        <div className="flex gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/customs/declarations')}
            className="text-xs gap-1.5 h-8"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver a Paso 4
          </Button>

          <Button
            size="sm"
            variant="default"
            onClick={() => navigate('/kardex/general')}
            className="text-xs gap-1.5 h-8 bg-primary text-primary-foreground hover:bg-primary/90"
            title="Consulta las entradas valorizadas según PLE 13.1 oficial de SUNAT"
          >
            <Layers className="h-3.5 w-3.5" />
            Consultar Kardex Valorizado (SUNAT 13.1)
          </Button>
        </div>
      </PageHeader>

      <div className="space-y-4">
        {/* Selector de Expediente con Levante */}
        <div className="bg-muted/40 p-3.5 rounded-xl border space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <label className="font-bold text-foreground text-xs flex items-center gap-1.5">
                <Ship className="h-4 w-4 text-primary" />
                Expediente de Importación (con Levante Autorizado):
              </label>
              <p className="text-[11px] text-muted-foreground">
                Solo se listan expedientes con DAM pagada y Levante concedido listos para recojo y costeo.
              </p>
            </div>
            <div className="w-full sm:w-96">
              {eligibleShipmentsQuery.data && eligibleShipmentsQuery.data.length === 0 && !id ? (
                <div className="text-xs text-amber-500 font-medium">
                  No hay expedientes con Levante (CON_LEVANTE) pendientes.
                </div>
              ) : (
                <select
                  value={shipmentId}
                  onChange={(e) => setCustomSelectedId(e.target.value)}
                  aria-label="Expediente de Importación"
                  className="w-full h-8 px-2 text-xs rounded-md border border-input bg-background font-semibold"
                >
                  {(eligibleShipmentsQuery.data ?? []).length === 0 ? (
                    <option value={shipmentId}>{shipmentId} (Expediente Activo)</option>
                  ) : (
                    eligibleShipmentsQuery.data!.map((s) => {
                      const supplierDisplay =
                        s.supplier?.business_name ||
                        s.orders?.[0]?.supplier_name ||
                        'Sin proveedor';
                      return (
                        <option key={s.id} value={s.id}>
                          {s.shipment_number} · {supplierDisplay} ({s.status})
                        </option>
                      );
                    })
                  )}
                </select>
              )}
            </div>
          </div>
        </div>

        {errorBanner && (
          <Alert variant="destructive" className="text-xs">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle className="font-bold">Error al procesar operación</AlertTitle>
            <AlertDescription className="mt-0.5">{errorBanner}</AlertDescription>
          </Alert>
        )}

        {successBanner && (
          <Alert className="bg-emerald-500/10 border-emerald-500/30 text-xs">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <AlertTitle className="font-bold text-emerald-700 dark:text-emerald-300">
              ¡Operación Confirmada!
            </AlertTitle>
            <AlertDescription className="text-muted-foreground mt-1 flex flex-wrap items-center justify-between gap-2">
              <span>{successBanner}</span>
              {isSheetApproved && (
                <Button
                  size="sm"
                  onClick={() => navigate('/kardex/general')}
                  className="h-7 text-xs gap-1"
                >
                  Ver Ingreso en Kardex (PLE 13.1)
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              )}
            </AlertDescription>
          </Alert>
        )}

        {/* Selector Secuencial Paso 5.1 -> Paso 5.2 */}
        <div className="flex flex-wrap items-center border-b border-border pb-2 gap-2 text-xs font-semibold">
          <Button
            size="sm"
            variant={activeTab === 'RECEIPT' ? 'default' : 'ghost'}
            onClick={() => setActiveTab('RECEIPT')}
            className="h-8 gap-1.5 text-xs"
          >
            <ClipboardCheck className="h-3.5 w-3.5" />
            1. Acta de Recepción en Rampa
            {hasSignedReceipt ? (
              <Badge className="bg-emerald-600 text-white text-[10px] ml-1">Firmada</Badge>
            ) : (
              <Badge variant="outline" className="text-[10px] ml-1">Pendiente</Badge>
            )}
          </Button>

          <ArrowRight className="h-3.5 w-3.5 text-muted-foreground hidden sm:inline" />

          <Button
            size="sm"
            variant={activeTab === 'COSTING' ? 'default' : 'ghost'}
            onClick={() => setActiveTab('COSTING')}
            className="h-8 gap-1.5 text-xs"
          >
            {hasSignedReceipt ? (
              <DollarSign className="h-3.5 w-3.5" />
            ) : (
              <Lock className="h-3.5 w-3.5 text-amber-500" />
            )}
            2. Hoja de Costeo Landed Cost (NIC 2 e Ingreso a Kardex)
            {isSheetApproved && (
              <Badge className="bg-emerald-600 text-white text-[10px] ml-1">Aprobado</Badge>
            )}
          </Button>
        </div>

        {/* Sub-Pestaña A: Acta de Recepción Física */}
        {activeTab === 'RECEIPT' && (
          <GoodsReceiptTabContent
            shipmentId={shipmentId}
            shipmentNumber={selectedShipment?.shipment_number || activeDec?.shipment_number}
            declarationId={declarationId || activeDec?.id || ''}
            duaNumber={activeDec?.dua_number || selectedShipment?.declarations?.[0]?.dua_number}
            warehouses={warehousesQuery.data || []}
            existingReceipt={existingReceipt}
            initialItems={receiptItems}
            onReceiptConfirmed={() => {
              setErrorBanner(null);
              setSuccessBanner(
                'Acta de recepción física confirmada y Etapas 11–12 sincronizadas. Continúa al Paso 5.2 para aprobar el costeo e ingresar a Kardex.'
              );
              void queryClient.invalidateQueries({
                queryKey: ['customs-goods-receipts', declarationId],
              });
              void queryClient.invalidateQueries({
                queryKey: ['customs', 'landed-cost', 'eligible-shipments'],
              });
              void queryClient.invalidateQueries({ queryKey: ['customs', 'orders'] });
            }}
            onGoToCosting={() => setActiveTab('COSTING')}
          />
        )}

        {/* Sub-Pestaña B: Hoja de Costos Landed Cost */}
        {activeTab === 'COSTING' && (
          <div className="space-y-4">
            <LocalExpensesTable
              expenses={expenses}
              onOpenAddModal={() => setIsAddExpenseOpen(true)}
            />

            {expenses.length > 0 && (
              <ProrationSimulator
                expenses={expenses}
                totalExpensePen={totalExpensePen}
                totalWeightKg={
                  activeDec?.series?.reduce((acc, s) => acc + (s.gross_weight_kg || 0), 0) || 0
                }
                totalFobUsd={activeDec?.fob_total_usd || 0}
                totalUnits={totalUnits}
              />
            )}

            <LandedCostComparisonTable
              sheet={sheet}
              activeDeclaration={activeDec}
              totalLocalExpensesPen={totalExpensePen}
              fallbackDescription={activeDec?.series?.[0]?.commercial_description}
              hasSignedReceipt={hasSignedReceipt}
              conformingQtyBySku={conformingQtyBySku}
              targetWarehouseCode={existingReceipt?.warehouseCode}
              onApproveLandedCost={handleApproveCost}
              onGoToReceipt={() => setActiveTab('RECEIPT')}
              onGoToKardex={() => navigate('/kardex/general')}
              isApplying={isApproving}
            />
          </div>
        )}
      </div>

      <AddLocalExpenseModal
        shipmentId={shipmentId}
        isOpen={isAddExpenseOpen}
        onClose={() => setIsAddExpenseOpen(false)}
        existingExpenses={expenses}
        onSubmit={async (payload) => {
          await addExpense(payload);
          setIsAddExpenseOpen(false);
        }}
      />
    </Page>
  );
}
