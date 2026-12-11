# Evidencias de Pruebas Unitarias Frontend — Importaciones (`customs`) e Inventario / Kardex (`inventory`)

* **Total verificado:** 26 suites (`18` en `test/unit/modules/customs` + `8` en `test/unit/modules/inventory`) / 122 pruebas pasando al 100%.
* **Carpeta de logs reales:** [logs](./logs/)
* **Reportes JSON por módulo:** [json/customs.json](./json/customs.json) · [json/inventory.json](./json/inventory.json)
* **Comando global:**
  ```powershell
  npx vitest run --maxWorkers=2 test/unit/modules/customs test/unit/modules/inventory
  ```

---

## 1. Módulo de Importaciones (`test/unit/modules/customs`)

### 1.1 `partnerFormCustomsStandardization.test.tsx` (5 pruebas)
* **Caso de Uso:** `CU-IMP-01`: Gestionar Proveedores del Exterior
* **Caso de Prueba asociado al Caso de Uso:** `CP-IMP-01-FE-01`
* **Comando de ejecución:**
  ```powershell
  npx vitest run test/unit/modules/customs/partnerFormCustomsStandardization.test.tsx --reporter=verbose
  ```
* **Escenarios:** Renderizado del formulario estandarizado de 4 secciones en modo `customs`, conservación de roles en Facturación con `initialRole="IMPORTADOR"`, conmutación dinámica al marcar `IMPORTADOR`, edición de tercero `IMPORTADOR` y vista general para `CLIENTE`.
* **Descripción:** Valida que `PartnerFormDialog` adapte sus secciones y validaciones fiscales/bancarias según el rol `IMPORTADOR` o `CLIENTE`.
* **Workflow (Pasos):** 1. Renderizar `PartnerFormDialog` con distintos `context` y `initialRole`. 2. Alternar checkbox `IMPORTADOR`. 3. Verificar secciones y visibilidad de campos RUC/DNI vs. proveedor exterior.
* **Resultado esperado:** Muestra las 4 secciones de proveedor exterior cuando corresponde y oculta roles en modo `customs`.
* **Resultado obtenido:** **APROBADO** (`5/5` pruebas pasando).
* **Captura:** *`[Colocar aquí la captura de pantalla de la ejecución del comando]`*
* **Archivo Log:** [partnerFormCustomsStandardization.log](./logs/partnerFormCustomsStandardization.log)

---

### 1.2 `newImportOrderSuppliers.test.tsx` (1 prueba)
* **Caso de Uso:** `CU-IMP-01`: Gestionar Proveedores del Exterior
* **Caso de Prueba asociado al Caso de Uso:** `CP-IMP-01-FE-02`
* **Comando de ejecución:**
  ```powershell
  npx vitest run test/unit/modules/customs/newImportOrderSuppliers.test.tsx --reporter=verbose
  ```
* **Escenarios:** Selección de proveedor exterior dentro de `NewImportOrderModal` cargando automáticamente su documento fiscal, dirección y cuenta bancaria receptora (SWIFT) sin navegar fuera del modal.
* **Descripción:** Verifica la resolución por API de proveedor y banco receptor dentro del formulario de Orden de Importación.
* **Workflow (Pasos):** 1. Mockear `masterDataApi` e `inventoryApi`. 2. Renderizar `NewImportOrderModal`. 3. Seleccionar proveedor en el `<select>` y verificar campos autocompletados y ruta actual.
* **Resultado esperado:** Muestra razón social, Tax ID, dirección y banco receptor con SWIFT manteniendo la ruta en `/customs/orders`.
* **Resultado obtenido:** **APROBADO** (`1/1` prueba pasando, sin errores en `stderr`).
* **Captura:** *`[Colocar aquí la captura de pantalla de la ejecución del comando]`*
* **Archivo Log:** [newImportOrderSuppliers.log](./logs/newImportOrderSuppliers.log)

---

### 1.3 `newQuotationModalValidation.test.tsx` (6 pruebas)
* **Caso de Uso:** `CU-IMP-02`: Gestionar Cotizaciones y Proformas (RFQ)
* **Caso de Prueba asociado al Caso de Uso:** `CP-IMP-02-FE-01`
* **Comando de ejecución:**
  ```powershell
  npx vitest run test/unit/modules/customs/newQuotationModalValidation.test.tsx --reporter=verbose
  ```
