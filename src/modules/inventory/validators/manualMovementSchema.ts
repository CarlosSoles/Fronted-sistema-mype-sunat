import { z } from 'zod';

export const manualMovementSchema = z
  .object({
    sku: z.string().trim().min(1, 'Debe seleccionar o ingresar un SKU'),
    warehouse_code: z.string().optional(),
    direction: z.enum(['ENTRADA', 'SALIDA']),
    operation_type_code: z.string().min(1, 'Seleccione un tipo de operación Tabla 12'),
    quantity: z.number().min(0.0001, 'La cantidad debe ser mayor a 0'),
    unit_cost: z.number().min(0, 'El costo unitario no puede ser negativo').optional(),
    document_type_code: z.string().optional(),
    document_serial: z.string().optional(),
    document_number: z.string().optional(),
    movement_date: z.string().optional(),
    notes: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.direction === 'ENTRADA' &&
      ['01', '12', '13', '14', '15', '22'].includes(data.operation_type_code)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['operation_type_code'],
        message: 'El código SUNAT seleccionado corresponde a una SALIDA.',
      });
    }
    if (
      data.direction === 'SALIDA' &&
      ['02', '16', '21'].includes(data.operation_type_code)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['operation_type_code'],
        message: 'El código SUNAT seleccionado corresponde a una ENTRADA.',
      });
    }
  });

export type ManualMovementFormData = z.infer<typeof manualMovementSchema>;

