# Evidencias de Pruebas End-to-End (E2E) — Importaciones e Inventario / Kardex

* **Scripts:**
  * Importaciones: `e2e/importaciones/E2E-IMP.spec.ts` (`3` flujos: `E2E-IMP-01` a `E2E-IMP-03`)
  * Inventario y Kardex: `e2e/inventario/E2E-INV.spec.ts` (`3` flujos: `E2E-INV-01` a `E2E-INV-03`)
* **Configuración:** `playwright.config.ts` (`baseURL: http://localhost:5173`, `video: 'on'`, `slowMo: 500`)
* **Carpetas de salida:** `videos/`, `capturas/`, `logs/e2e-ejecucion-completa.log`, `json/` (`playwright-results.json`, `customs-e2e.json`, `inventory-e2e.json`)
* **Prerrequisito:** Tener encendidos en local el **Backend** y el **Frontend (`http://localhost:5173`)**.

---

## Comandos globales (para correr todo el módulo y generar JSON/Videos)
* **Importaciones:**
  ```powershell
  npx playwright test e2e/importaciones/E2E-IMP.spec.ts
  ```
* **Inventario y Kardex:**
  ```powershell
  npx playwright test e2e/inventario/E2E-INV.spec.ts
  ```
* **Ambos módulos juntos:**
  ```powershell
  npx playwright test e2e/importaciones/E2E-IMP.spec.ts e2e/inventario/E2E-INV.spec.ts
  ```

---

## 1. Flujos E2E — Módulo de Importaciones (`e2e/importaciones/E2E-IMP.spec.ts`)

### E2E-IMP-01 · Cotización RFQ, Proforma con PDF, Adjudicación y Registro de Pedido al Exterior
* **Caso de Uso ligado:** `CU-IMP-01`, `CU-IMP-02`, `CU-IMP-03`, `CU-IMP-04`
* **Descripción:** Crea una mesa RFQ real, registra una oferta de proveedor extranjero adjuntando `e2e/fixtures/documento-prueba.pdf`, adjudica la proforma en la matriz comparativa y registra el Pedido al Exterior en `/customs/orders`.
* **Comando específico (para video y capturas individuales):**
  ```powershell
  npx playwright test e2e/importaciones/E2E-IMP.spec.ts -g "E2E-IMP-01"
  ```
* **Evidencias generadas:** `videos/E2E-IMP-01.webm` y `capturas/E2E-IMP-01-*.png`.

---

### E2E-IMP-02 · Aprobación en Módulo de Compras y Avance a Tránsito Aduanero
* **Caso de Uso ligado:** `CU-IMP-04`, `CU-IMP-05`, `CU-IMP-06`
* **Descripción:** Filtra pedidos al exterior en `/purchases` por estado `PENDIENTE_COMPRA`, confirma la compra para desbloquear la importación y verifica el avance en `/customs/orders` y `/customs/shipments`.
* **Comando específico (para video y capturas individuales):**
  ```powershell
  npx playwright test e2e/importaciones/E2E-IMP.spec.ts -g "E2E-IMP-02"
  ```
* **Evidencias generadas:** `videos/E2E-IMP-02.webm` y `capturas/E2E-IMP-02-*.png`.

---

### E2E-IMP-03 · Despacho DAM, Tributos CDA en CxP, Costeo NIC 2 e Ingreso Kardex Op. 18
* **Caso de Uso ligado:** `CU-IMP-08`, `CU-IMP-09`, `CU-IMP-10`, `CU-IMP-11`, `CU-IMP-12`, `CU-IMP-14`
* **Descripción:** Recorre en flujo continuo Despacho DAM (`/customs/declarations`), Liquidaciones CDA (`/customs/settlements`), obligaciones en `/purchases`, Costeo NIC 2 (`/customs/landed-cost`), Contabilidad Aduanera (`/customs/accounting`) y Kardex General (`/kardex/general`).
* **Comando específico (para video y capturas individuales):**
  ```powershell
  npx playwright test e2e/importaciones/E2E-IMP.spec.ts -g "E2E-IMP-03"
  ```
* **Evidencias generadas:** `videos/E2E-IMP-03.webm` y `capturas/E2E-IMP-03-*.png`.

---

## 2. Flujos E2E — Módulo de Inventario y Kardex (`e2e/inventario/E2E-INV.spec.ts`)

### E2E-INV-01 · Resumen, Existencias/Catálogo, Mantenedores y Ficha Técnica de Producto
* **Caso de Uso ligado:** `CU-INV-01`, `CU-INV-02`, `CU-INV-07`
* **Descripción:** Verifica el Resumen de Inventario (`/inventory/dashboard`), el catálogo en Existencias (`/inventory/stocks`), la apertura del modal de Mantenedores SUNAT y el modal de Nuevo Producto (Ficha Técnica).
* **Comando específico (para video y capturas individuales):**
  ```powershell
  npx playwright test e2e/inventario/E2E-INV.spec.ts -g "E2E-INV-01"
  ```
* **Evidencias generadas:** `videos/E2E-INV-01.webm` y `capturas/E2E-INV-01-*.png`.

---

### E2E-INV-02 · Movimientos Manuales, Saldo Inicial, Transferencias y Toma Física
* **Caso de Uso ligado:** `CU-INV-03`, `CU-INV-04`, `CU-INV-05`, `CU-INV-06`
* **Descripción:** Recorre las 4 pantallas operativas de existencias: Saldo Inicial (`/inventory/opening`), Movimientos (`/inventory/movements`), Transferencias (`/inventory/transfers`) y Ajustes / Toma Física (`/inventory/adjustments`).
* **Comando específico (para video y capturas individuales):**
  ```powershell
  npx playwright test e2e/inventario/E2E-INV.spec.ts -g "E2E-INV-02"
  ```
* **Evidencias generadas:** `videos/E2E-INV-02.webm` y `capturas/E2E-INV-02-*.png`.

---

### E2E-INV-03 · Kardex Valorizado General, Kardex por Producto, PLE y Simulador de Costeo
* **Caso de Uso ligado:** `CU-INV-07`, `CU-INV-08`, `CU-INV-09`, `CU-INV-10`
* **Descripción:** Verifica Kardex General (`/kardex/general`), Kardex por Producto (`/kardex/producto`) y Configuración de Costeo / Simulador What-If (`/inventory/config`).
* **Comando específico (para video y capturas individuales):**
  ```powershell
  npx playwright test e2e/inventario/E2E-INV.spec.ts -g "E2E-INV-03"
  ```
* **Evidencias generadas:** `videos/E2E-INV-03.webm` y `capturas/E2E-INV-03-*.png`.
