import { type CircuitBreakerStatus } from '@/stores/uiStore';

export interface CircuitBreakerMetrics {
  state: CircuitBreakerStatus;
  failureRate: number; // Porcentaje de 0 a 100
  slowCallRate: number;
  bufferedInvoicesCount: number;
  totalCalls: number;
  successfulCalls: number;
  failedCalls: number;
  lastStateChange: string;
  /** Segundos desde el primer fallo del ciclo hasta la apertura. */
  mttdSeconds?: number | null;
  /** Segundos desde la apertura hasta el cierre. */
  mttrSeconds?: number | null;
  /** Estado real de la caída según el servidor (sobrevive a recargar). */
  chaosActive?: boolean;
  chaos?: ChaosScenario | null;
}

export interface DlqItem {
  id: string;
  comprobanteSerieNumero: string;
  clienteRuc: string;
  monto: number;
  codigoErrorSunat: string;
  mensajeError: string;
  intentosFallidos: number;
  fechaUltimoIntento: string;
}

export interface ChaosScenario {
  simulateSunatDown: boolean;
  simulateHighLatency: boolean;
  latencyMs: number;
}
