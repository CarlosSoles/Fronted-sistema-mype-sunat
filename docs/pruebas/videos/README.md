# Videos de las pruebas end-to-end

Cada archivo corresponde a una prueba automatizada con Playwright sobre la aplicación publicada.
La grabación la genera la propia prueba: no es una captura manual.

## Cómo verlos

| Formato | Cómo se abre |
| --- | --- |
| `gif/E2E-*.gif` | **Se reproduce en el navegador** con un clic, sin descargar |
| `E2E-*.webm` | Se descarga y se abre con el reproductor; dura más y tiene mejor calidad |

Recomendación: abrir el GIF para la revisión rápida y el `.webm` si se quiere el recorrido completo.

## Contabilidad

| Caso | Video | GIF | Qué muestra |
| --- | --- | --- | --- |
| E2E-C1 | `E2E-C1.webm` | `gif/E2E-C1.gif` | Del listado del Libro Diario al detalle del asiento, con el indicador «Asiento cuadrado» |
| E2E-C2 | `E2E-C2.webm` | `gif/E2E-C2.gif` | Los tres reportes del período: Balance de Comprobación, Estado de Resultados y Balance General |
| E2E-C3 | `E2E-C3.webm` | `gif/E2E-C3.gif` | Descarga del Libro Diario 5.1 del PLE con el nombre normalizado |
| E2E-C4 | `E2E-C4.webm` | `gif/E2E-C4.gif` | El buscador de cuentas del asiento no ofrece cuentas de mayor |

## Importaciones

| Caso | Video | GIF | Qué muestra |
| --- | --- | --- | --- |
| E2E-I1 | `E2E-I1.webm` | `gif/E2E-I1.gif` | Panel general de importaciones |
| E2E-I2 | `E2E-I2.webm` | `gif/E2E-I2.gif` | Pedidos y órdenes de compra |
| E2E-I3 | `E2E-I3.webm` | `gif/E2E-I3.gif` | Proveedores del exterior |
| E2E-I4 | `E2E-I4.webm` | `gif/E2E-I4.gif` | Cotizaciones de importación |
| E2E-I5 | `E2E-I5.webm` | `gif/E2E-I5.gif` | Declaraciones y liquidación de tributos |
| E2E-I6 | `E2E-I6.webm` | `gif/E2E-I6.gif` | Costo de importación (*landed cost*) |

## Cómo se generan

```powershell
cd C:\Taller\frontend
npx playwright test
```

La configuración (`playwright.config.ts`) graba video de cada prueba y captura pantalla en cada paso.
El resultado queda en esta carpeta y el reporte en `docs/pruebas/logs/e2e.json`.