* **Escenarios:** Límite de 100 caracteres en título, bloqueo ante campos obligatorios faltantes, creación válida de RFQ, sincronización de Incoterms/Monedas activos, bloqueo de negativos en cantidad/FOB, límite de 150 chars en notas y autocompletado de SPN (10 dígitos) desde inventario.
* **Descripción:** Verifica las validaciones de entrada y sincronización de catálogos en `NewQuotationModal`.
* **Workflow (Pasos):** 1. Renderizar `NewQuotationModal` con mocks de `masterDataApi` e inventario. 2. Ingresar valores inválidos/límite y enviar formulario. 3. Completar datos válidos y confirmar envío.
* **Resultado esperado:** Bloquea envíos incompletos o negativos y envía payload válido al completar los campos requeridos.
* **Resultado obtenido:** **APROBADO** (`6/6` pruebas pasando).
* **Captura:** *`[Colocar aquí la captura de pantalla de la ejecución del comando]`*
* **Archivo Log:** [newQuotationModalValidation.log](./logs/newQuotationModalValidation.log)

---

### 1.4 `addProformaModal.test.tsx` (4 pruebas)
* **Caso de Uso:** `CU-IMP-02`: Gestionar Cotizaciones y Proformas (RFQ)
* **Caso de Prueba asociado al Caso de Uso:** `CP-IMP-02-FE-02`
* **Comando de ejecución:**
  ```powershell
  npx vitest run test/unit/modules/customs/addProformaModal.test.tsx --reporter=verbose
  ```
* **Escenarios:** Ítems de cotización en solo lectura, catálogo de puertos, exigencia de `P. Unit. > 0`, validación de N° Proforma/notas/plazo, control de dígitos/decimales sin `0` fijo y edición conservando documento.
* **Descripción:** Valida la usabilidad y reglas numéricas de `AddProformaModal`.
* **Workflow (Pasos):** 1. Abrir modal para nueva proforma y para edición. 2. Probar valores vacíos/negativos y flete/seguro desproporcionado. 3. Validar alertas y envío correcto.
* **Resultado esperado:** Exige precio unitario positivo, notas obligatorias y conserva documento adjunto al editar.
* **Resultado obtenido:** **APROBADO** (`4/4` pruebas pasando).
* **Captura:** *`[Colocar aquí la captura de pantalla de la ejecución del comando]`*
* **Archivo Log:** [addProformaModal.log](./logs/addProformaModal.log)

---

### 1.5 `quotationComparisonMatrixAccept.test.tsx` (1 prueba)
* **Caso de Uso:** `CU-IMP-03`: Adjudicar Proforma Ganadora
* **Caso de Prueba asociado al Caso de Uso:** `CP-IMP-03-FE-01`
* **Comando de ejecución:**
  ```powershell
  npx vitest run test/unit/modules/customs/quotationComparisonMatrixAccept.test.tsx --reporter=verbose
  ```
* **Escenarios:** Visualización de botones "Aceptar oferta", "Editar", documento adjunto y exigencia de motivo de adjudicación (máx. 250 caracteres) antes de confirmar.
* **Descripción:** Verifica `QuotationComparisonMatrix` en la adjudicación comparativa de proformas.
* **Workflow (Pasos):** 1. Renderizar matriz comparativa con ofertas. 2. Pulsar "Aceptar oferta". 3. Intentar confirmar sin motivo o excediendo 250 caracteres y luego enviar motivo válido.
* **Resultado esperado:** Bloquea confirmación sin motivo válido y ejecuta adjudicación al cumplir la regla.
* **Resultado obtenido:** **APROBADO** (`1/1` prueba pasando).
* **Captura:** *`[Colocar aquí la captura de pantalla de la ejecución del comando]`*
* **Archivo Log:** [quotationComparisonMatrixAccept.log](./logs/quotationComparisonMatrixAccept.log)

---

### 1.6 `newImportOrderQuotationPrefill.test.tsx` (2 pruebas)
* **Caso de Uso:** `CU-IMP-04`: Gestionar Orden de Importación
* **Caso de Prueba asociado al Caso de Uso:** `CP-IMP-04-FE-01`
* **Comando de ejecución:**
  ```powershell
  npx vitest run test/unit/modules/customs/newImportOrderQuotationPrefill.test.tsx --reporter=verbose
  ```
* **Escenarios:** Autocompletado de proveedor, términos, documento heredado e ítems desde la proforma ganadora enviando `quotationId`, más lectura local en DataURL y validaciones de campos.
* **Descripción:** Valida la precarga automática desde Apartado 1 hacia `NewImportOrderModal`.
* **Workflow (Pasos):** 1. Abrir `NewImportOrderModal` con una cotización adjudicada. 2. Verificar campos precargados. 3. Enviar orden y comprobar `quotationId` en payload.
* **Resultado esperado:** Hereda todos los términos de la oferta ganadora y registra la OC vinculada.
* **Resultado obtenido:** **APROBADO** (`2/2` pruebas pasando).
* **Captura:** *`[Colocar aquí la captura de pantalla de la ejecución del comando]`*
* **Archivo Log:** [newImportOrderQuotationPrefill.log](./logs/newImportOrderQuotationPrefill.log)

