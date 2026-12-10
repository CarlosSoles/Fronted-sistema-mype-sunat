import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, CheckCircle, ChevronRight, Clock } from 'lucide-react';

export interface ComplianceAlertItem {
  id: string;
  title: string;
  reference: string;
  daysRemaining?: number | null;
  statusLabel?: string;
  severity: 'safe' | 'warning' | 'danger';
  actionPath?: string;
}

interface ComplianceTrafficLightProps {
  alerts?: ComplianceAlertItem[];
  onNavigate?: (path: string) => void;
}

export const ComplianceTrafficLight: React.FC<ComplianceTrafficLightProps> = ({
  alerts = [],
  onNavigate,
}) => {
  return (
    <Card className="border-border/60 shadow-xs">
      <CardHeader className="p-4 pb-2">
        <CardTitle className="text-sm font-semibold flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-primary" />
            Semáforo de Plazos Legales y Alertas Operativas SUNAT
          </span>
          <Badge variant="outline" className="text-[11px] font-normal">
            DESPA-PG.01
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 pt-2 space-y-2.5">
        {alerts.length === 0 ? (
          <div className="flex items-center justify-between p-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5 text-xs">
            <div className="flex items-center gap-2.5">
              <CheckCircle className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div>
                <p className="font-medium text-foreground">
                  Sin alertas críticas ni vencimientos próximos ante SUNAT
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Todos tus embarques arribados, DAM, cuotas CDA y recepciones están al día.
                </p>
              </div>
            </div>
            <Badge className="bg-emerald-500/15 text-emerald-500 border-emerald-500/30 text-[10px]">
              Al día
            </Badge>
          </div>
        ) : (
          alerts.map((alert) => {
            const clickable = Boolean(alert.actionPath && onNavigate);
            return (
              <div
                key={alert.id}
                onClick={() => clickable && onNavigate!(alert.actionPath!)}
                className={`flex items-center justify-between p-2.5 rounded-lg border border-border/40 bg-muted/20 text-xs ${
                  clickable ? 'cursor-pointer hover:bg-muted/40 transition-colors' : ''
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {alert.severity === 'danger' && (
                    <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0" />
                  )}
                  {alert.severity === 'warning' && (
                    <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  )}
                  {alert.severity === 'safe' && (
                    <CheckCircle className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  )}
                  <div>
                    <p className="font-medium text-foreground">{alert.title}</p>
                    <p className="text-[11px] text-muted-foreground">{alert.reference}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right">
                    {typeof alert.daysRemaining === 'number' ? (
                      <>
                        <span
                          className={`font-semibold text-xs ${
                            alert.severity === 'danger'
                              ? 'text-red-600 dark:text-red-400'
                              : alert.severity === 'warning'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {alert.daysRemaining <= 0
                            ? 'Vencido / Hoy'
                            : `${alert.daysRemaining} ${alert.daysRemaining === 1 ? 'día' : 'días'}`}
                        </span>
                        <p className="text-[10px] text-muted-foreground">
                          {alert.daysRemaining > 0 ? 'restantes' : 'requiere atención'}
                        </p>
                      </>
                    ) : (
                      <span
                        className={`font-semibold text-xs ${
                          alert.severity === 'danger'
                            ? 'text-red-600 dark:text-red-400'
                            : alert.severity === 'warning'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {alert.statusLabel || 'Pendiente'}
                      </span>
                    )}
                  </div>
                  {clickable && <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                </div>
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
};
