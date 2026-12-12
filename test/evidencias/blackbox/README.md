# Evidencias de Pruebas de Caja Negra (UI) — Importaciones e Inventario / Kardex

* **Scripts:**
  * Importaciones: `test/blackbox/importaciones/CN-IMP.spec.ts` (`9` escenarios: `CN-IMP-01` a `CN-IMP-09`)
  * Inventario y Kardex: `test/blackbox/inventario/CN-INV.spec.ts` (`8` escenarios: `CN-INV-01` a `CN-INV-08`)
* **Configuración:** `playwright.blackbox.config.ts` (`baseURL: http://localhost:5173`, `screenshot: 'on'`, `video: 'off'`)
* **Directorio de ejecución:** `cd Fronted-sistema-mype-sunat`
* **Carpetas de salida:**
  * Capturas enfocadas: `capturas/` (`17` archivos `.png`)
  * Log completo: `logs/blackbox-ejecucion-completa.log`
  * Reportes JSON: `json/playwright-results.json`, `json/customs-blackbox.json`, `json/inventory-blackbox.json` y `json/por-caso/CN-*.json` (`17` JSON individuales)
* **Prerrequisito:** Tener encendidos en local el **Backend** y el **Frontend (`http://localhost:5173`)**.

---

## Comandos globales
* **Importaciones (9 escenarios):**
  ```powershell
  cd Fronted-sistema-mype-sunat
  npx playwright test -c playwright.blackbox.config.ts test/blackbox/importaciones/CN-IMP.spec.ts
  ```
* **Inventario y Kardex (8 escenarios):**
  ```powershell
  cd Fronted-sistema-mype-sunat
  npx playwright test -c playwright.blackbox.config.ts test/blackbox/inventario/CN-INV.spec.ts
  ```
* **Todos los escenarios (17 en total):**
  ```powershell
  cd Fronted-sistema-mype-sunat
  npx playwright test -c playwright.blackbox.config.ts
  ```

---

## 1. Caja Negra — Importaciones (`CN-IMP-01` a `CN-IMP-09`)
* `CN-IMP-01`: `npx playwright test -c playwright.blackbox.config.ts test/blackbox/importaciones/CN-IMP.spec.ts -g "CN-IMP-01"` → `capturas/CN-IMP-01-error-proveedor.png` · `json/por-caso/CN-IMP-01.json`
* `CN-IMP-02`: `npx playwright test -c playwright.blackbox.config.ts test/blackbox/importaciones/CN-IMP.spec.ts -g "CN-IMP-02"` → `capturas/CN-IMP-02-error-rfq.png` · `json/por-caso/CN-IMP-02.json`
* `CN-IMP-03`: `npx playwright test -c playwright.blackbox.config.ts test/blackbox/importaciones/CN-IMP.spec.ts -g "CN-IMP-03"` → `capturas/CN-IMP-03-simulador-limites.png` · `json/por-caso/CN-IMP-03.json`
* `CN-IMP-04`: `npx playwright test -c playwright.blackbox.config.ts test/blackbox/importaciones/CN-IMP.spec.ts -g "CN-IMP-04"` → `capturas/CN-IMP-04-landed-cost-control.png` · `json/por-caso/CN-IMP-04.json`
* `CN-IMP-05`: `npx playwright test -c playwright.blackbox.config.ts test/blackbox/importaciones/CN-IMP.spec.ts -g "CN-IMP-05"` → `capturas/CN-IMP-05-error-proforma.png` · `json/por-caso/CN-IMP-05.json`
* `CN-IMP-06`: `npx playwright test -c playwright.blackbox.config.ts test/blackbox/importaciones/CN-IMP.spec.ts -g "CN-IMP-06"` → `capturas/CN-IMP-06-error-pedido.png` · `json/por-caso/CN-IMP-06.json`
* `CN-IMP-07`: `npx playwright test -c playwright.blackbox.config.ts test/blackbox/importaciones/CN-IMP.spec.ts -g "CN-IMP-07"` → `capturas/CN-IMP-07-error-embarque.png` · `json/por-caso/CN-IMP-07.json`
* `CN-IMP-08`: `npx playwright test -c playwright.blackbox.config.ts test/blackbox/importaciones/CN-IMP.spec.ts -g "CN-IMP-08"` → `capturas/CN-IMP-08-dam-validacion.png` · `json/por-caso/CN-IMP-08.json`
* `CN-IMP-09`: `npx playwright test -c playwright.blackbox.config.ts test/blackbox/importaciones/CN-IMP.spec.ts -g "CN-IMP-09"` → `capturas/CN-IMP-09-error-config-aduanera.png` · `json/por-caso/CN-IMP-09.json`