---

### 1.7 `addOrderDocumentModal.test.tsx` (3 pruebas)
* **Caso de Uso:** `CU-IMP-04`: Gestionar Orden de Importación
* **Caso de Prueba asociado al Caso de Uso:** `CP-IMP-04-FE-02`
* **Comando de ejecución:**
  ```powershell
  npx vitest run test/unit/modules/customs/addOrderDocumentModal.test.tsx --reporter=verbose
  ```
* **Escenarios:** Bloqueo de etapa con `lockStage=true` filtrando tipos permitidos y exigiendo archivo físico real, toggle de visibilidad de documentos subidos y respeto del límite secuencial hasta Etapa 2 antes de Tránsito.
* **Descripción:** Verifica `AddOrderDocumentModal` y el checklist documental de órdenes.
* **Workflow (Pasos):** 1. Abrir modal con etapa bloqueada. 2. Verificar opciones del selector de documento. 3. Probar colapsado con flecha y bloqueo secuencial de etapas posteriores.
* **Resultado esperado:** Impide adjuntar documentos de otra etapa o sin archivo físico y respeta el orden secuencial.
* **Resultado obtenido:** **APROBADO** (`3/3` pruebas pasando).
* **Captura:** *`[Colocar aquí la captura de pantalla de la ejecución del comando]`*
* **Archivo Log:** [addOrderDocumentModal.log](./logs/addOrderDocumentModal.log)

---

### 1.8 `shipmentSchema.test.ts` (6 pruebas)
* **Caso de Uso:** `CU-IMP-05`: Generar Expediente Aduanero
* **Caso de Prueba asociado al Caso de Uso:** `CP-IMP-05-FE-01`
* **Comando de ejecución:**
  ```powershell
  npx vitest run test/unit/modules/customs/shipmentSchema.test.ts --reporter=verbose
  ```
* **Escenarios:** Formato oficial `EXP-YYYY-NNNNN`, rechazo de formato inválido, validación de Incoterm ICC 2020, código ISO de país (2 letras), intendencia aduanera (3 dígitos) y campos opcionales vacíos.
* **Descripción:** Valida el esquema Zod `shipmentSchema` de apertura de expedientes aduaneros.
* **Workflow (Pasos):** 1. Ejecutar `shipmentSchema.safeParse` con payload válido. 2. Probar valores inválidos en código de expediente, Incoterm, país y aduana.
* **Resultado esperado:** Acepta formatos oficiales y emite errores de validación específicos en formatos erróneos.
* **Resultado obtenido:** **APROBADO** (`6/6` pruebas pasando).
* **Captura:** *`[Colocar aquí la captura de pantalla de la ejecución del comando]`*
* **Archivo Log:** [shipmentSchema.log](./logs/shipmentSchema.log)

---

### 1.9 `shipmentTransitSection3.test.tsx` (9 pruebas)
* **Caso de Uso:** `CU-IMP-06`: Gestionar Expediente en Tránsito y Arribo
* **Caso de Prueba asociado al Caso de Uso:** `CP-IMP-06-FE-01`
* **Comando de ejecución:**
  ```powershell
  npx vitest run test/unit/modules/customs/shipmentTransitSection3.test.tsx --reporter=verbose
  ```
* **Escenarios:** Eliminación de placeholders ficticios en Kanban, ocultamiento de Numerar DAM en `COSTEADO` o sin agente, guía de 3 pasos sin checklist redundante, validaciones en `AddEventModal`, botón `Ver` en DataURL, habilitación de Numerar DAM solo en `ARRIBADO`, validaciones de `EditShipmentLogisticsModal` y `AddDocumentModal`.
* **Descripción:** Valida integralmente la Sección 3 (Tránsito y Arribo Internacional).
* **Workflow (Pasos):** 1. Renderizar Kanban y `ShipmentDetailPage` en estados `EN_TRANSITO`, `ARRIBADO` y `COSTEADO`. 2. Abrir modales de evento, logística B/L-ETA y documento VUCE. 3. Probar validaciones y bloqueos.
* **Resultado esperado:** Bloquea Numerar DAM hasta `ARRIBADO`, valida B/L sin espacios, fechas no futuras y muestra botón `Ver`.
* **Resultado obtenido:** **APROBADO** (`9/9` pruebas pasando).
* **Captura:** *`[Colocar aquí la captura de pantalla de la ejecución del comando]`*
* **Archivo Log:** [shipmentTransitSection3.log](./logs/shipmentTransitSection3.log)

