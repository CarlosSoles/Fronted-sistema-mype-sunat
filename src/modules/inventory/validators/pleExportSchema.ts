import { z } from 'zod';

export const pleEvaluationSchema = z.object({
  fiscal_year: z.number().int().min(2020).max(2050),
  annual_revenue_uit: z
    .number()
    .finite('Ingrese un monto válido en UIT')
    .min(0, 'Los ingresos en UIT no pueden ser negativos'),
  tax_regime: z.enum(['RER', 'MYPE_TRIBUTARIO', 'GENERAL'], {
    message: 'Seleccione un régimen tributario válido',
  }),
});

export const pleExportSchema = z.object({
  book_type: z.enum(['12.1', '13.1']),
  fiscal_year: z.number().int().min(2020).max(2050),
  month: z
    .string()
    .regex(/^(00|0[1-9]|1[0-2])$/, 'El mes debe ser 00 (anual) o entre 01 y 12')
    .optional(),
});

export type PleEvaluationFormData = z.infer<typeof pleEvaluationSchema>;
export type PleExportFormData = z.infer<typeof pleExportSchema>;