## 2. Caja Negra — Inventario y Kardex (`CN-INV-01` a `CN-INV-08`)
* `CN-INV-01`: `npx playwright test -c playwright.blackbox.config.ts test/blackbox/inventario/CN-INV.spec.ts -g "CN-INV-01"` → `capturas/CN-INV-01-error-producto.png` · `json/por-caso/CN-INV-01.json`
* `CN-INV-02`: `npx playwright test -c playwright.blackbox.config.ts test/blackbox/inventario/CN-INV.spec.ts -g "CN-INV-02"` → `capturas/CN-INV-02-movimiento-validacion.png` · `json/por-caso/CN-INV-02.json`
* `CN-INV-03`: `npx playwright test -c playwright.blackbox.config.ts test/blackbox/inventario/CN-INV.spec.ts -g "CN-INV-03"` → `capturas/CN-INV-03-kardex-fechas-invertidas.png` · `json/por-caso/CN-INV-03.json`
* `CN-INV-04`: `npx playwright test -c playwright.blackbox.config.ts test/blackbox/inventario/CN-INV.spec.ts -g "CN-INV-04"` → `capturas/CN-INV-04-simulador-costeo.png` · `json/por-caso/CN-INV-04.json`
* `CN-INV-05`: `npx playwright test -c playwright.blackbox.config.ts test/blackbox/inventario/CN-INV.spec.ts -g "CN-INV-05"` → `capturas/CN-INV-05-error-mantenedores.png` · `json/por-caso/CN-INV-05.json`
* `CN-INV-06`: `npx playwright test -c playwright.blackbox.config.ts test/blackbox/inventario/CN-INV.spec.ts -g "CN-INV-06"` → `capturas/CN-INV-06-error-saldo-inicial.png` · `json/por-caso/CN-INV-06.json`
* `CN-INV-07`: `npx playwright test -c playwright.blackbox.config.ts test/blackbox/inventario/CN-INV.spec.ts -g "CN-INV-07"` → `capturas/CN-INV-07-error-transferencia.png` · `json/por-caso/CN-INV-07.json`
* `CN-INV-08`: `npx playwright test -c playwright.blackbox.config.ts test/blackbox/inventario/CN-INV.spec.ts -g "CN-INV-08"` → `capturas/CN-INV-08-error-ajuste.png` · `json/por-caso/CN-INV-08.json`

---

## 3. Caja Negra — Contabilidad (`CN-CON-01` a `CN-CON-10`)

* **Script:** `test/blackbox/contabilidad/CN-CON.spec.ts` (`10` escenarios: `CN-CON-01` a `CN-CON-10`)
* **Comando global:**
  ```powershell
  cd Fronted-sistema-mype-sunat
  npx playwright test -c playwright.blackbox.config.ts test/blackbox/contabilidad/CN-CON.spec.ts
  ```
* **Capturas:** `capturas/CN-CON-*.png` (`10` archivos)
* **Reportes JSON:** `json/contabilidad-blackbox.json` y `json/por-caso/CN-CON-*.json` (`10` JSON individuales)
* **Log completo:** `logs/blackbox-contabilidad.log`

* `CN-CON-01` · Asiento manual: campos vacíos, descuadre y valores negativos: `npx playwright test -c playwright.blackbox.config.ts test/blackbox/contabilidad/CN-CON.spec.ts -g "CN-CON-01"` → `capturas/CN-CON-01-error-asiento.png` · `json/por-caso/CN-CON-01.json`
* `CN-CON-02` · Asiento manual: el selector solo ofrece cuentas imputables: `npx playwright test -c playwright.blackbox.config.ts test/blackbox/contabilidad/CN-CON.spec.ts -g "CN-CON-02"` → `capturas/CN-CON-02-cuentas-imputables.png` · `json/por-caso/CN-CON-02.json`
* `CN-CON-03` · Libro Diario: búsqueda inexistente y rango de fechas invertido: `npx playwright test -c playwright.blackbox.config.ts test/blackbox/contabilidad/CN-CON.spec.ts -g "CN-CON-03"` → `capturas/CN-CON-03-diario-busqueda.png` · `json/por-caso/CN-CON-03.json`
* `CN-CON-04` · Libro Mayor: sin cuenta elegida y rango invertido: `npx playwright test -c playwright.blackbox.config.ts test/blackbox/contabilidad/CN-CON.spec.ts -g "CN-CON-04"` → `capturas/CN-CON-04-mayor-sin-cuenta.png` · `json/por-caso/CN-CON-04.json`
* `CN-CON-05` · Balance de Comprobación: período sin asientos y diferencia cero: `npx playwright test -c playwright.blackbox.config.ts test/blackbox/contabilidad/CN-CON.spec.ts -g "CN-CON-05"` → `capturas/CN-CON-05-balance-sin-asientos.png` · `json/por-caso/CN-CON-05.json`
* `CN-CON-06` · Períodos: cierre directo y reapertura que exige motivo: `npx playwright test -c playwright.blackbox.config.ts test/blackbox/contabilidad/CN-CON.spec.ts -g "CN-CON-06"` → `capturas/CN-CON-06-periodo-motivo.png` · `json/por-caso/CN-CON-06.json`
* `CN-CON-07` · Reglas: receta descuadrada y alta sin cuenta: `npx playwright test -c playwright.blackbox.config.ts test/blackbox/contabilidad/CN-CON.spec.ts -g "CN-CON-07"` → `capturas/CN-CON-07-regla-sin-cuenta.png` · `json/por-caso/CN-CON-07.json`
* `CN-CON-08` · Libros PLE: tramas disponibles y validación previa: `npx playwright test -c playwright.blackbox.config.ts test/blackbox/contabilidad/CN-CON.spec.ts -g "CN-CON-08"` → `capturas/CN-CON-08-ple-validacion.png` · `json/por-caso/CN-CON-08.json`
* `CN-CON-09` · Plan de cuentas: alta con datos incompletos y código ya ocupado: `npx playwright test -c playwright.blackbox.config.ts test/blackbox/contabilidad/CN-CON.spec.ts -g "CN-CON-09"` → `capturas/CN-CON-09-cuenta-duplicada.png` · `json/por-caso/CN-CON-09.json`
* `CN-CON-10` · Auditoría: simulación de regularización sin escribir datos: `npx playwright test -c playwright.blackbox.config.ts test/blackbox/contabilidad/CN-CON.spec.ts -g "CN-CON-10"` → `capturas/CN-CON-10-auditoria-simulacion.png` · `json/por-caso/CN-CON-10.json`