---

### 1.10 `customsCalculations.test.ts` (4 pruebas)
* **Caso de Uso:** `CU-IMP-07`: Simular y Calcular Tributos Aduaneros (DUA / DAM)
* **Caso de Prueba asociado al Caso de Uso:** `CP-IMP-07-FE-01`
* **Comando de ejecución:**
  ```powershell
  npx vitest run test/unit/modules/customs/customsCalculations.test.ts --reporter=verbose
  ```
* **Escenarios:** Liquidación Caso Oficial SUNAT (`$10,000` FOB), arancel 0% bajo TLC, entradas vacías/cero sin `NaN` y prorrateo de CIF/aranceles por peso FOB de cada serie.
* **Descripción:** Verifica las funciones matemáticas de `customsCalculations.ts` en Frontend.
* **Workflow (Pasos):** 1. Invocar `calculateCustomsTaxes` con casos SUNAT, TLC y ceros. 2. Invocar `calculateItemProrating` con múltiples series.
* **Resultado esperado:** Cálculos exactos al centavo y cero valores `NaN`.
* **Resultado obtenido:** **APROBADO** (`4/4` pruebas pasando).
* **Captura:** *`[Colocar aquí la captura de pantalla de la ejecución del comando]`*
* **Archivo Log:** [customsCalculations.log](./logs/customsCalculations.log)

---

### 1.11 `duaWizardSchema.test.ts` (9 pruebas)
* **Caso de Uso:** `CU-IMP-08`: Registrar y Numerar Declaración Aduanera (DAM)
* **Caso de Prueba asociado al Caso de Uso:** `CP-IMP-08-FE-01`
* **Comando de ejecución:**
  ```powershell
  npx vitest run test/unit/modules/customs/duaWizardSchema.test.ts --reporter=verbose
  ```
* **Escenarios:** Validaciones Zod por cada uno de los 4 pasos del Wizard DUA (aduana, régimen, modalidad, SPN 10 dígitos y cuadre FOB).
* **Descripción:** Verifica las reglas Zod de `duaWizardSchema`.
* **Workflow (Pasos):** 1. Evaluar cada esquema de paso con entradas conformes y erróneas. 2. Verificar mensajes de error.
* **Resultado esperado:** Aprueba payloads completos y rechaza formatos o cuadres inválidos.
* **Resultado obtenido:** **APROBADO** (`9/9` pruebas pasando).
* **Captura:** *`[Colocar aquí la captura de pantalla de la ejecución del comando]`*
* **Archivo Log:** [duaWizardSchema.log](./logs/duaWizardSchema.log)

---

### 1.12 `customsValidation.test.ts` (6 pruebas)
* **Caso de Uso:** `CU-IMP-08`: Registrar y Numerar Declaración Aduanera (DAM)
* **Caso de Prueba asociado al Caso de Uso:** `CP-IMP-08-FE-02`
* **Comando de ejecución:**
  ```powershell
  npx vitest run test/unit/modules/customs/customsValidation.test.ts --reporter=verbose
  ```
* **Escenarios:** Máscara oficial DAM/DUA, subpartida arancelaria de 10 dígitos (con/sin puntos) y regla `.refine` de cuadre estricto entre FOB global y sumatoria de series.
* **Descripción:** Valida el esquema `duaSchema`.
* **Workflow (Pasos):** 1. Probar `duaSchema.safeParse` con formatos DAM válidos/truncados, SPN y descuadres de FOB.
* **Resultado esperado:** Rechaza formatos truncados y emite error específico ante descuadre FOB.
* **Resultado obtenido:** **APROBADO** (`6/6` pruebas pasando).
* **Captura:** *`[Colocar aquí la captura de pantalla de la ejecución del comando]`*
* **Archivo Log:** [customsValidation.log](./logs/customsValidation.log)

---

### 1.13 `declarationsSection4.test.tsx` (5 pruebas)
* **Caso de Uso:** `CU-IMP-09` y `CU-IMP-10` (Canal SUNAT, Levante y Tributos CDA)
* **Caso de Prueba asociado al Caso de Uso:** `CP-IMP-09-FE-01`
* **Comando de ejecución:**
  ```powershell
  npx vitest run test/unit/modules/customs/declarationsSection4.test.tsx --reporter=verbose
  ```
