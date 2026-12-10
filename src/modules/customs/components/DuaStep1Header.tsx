import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { catalogsApi } from '../services/catalogsApi';
import { type RegisterDuaWizardPayload } from '../types';

interface DuaStep1HeaderProps {
  data: Partial<RegisterDuaWizardPayload>;
  onChange: (partial: Partial<RegisterDuaWizardPayload>) => void;
}

const getLocalTodayInput = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const blockNonNumericKeys = (e: React.KeyboardEvent<HTMLInputElement>, allowDecimal = true) => {
  if (['-', '+', 'e', 'E'].includes(e.key) || (!allowDecimal && (e.key === '.' || e.key === ','))) {
    e.preventDefault();
  }
};

export const DuaStep1Header: React.FC<DuaStep1HeaderProps> = ({ data, onChange }) => {
  const { data: offices = [] } = useQuery({
    queryKey: ['customs', 'catalogs', 'offices'],
    queryFn: catalogsApi.getCustomsOffices,
  });

  const [tcInput, setTcInput] = useState<string>(() =>
    data.exchange_rate && data.exchange_rate > 0 ? String(data.exchange_rate) : ''
  );

  useEffect(() => {
    const num = Number(data.exchange_rate || 0);
    if (num > 0 && Number(tcInput) !== num) {
      setTcInput(String(num));
    } else if (num <= 0 && tcInput !== '') {
      // No sobreescribir si el usuario está escribiendo vacío o editando
      if (data.exchange_rate === 0) {
        setTcInput('');
      }
    }
  }, [data.exchange_rate]);

  const rawOffices =
    offices.length > 0
      ? offices
      : [
          { code: '118', name: 'Marítima del Callao' },
          { code: '235', name: 'Aérea del Callao' },
        ];

  const transportMode = String(data.transport_mode || '').toUpperCase();
  const filteredOffices = rawOffices.filter((c) => {
    if (transportMode === 'MARITIMO') return c.code !== '235';
    if (transportMode === 'AEREO') return c.code === '235';
    return true;
  });
  const displayOffices = filteredOffices.length > 0 ? filteredOffices : rawOffices;

  const isArrived = data.shipment_status === 'ARRIBADO';
  const hasInheritedBl = Boolean(data.has_inherited_bl && data.transport_doc_number);

  return (
    <Card className="border-border/60 shadow-xs bg-card">
      <CardContent className="p-4 space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="font-semibold text-foreground block mb-1">Aduana Operativa *</label>
            <select
              value={data.customs_code || displayOffices[0]?.code || '118'}
              onChange={(e) => onChange({ customs_code: e.target.value })}
              aria-label="Aduana Operativa"
              className="w-full h-8 px-2 text-xs rounded-md border border-input bg-background"
            >
              {displayOffices.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} - {c.name}
                </option>
              ))}
            </select>
            {transportMode && (
              <p className="text-[10px] text-muted-foreground mt-0.5">
                Filtrado según vía {transportMode} del embarque.
              </p>
            )}
          </div>

          <div>
            <label className="font-semibold text-foreground block mb-1">Año de Declaración *</label>
            <Input
              type="number"
              min={2020}
              max={new Date().getFullYear() + 1}
              value={data.declaration_year ?? ''}
              onKeyDown={(e) => blockNonNumericKeys(e, false)}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                onChange({ declaration_year: digits ? Number(digits) : 0 });
              }}
              aria-label="Año de Declaración"
              className="h-8 text-xs font-mono"
            />
            <p className="text-[10px] text-muted-foreground mt-0.5">
              Sincronizado con la fecha de numeración.
            </p>
          </div>

          <div>
            <label className="font-semibold text-foreground block mb-1">
              N° Correlativo DAM (6 dígitos) *
            </label>
            <Input
              value={data.correlative_number || ''}
              onChange={(e) =>
                onChange({
                  correlative_number: e.target.value.replace(/\D/g, '').slice(0, 6),
                })
              }
              placeholder="004200"
              maxLength={6}
              aria-label="N° Correlativo DAM"
              className="h-8 text-xs font-mono font-bold"
            />
            <p className="text-[10px] text-muted-foreground mt-0.5">
              Correlativo único anual de 6 dígitos ante SUNAT.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="font-semibold text-foreground block mb-1">Modalidad de Despacho *</label>
            <select
              value={data.dispatch_mode || '00'}
              onChange={(e) =>
                onChange({ dispatch_mode: e.target.value as '10' | '00' | '01' | '02' })
              }
              aria-label="Modalidad de Despacho"
              className="w-full h-8 px-2 text-xs rounded-md border border-input bg-background font-medium"
            >
              <option value="00">00 - Despacho Diferido (Carga Arribada)</option>
              <option value="10" disabled={isArrived}>
                10 - Despacho Anticipado {isArrived ? '(No aplica: carga ya arribó)' : '(Previo al arribo)'}
              </option>
              <option value="01">01 - Despacho Urgente</option>
            </select>
            <p className="text-[10px] text-muted-foreground mt-0.5">
              {isArrived
                ? 'Carga arribada a terminal: corresponde Despacho Diferido (00) o Urgente.'
                : 'Anticipado antes del arribo o Diferido si ya ingresó a terminal.'}
            </p>
          </div>

          <div>
            <label className="font-semibold text-foreground block mb-1">Fecha de Numeración *</label>
            <Input
              type="date"
              value={data.numeration_date || ''}
              min={data.etd_date || undefined}
              max={getLocalTodayInput()}
              onChange={(e) => {
                const nextDate = e.target.value;
                const nextYear = nextDate ? Number(nextDate.slice(0, 4)) : data.declaration_year;
                onChange({
                  numeration_date: nextDate,
                  ...(nextYear && nextYear >= 2020 ? { declaration_year: nextYear } : {}),
                });
              }}
              aria-label="Fecha de Numeración"
              className="h-8 text-xs"
            />
            <p className="text-[10px] text-muted-foreground mt-0.5">
              Fecha oficial del teledespacho (no futura{data.etd_date ? `, desde ${data.etd_date}` : ''}).
            </p>
          </div>

          <div>
            <label className="font-semibold text-foreground block mb-1">
              Tipo de Cambio SBS (Venta) *
            </label>
            <Input
              type="number"
              step="0.001"
              min="1"
              max="20"
              value={tcInput}
              placeholder="Ej. 3.820"
              onKeyDown={(e) => blockNonNumericKeys(e, true)}
              onChange={(e) => {
                const val = e.target.value.replace(/-/g, '');
                setTcInput(val);
                const parsed = parseFloat(val);
                onChange({ exchange_rate: Number.isFinite(parsed) && parsed > 0 ? parsed : 0 });
              }}
              aria-label="Tipo de Cambio SBS"
              className="h-8 text-xs font-mono font-bold"
            />
            <p className="text-[10px] text-muted-foreground mt-0.5">
              Tipo de cambio oficial vigente (1.000 – 20.000 PEN/USD).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div>
            <label className="font-semibold text-foreground block mb-1">
              N° Documento de Transporte (B/L / AWB) *
            </label>
            <Input
              value={data.transport_doc_number || ''}
              readOnly={hasInheritedBl}
              disabled={hasInheritedBl}
              onChange={(e) =>
                onChange({
                  transport_doc_number: e.target.value
                    .replace(/\s+/g, '')
                    .replace(/[^A-Za-z0-9-/]/g, '')
                    .toUpperCase()
                    .slice(0, 40),
                })
              }
              placeholder="Ej. COSU6349123450"
              maxLength={40}
              aria-label="N° Documento de Transporte"
              className={`h-8 text-xs font-mono font-bold uppercase ${
                hasInheritedBl ? 'bg-muted/60 text-muted-foreground cursor-not-allowed' : 'text-primary'
              }`}
            />
            <p className="text-[10px] text-muted-foreground mt-0.5">
              {hasInheritedBl
                ? 'Heredado de Tránsito y Arribo (solo lectura).'
                : '6–40 caracteres alfanuméricos sin espacios.'}
            </p>
          </div>

          <div>
            <label className="font-semibold text-foreground block mb-1">
              N° de Manifiesto de Carga {isArrived ? '*' : ''}
            </label>
            <Input
              value={data.manifest_number || ''}
              onChange={(e) =>
                onChange({
                  manifest_number: e.target.value
                    .replace(/\s+/g, '')
                    .replace(/[^A-Za-z0-9-/]/g, '')
                    .toUpperCase()
                    .slice(0, 30),
                })
              }
              placeholder="Ej. MAN-2026-4581"
              maxLength={30}
              aria-label="N° de Manifiesto de Carga"
              className="h-8 text-xs font-mono uppercase"
            />
            <p className="text-[10px] text-muted-foreground mt-0.5">
              Sin espacios (6–30 caracteres). {isArrived ? 'Obligatorio tras el arribo.' : ''}
            </p>
          </div>

          <div className="flex items-center gap-2 pt-5">
            <input
              type="checkbox"
              id="art160"
              checked={data.has_article_160_guarantee || false}
              onChange={(e) => onChange({ has_article_160_guarantee: e.target.checked })}
              className="h-4 w-4 rounded-sm border-input text-primary"
            />
            <label htmlFor="art160" className="text-xs text-foreground cursor-pointer">
              Acogida a Garantía Global Previa (Art. 160)
            </label>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
