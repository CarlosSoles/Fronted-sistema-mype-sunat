import { z } from 'zod';

export const productSupplierSchema = z.object({
  supplier_id: z.string().min(1, 'El proveedor es obligatorio'),
  supplier_product_code: z.string().optional(),
  purchase_cost: z.number().min(0, 'El costo de compra no puede ser negativo').optional(),
  currency_code: z.string().optional(),
  lead_time_days: z.number().int().min(0).optional(),
  is_preferred: z.boolean().optional(),
  notes: z.string().optional(),
});

export const productPresentationSchema = z.object({
  presentation_name: z.string().trim().min(1, 'Nombre de presentación obligatorio'),
  factor: z.number().min(0.0001, 'El factor debe ser mayor a 0'),
  sunat_unit_code: z.string().optional(),
  barcode: z.string().optional(),
  sale_price: z.number().min(0, 'El precio de la presentación no puede ser negativo').optional(),
  is_default: z.boolean().optional(),
});

export const productVariantSchema = z.object({
  id: z.string().optional(),
  sku: z.string().optional(),
  variant_name: z.string().trim().min(1, 'Nombre de la variante obligatorio'),
  attribute_values: z.record(z.string(), z.string()).optional(),
  barcode: z.string().optional(),
  additional_cost: z.number().min(0, 'El costo adicional no puede ser negativo').optional(),
  price_override: z.number().min(0, 'El precio de la variante no puede ser negativo').optional(),
  current_stock: z.number().min(0, 'El stock no puede ser negativo').optional(),
  is_active: z.boolean().optional(),
});

export const productSchema = z
  .object({
    sku: z
      .string()
      .trim()
      .regex(
        /^[A-Za-z0-9._-]{2,40}$/,
        'El SKU debe tener entre 2 y 40 caracteres alfanuméricos sin espacios.'
      ),
    description: z
      .string()
      .trim()
      .min(3, 'La descripción debe tener al menos 3 caracteres')
      .max(200, 'La descripción no puede superar los 200 caracteres'),
    origin_type: z.enum(['NACIONAL', 'IMPORTADO']).optional(),
    is_service: z.boolean().optional(),
    is_active: z.boolean().optional(),
    sunat_type_code: z.string().optional(),
    sunat_unit_code: z
      .string()
      .trim()
      .min(1, 'Selecciona la unidad de medida SUNAT')
      .optional(),
    min_stock_alert: z.number().min(0, 'El stock mínimo no puede ser negativo').optional(),
    brand: z.string().optional(),
    model: z.string().optional(),
    category: z.string().optional(),
    manufacturer: z.string().optional(),
    country_of_origin: z.string().optional(),
    tags: z.array(z.string()).optional(),
    barcode: z
      .string()
      .optional()
      .refine((v) => !v || /^(\d{8}|\d{12}|\d{13})$/.test(v), 'El código de barras debe tener 8, 12 o 13 dígitos.'),
    hs_code: z.string().optional(),
    weight_kg: z.number().min(0, 'El peso neto no puede ser negativo').optional(),
    volume_m3: z.number().min(0, 'El volumen no puede ser negativo').optional(),
    tax_affectation: z.string().optional(),
    cost_price: z.number().min(0, 'El costo referencial no puede ser negativo').optional(),
    sale_price: z.number().min(0, 'El precio de venta no puede ser negativo').optional(),
    wholesale_price: z.number().min(0, 'El precio mayorista no puede ser negativo').optional(),
    promo_price: z.number().min(0, 'El precio promocional no puede ser negativo').optional(),
    commission_rate: z
      .number()
      .min(0, 'La comisión no puede ser negativa')
      .max(100, 'La comisión no puede superar el 100%')
      .optional(),
    min_price: z.number().min(0, 'El precio mínimo no puede ser negativo').optional(),
    warehouse_location: z.string().optional(),
    has_detraction: z.boolean().optional(),
    detraction_code: z.string().optional(),
    detraction_rate: z
      .number()
      .min(0, 'La tasa de detracción no puede ser negativa')
      .max(100, 'La tasa de detracción no puede superar el 100%')
      .optional(),
    discount_rate: z
      .number()
      .min(0, 'El descuento no puede ser negativo')
      .max(100, 'El descuento no puede superar el 100%')
      .optional(),
    attributes: z.array(z.string()).optional(),
    variants: z.array(productVariantSchema).optional(),
    suppliers: z.array(productSupplierSchema).optional(),
    presentations: z.array(productPresentationSchema).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.origin_type === 'IMPORTADO' && data.hs_code && data.hs_code.trim().length > 0) {
      const digits = data.hs_code.replace(/\D/g, '');
      if (digits.length !== 10) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['hs_code'],
          message: 'La Partida Arancelaria (SPN) debe tener 10 dígitos numéricos.',
        });
      }
    }
    if (
      data.sale_price !== undefined &&
      data.min_price !== undefined &&
      data.min_price > data.sale_price
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['min_price'],
        message: 'El precio mínimo no puede ser mayor al precio de venta normal.',
      });
    }
    if (
      data.sale_price !== undefined &&
      data.promo_price !== undefined &&
      data.promo_price > data.sale_price
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['promo_price'],
        message: 'El precio promocional no puede superar el precio de venta normal.',
      });
    }
    if (data.has_detraction) {
      if (!data.detraction_code?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['detraction_code'],
          message: 'Selecciona el código de detracción Catálogo 54.',
        });
      }
      if (data.detraction_rate === undefined || data.detraction_rate <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['detraction_rate'],
          message: 'Indica una tasa de detracción mayor a 0%.',
        });
      }
    }
  });

export type ProductFormData = z.infer<typeof productSchema>;