* **Escenarios:** Normalización de respuesta del Wizard (`normalizeDeclarationRecord`), bandeja de arribados pendientes, CTA de pago CDA, botones Asignar Canal / Paso 5, filtrado `?declarationId` en liquidación sin `S/ NaN` con estado `EN CXP COMPRAS`, y precarga en `DuaRegistrationWizardPage`.
* **Descripción:** Verifica los flujos completos de Sección 4 (Despacho y Declaración Aduanera).
* **Workflow (Pasos):** 1. Probar `normalizeDeclarationRecord`. 2. Renderizar `DeclarationsListPage`, `CustomsLiquidationPage` y `DuaRegistrationWizardPage` con mocks de APIs y bancos autorizados. 3. Verificar textos, botones y navegación.
* **Resultado esperado:** Renderiza deuda CDA numérica sin `NaN`, muestra `EN CXP COMPRAS` y precarga B/L e ítems desde `?shipmentId`.
* **Resultado obtenido:** **APROBADO** (`5/5` pruebas pasando, sin warnings).
* **Captura:** *`[Colocar aquí la captura de pantalla de la ejecución del comando]`*
* **Archivo Log:** [declarationsSection4.log](./logs/declarationsSection4.log)

---

### 1.14 `paySettlementSchema.test.ts` (5 pruebas)
* **Caso de Uso:** `CU-IMP-10`: Liquidar y Pagar Tributos CDA
* **Caso de Prueba asociado al Caso de Uso:** `CP-IMP-10-FE-01`
* **Comando de ejecución:**
  ```powershell
  npx vitest run test/unit/modules/customs/paySettlementSchema.test.ts --reporter=verbose
  ```
* **Escenarios:** Pago bancario con código de banco de 3 dígitos y número de operación válido, pago sin URL de voucher, rechazo por código de banco distinto a 3 dígitos, operación < 4 caracteres y URL inválida.
* **Descripción:** Valida `paySettlementSchema` para pagos CDA Teledespacho.
* **Workflow (Pasos):** 1. Ejecutar `safeParse` con datos válidos, opcionales e inválidos.
* **Resultado esperado:** Acepta códigos de 3 dígitos y rechaza operaciones cortas o URLs mal formadas.
* **Resultado obtenido:** **APROBADO** (`5/5` pruebas pasando).
* **Captura:** *`[Colocar aquí la captura de pantalla de la ejecución del comando]`*
* **Archivo Log:** [paySettlementSchema.log](./logs/paySettlementSchema.log)

---

### 1.15 `goodsReceiptSchema.test.ts` (7 pruebas)
* **Caso de Uso:** `CU-IMP-11`: Confirmar Recepción Física en Almacén
* **Caso de Prueba asociado al Caso de Uso:** `CP-IMP-11-FE-01`
* **Comando de ejecución:**
  ```powershell
  npx vitest run test/unit/modules/customs/goodsReceiptSchema.test.ts --reporter=verbose
  ```
* **Escenarios:** Validaciones Zod de Acta de Recepción física (`REC-...`, cantidades conformes/mermas no negativas y observaciones).
* **Descripción:** Verifica `goodsReceiptSchema`.
* **Workflow (Pasos):** 1. Ejecutar `safeParse` con actas conformes, con mermas y con campos inválidos.
* **Resultado esperado:** Valida consistencia de cantidades y formato de código de acta.
* **Resultado obtenido:** **APROBADO** (`7/7` pruebas pasando).
* **Captura:** *`[Colocar aquí la captura de pantalla de la ejecución del comando]`*
* **Archivo Log:** [goodsReceiptSchema.log](./logs/goodsReceiptSchema.log)

---

### 1.16 `landedCostSection5.test.tsx` (5 pruebas)
* **Caso de Uso:** `CU-IMP-11` y `CU-IMP-12` (Recepción Física y Costeo Landed Cost NIC 2)
* **Caso de Prueba asociado al Caso de Uso:** `CP-IMP-12-FE-01`
* **Comando de ejecución:**
  ```powershell
  npx vitest run test/unit/modules/customs/landedCostSection5.test.tsx --reporter=verbose
  ```
* **Escenarios:** Visualización de proveedor real, código `REC-EXP` corto y DAM oficial sin UUID, bloqueo de aprobación de Paso 5.2 hasta firmar Acta, cálculo automático de Conforme (`Recibida - Averiada`) y validación en `AddLocalExpenseModal` (RUC Mód. 11, IGV <= 18% y facturas duplicadas).
* **Descripción:** Valida la Sección 5 completa (Recojo, Acta, Gastos Locales y Aprobación hacia Kardex).
* **Workflow (Pasos):** 1. Renderizar página de Sección 5 con expediente `CON_LEVANTE`. 2. Verificar bloqueo de aprobación sin Acta. 3. Firmar Acta y registrar factura local válida/inválida.
* **Resultado esperado:** Bloquea costeo previo al Acta, calcula conforme automáticamente y valida comprobantes locales según SUNAT/NIC 2.
* **Resultado obtenido:** **APROBADO** (`5/5` pruebas pasando).
* **Captura:** *`[Colocar aquí la captura de pantalla de la ejecución del comando]`*
* **Archivo Log:** [landedCostSection5.log](./logs/landedCostSection5.log)

