# Pruebas unitarias — Módulo de Contabilidad (Frontend)

Suite de Vitest con Testing Library sobre los componentes y páginas del módulo.
Cada caso se identifica como `CP-CON-XX-FE-YY`, donde `XX` es el caso de prueba
del backend al que acompaña y `YY` el orden dentro del frontend.

## Ejecución

```powershell
# Suite completa
npx vitest run test/unit/modules/accounting

# Un caso concreto con detalle
npx vitest run test/unit/modules/accounting/CP-CON-10-FE-01.accounting-periods-page.test.tsx --reporter=verbose
```

## Logs y reportes

- `logs/contabilidad.log` — salida detallada de la ejecución.
- `logs/contabilidad.json` — reporte JSON con cada archivo y prueba.

Se regeneran con:

```powershell
npx vitest run test/unit/modules/accounting --reporter=verbose 2>&1 | Tee-Object -FilePath test/unit/modules/accounting/logs/contabilidad.log
npx vitest run test/unit/modules/accounting --reporter=json --outputFile=test/unit/modules/accounting/logs/contabilidad.json
```

## Mapa de casos de prueba

| CP | Componente o página | Escenarios |
| --- | --- | --- |
| CP-CON-01-FE-01 | `AccountCombobox` | Búsqueda por código y nombre, jerarquía y cuentas inactivas |
| CP-CON-02-FE-01 | `EntryDetailDialog` | Líneas reales, cuadre y origen |
| CP-CON-02-FE-02 | `ManualEntryModal` | Apertura con dos líneas, aviso de descuadre y bloqueo del registro |
| CP-CON-02-FE-03 | `DoubleEntryBalanceCard` | Asiento cuadrado, descuadre y totales en cero |
| CP-CON-04-FE-01 | Etiquetas de origen | Diccionario de orígenes legibles |
| CP-CON-04-FE-02 | `AccountingEntriesPage` | Listado de asientos, estado y período vacío |
| CP-CON-05-FE-01 | `AccountingLedgerPage` | Sin cuenta elegida, selector y error de consulta |
| CP-CON-06-FE-01 | `AccountingTrialBalancePage` | Saldos por cuenta y diferencia |
| CP-CON-09-FE-01 | `AccountingPeriodsPage` (tabla) | Encabezado del año y contadores |
| CP-CON-10-FE-01 | `AccountingPeriodsPage` (reapertura) | Listado, diálogo de motivo y bloqueo sin motivo |
| CP-CON-11-FE-01 | `AnnualCloseWizard` | Cuatro pasos y resultado del ejercicio |
| CP-CON-12-FE-01 | `AccountingRulesPage` | Proceso cuadrado, líneas y sin reglas |
| CP-CON-12-FE-02 | `AccountDistributionEditor` | Reparto, línea nueva y cálculo de lo que falta |
| CP-CON-12-FE-03 | `AccountingGuidePage` | Procesos, asientos y totales |
| CP-CON-13-FE-01 | `AccountingPlePage` | Las cinco tramas y la validación previa |
| CP-CON-14-FE-01 | `AccountingAuditPage` | Hallazgos y regularización |

## Convención

- Archivo: `CP-CON-XX-FE-YY.<slug>.test.tsx`
- Primer `describe`: `'CP-CON-XX-FE-YY | <Componente>'`
- Cada `it` empieza con el identificador del escenario.

## Estado

16 archivos · 72 pruebas · todas en verde.