---

### 1.17 `localExpenseSchema.test.ts` (9 pruebas)
* **Caso de Uso:** `CU-IMP-12`: Costear Importación (Landed Cost NIC 2)
* **Caso de Prueba asociado al Caso de Uso:** `CP-IMP-12-FE-02`
* **Comando de ejecución:**
  ```powershell
  npx vitest run test/unit/modules/customs/localExpenseSchema.test.ts --reporter=verbose
  ```
* **Escenarios:** Formato de serie electrónica (`F001`, `E001`, `0001`), cuadre `Total = Neto + IGV`, métodos de prorrateo NIC 2 y rechazo de montos negativos o RUC inválido.
* **Descripción:** Valida `localExpenseSchema`.
* **Workflow (Pasos):** 1. Ejecutar `safeParse` sobre comprobantes locales válidos y con descuadres.
* **Resultado esperado:** Rechaza descuadres entre neto, IGV y total y valida series oficiales.
* **Resultado obtenido:** **APROBADO** (`9/9` pruebas pasando).
* **Captura:** *`[Colocar aquí la captura de pantalla de la ejecución del comando]`*
* **Archivo Log:** [localExpenseSchema.log](./logs/localExpenseSchema.log)

---

### 1.18 `customsDashboardPage.test.tsx` (2 pruebas)
* **Caso de Uso:** `CU-IMP-14`: Sincronizar Contabilidad y Catálogos de Importación
* **Caso de Prueba asociado al Caso de Uso:** `CP-IMP-14-FE-01`
* **Comando de ejecución:**
  ```powershell
  npx vitest run test/unit/modules/customs/customsDashboardPage.test.tsx --reporter=verbose
  ```
* **Escenarios:** Visualización de canales SUNAT reales, exclusión de `COSTEADO` en Embarques en Curso, redondeo PEN a 2 decimales, generación de alertas reales y estado verde "Sin alertas críticas".
* **Descripción:** Valida las métricas y el semáforo de plazos en `CustomsDashboardPage`.
* **Workflow (Pasos):** 1. Renderizar `CustomsDashboardPage` con datos reales mockeados (con alertas y sin alertas). 2. Verificar KPIs y tarjetas de semáforo.
* **Resultado esperado:** Muestra conteos reales sin datos sintéticos y estado verde cuando todo está al día.
* **Resultado obtenido:** **APROBADO** (`2/2` pruebas pasando).
* **Captura:** *`[Colocar aquí la captura de pantalla de la ejecución del comando]`*
* **Archivo Log:** [customsDashboardPage.log](./logs/customsDashboardPage.log)

---

## 2. Módulo de Inventario y Kardex (`test/unit/modules/inventory`)

### 2.1 `productModalStocksValidation.test.tsx` (3 pruebas)
* **Caso de Uso:** `CU-INV-01` y `CU-INV-02` (Catálogo de Productos, Existencias y Mantenedores)
* **Caso de Prueba asociado al Caso de Uso:** `CP-INV-01-FE-01`
* **Comando de ejecución:**
  ```powershell
  npx vitest run test/unit/modules/inventory/productModalStocksValidation.test.tsx --reporter=verbose
  ```
* **Escenarios:** Conteo único de SKUs en "Total Ítems en Catálogo" aunque existan en múltiples almacenes, sincronización de `NIU` sin bloque redundante ni `NaN`, cambio automático a pestaña con error (ej. SPN inválido) y apertura de Mantenedores en la pestaña correcta.
* **Descripción:** Valida `InventoryStocksPage` y `ProductModal`.
* **Workflow (Pasos):** 1. Renderizar `InventoryStocksPage` con SKU repetido en 2 almacenes. 2. Abrir `ProductModal` y enviar campos vacíos o SPN inválido en pestaña Importado. 3. Abrir Mantenedores desde el botón contextual.
* **Resultado esperado:** Cuenta SKUs únicos, evita `NaN` y navega a la pestaña exacta con error o catálogo.
* **Resultado obtenido:** **APROBADO** (`3/3` pruebas pasando).
* **Captura:** *`[Colocar aquí la captura de pantalla de la ejecución del comando]`*
* **Archivo Log:** [productModalStocksValidation.log](./logs/productModalStocksValidation.log)

---

### 2.2 `productSchema.test.ts` (6 pruebas)
* **Caso de Uso:** `CU-INV-01`: Gestionar Catálogo de Productos y Existencias
* **Caso de Prueba asociado al Caso de Uso:** `CP-INV-01-FE-02`
* **Comando de ejecución:**
  ```powershell
  npx vitest run test/unit/modules/inventory/productSchema.test.ts --reporter=verbose
  ```
* **Escenarios:** Producto conforme, rechazo de SKU corto, descripción corta, stock mínimo negativo, aceptación de código de barras EAN-13 y rechazo de longitud inválida.
* **Descripción:** Valida el esquema Zod `productSchema`.
* **Workflow (Pasos):** 1. Ejecutar `safeParse` con producto válido e inválidos.
* **Resultado esperado:** Acepta EAN-13 válido y rechaza SKU/descripción corta o stock negativo.
* **Resultado obtenido:** **APROBADO** (`6/6` pruebas pasando).
* **Captura:** *`[Colocar aquí la captura de pantalla de la ejecución del comando]`*
* **Archivo Log:** [productSchema.log](./logs/productSchema.log)

---

### 2.3 `bloqueAInventoryUi.test.tsx` (4 pruebas)
* **Caso de Uso:** `CU-INV-03`, `CU-INV-04`, `CU-INV-05`, `CU-INV-06` (Saldo Inicial, Movimientos, Transferencias, Ajustes)
* **Caso de Prueba asociado al Caso de Uso:** `CP-INV-03-FE-01`
* **Comando de ejecución:**
  ```powershell
  npx vitest run test/unit/modules/inventory/bloqueAInventoryUi.test.tsx --reporter=verbose
  ```
* **Escenarios:** Verificación de stock en el almacén origen real en `TransferMovementModal`, lectura de método `FIFO` y filtro por almacén en `ManualMovementModal`, separación de sobrantes (`ENTRADA`) y faltantes (`SALIDA`) en `InventoryAdjustmentsPage`, y exigencia de Serie/Número y costo > 0 en `InventoryOpeningPage`.
* **Descripción:** Valida las pantallas operativas de existencias (Bloque A).
* **Workflow (Pasos):** 1. Renderizar los 4 formularios/páginas operativas. 2. Simular stock 0 en almacén origen, cambio a `SALIDA`, conteo físico mixto y saldo inicial sin serie/costo.
* **Resultado esperado:** Bloquea transferencias sin stock real, sincroniza operaciones al cambiar dirección y separa correctamente sobrantes/faltantes.
* **Resultado obtenido:** **APROBADO** (`4/4` pruebas pasando).
* **Captura:** *`[Colocar aquí la captura de pantalla de la ejecución del comando]`*
* **Archivo Log:** [bloqueAInventoryUi.log](./logs/bloqueAInventoryUi.log)

---

### 2.4 `bloqueCInventoryUi.test.tsx` (1 prueba)
* **Caso de Uso:** `CU-INV-04`: Registrar Movimiento Manual de Inventario
* **Caso de Prueba asociado al Caso de Uso:** `CP-INV-04-FE-01`
* **Comando de ejecución:**
  ```powershell
  npx vitest run test/unit/modules/inventory/bloqueCInventoryUi.test.tsx --reporter=verbose
  ```
* **Escenarios:** Exclusión en `ManualMovementModal` de operaciones que ya tienen módulo propio (`02`, `16`, `01`) y visualización de aviso de asiento contable automático.
* **Descripción:** Verifica la limpieza de redundancias y enlace contable (Bloque C).
* **Workflow (Pasos):** 1. Renderizar `ManualMovementModal`. 2. Inspeccionar opciones del selector de operación SUNAT Tabla 12 y banner informativo.
* **Resultado esperado:** Oculta operaciones `02`, `16`, `01` del movimiento manual e informa del enlace contable.
* **Resultado obtenido:** **APROBADO** (`1/1` prueba pasando).
* **Captura:** *`[Colocar aquí la captura de pantalla de la ejecución del comando]`*
* **Archivo Log:** [bloqueCInventoryUi.log](./logs/bloqueCInventoryUi.log)

---

### 2.5 `manualMovementSchema.test.ts` (4 pruebas)
* **Caso de Uso:** `CU-INV-04`: Registrar Movimiento Manual de Inventario
* **Caso de Prueba asociado al Caso de Uso:** `CP-INV-04-FE-02`
* **Comando de ejecución:**
  ```powershell
  npx vitest run test/unit/modules/inventory/manualMovementSchema.test.ts --reporter=verbose
  ```
* **Escenarios:** Validación de entrada/salida válida, rechazo de cantidad `<= 0` y rechazo de dirección inválida.
* **Descripción:** Valida `manualMovementSchema`.
* **Workflow (Pasos):** 1. Ejecutar `safeParse` con movimientos válidos e inválidos.
* **Resultado esperado:** Exige cantidad positiva y dirección `ENTRADA` o `SALIDA`.
* **Resultado obtenido:** **APROBADO** (`4/4` pruebas pasando).
* **Captura:** *`[Colocar aquí la captura de pantalla de la ejecución del comando]`*
* **Archivo Log:** [manualMovementSchema.log](./logs/manualMovementSchema.log)

---

### 2.6 `bloqueBInventoryUi.test.tsx` (4 pruebas)
* **Caso de Uso:** `CU-INV-07`, `CU-INV-08`, `CU-INV-10` (Kardex, Costeo/Simulador y PLE)
* **Caso de Prueba asociado al Caso de Uso:** `CP-INV-07-FE-01`
* **Comando de ejecución:**
  ```powershell
  npx vitest run test/unit/modules/inventory/bloqueBInventoryUi.test.tsx --reporter=verbose
  ```
* **Escenarios:** Evaluación Art. 35 LIR y descarga PLE `12.1`/`13.1` en `InventoryPleBooksSection`, botón PLE y bloqueo de rango de fechas invertido en `InventoryKardexPage`, lectura de método real (`FIFO`) y filtro `warehouse_code` en `ProductKardexPage`, y alerta en Simulador What-If sin `NaN` en `InventoryConfigPage`.
* **Descripción:** Valida las pantallas de Kardex, PLE y Configuración de Costeo (Bloque B).
* **Workflow (Pasos):** 1. Renderizar `InventoryPleBooksSection`, `InventoryKardexPage`, `ProductKardexPage` e `InventoryConfigPage`. 2. Probar fechas invertidas, filtros de almacén y simulación de salida excedente.
* **Resultado esperado:** Bloquea fechas invertidas, muestra botón PLE, lee método `FIFO` y alerta sin mostrar `NaN`.
* **Resultado obtenido:** **APROBADO** (`4/4` pruebas pasando).
* **Captura:** *`[Colocar aquí la captura de pantalla de la ejecución del comando]`*
* **Archivo Log:** [bloqueBInventoryUi.log](./logs/bloqueBInventoryUi.log)

---

### 2.7 `inventory8eDocumentReference.test.tsx` (7 pruebas)
* **Caso de Uso:** `CU-INV-07`: Consultar Kardex Valorizado y Reportes
* **Caso de Prueba asociado al Caso de Uso:** `CP-INV-07-FE-02`
* **Comando de ejecución:**
  ```powershell
  npx vitest run test/unit/modules/inventory/inventory8eDocumentReference.test.tsx --reporter=verbose
  ```
* **Escenarios:** Normalización y renderizado uniforme de referencias documentales completas (ej. `F001-000123`, `118-2026-10-001234`) y correlativos sueltos en Kardex General.
* **Descripción:** Valida la consistencia visual de documentos sustentatorios en la tabla de Kardex.
* **Workflow (Pasos):** 1. Renderizar/probar formateador de referencia documental con distintos formatos SUNAT.
* **Resultado esperado:** Muestra de manera uniforme la serie y correlativo sin duplicaciones ni vacíos.
* **Resultado obtenido:** **APROBADO** (`7/7` pruebas pasando).
* **Captura:** *`[Colocar aquí la captura de pantalla de la ejecución del comando]`*
* **Archivo Log:** [inventory8eDocumentReference.log](./logs/inventory8eDocumentReference.log)

---

### 2.8 `pleExportSchema.test.ts` (4 pruebas)
* **Caso de Uso:** `CU-INV-10`: Gestionar Libros Electrónicos PLE (12.1 / 13.1) y Art. 35 LIR
* **Caso de Prueba asociado al Caso de Uso:** `CP-INV-10-FE-01`
* **Comando de ejecución:**
  ```powershell
  npx vitest run test/unit/modules/inventory/pleExportSchema.test.ts --reporter=verbose
  ```
* **Escenarios:** Evaluación válida Art. 35 LIR, rechazo de ingresos UIT negativos, payload válido para PLE `13.1` / `12.1` y rechazo de libro desconocido.
* **Descripción:** Valida `pleExportSchema` y `pleEvaluationSchema`.
* **Workflow (Pasos):** 1. Ejecutar `safeParse` sobre evaluación tributaria y exportación PLE.
* **Resultado esperado:** Solo admite libros `12.1` y `13.1` y UIT no negativa.
* **Resultado obtenido:** **APROBADO** (`4/4` pruebas pasando).
* **Captura:** *`[Colocar aquí la captura de pantalla de la ejecución del comando]`*
* **Archivo Log:** [pleExportSchema.log](./logs/pleExportSchema.log)
