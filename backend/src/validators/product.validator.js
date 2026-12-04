const { z } = require('zod');
const { MAX_STOCK } = require('../utils/limits');
const { positiveInt, booleanQuery, paginationQuerySchema } = require('./common.validator');

const nameField = z
  .string()
  .trim()
  .min(2, 'El nombre es obligatorio (mínimo 2 caracteres)')
  .max(120, 'Máximo 120 caracteres');

// '' -> null (sin SKU). La colación de la BD ignora mayúsculas: "gel-1" y "GEL-1" son el mismo.
const skuField = z
  .string()
  .trim()
  .max(50, 'Máximo 50 caracteres')
  .transform((value) => (value === '' ? null : value))
  .nullable();

const moneyField = (label) =>
  z
    .number()
    .min(0, `${label} no puede ser negativo`)
    .max(99999999.99, `${label} es demasiado alto`)
    .multipleOf(0.01, `${label} admite máximo 2 decimales`);

const priceField = moneyField('El precio');
const costField = moneyField('El costo');

const minStockField = z
  .number()
  .int('El stock mínimo debe ser un entero')
  .min(0, 'El stock mínimo no puede ser negativo')
  .max(100000, 'El stock mínimo es demasiado alto');

const initialStockField = z
  .number()
  .int('El stock debe ser un número entero')
  .min(0, 'El stock no puede ser negativo')
  .max(MAX_STOCK, `El stock máximo es ${MAX_STOCK}`);

// null = producto sin categoría
const categoryIdField = z.number().int().positive('Categoría inválida').nullable();

const createProductSchema = z.object({
  name: nameField,
  sku: skuField.optional(),
  price: priceField,
  cost: costField.optional(), // si no se envía, 0
  minStock: minStockField.optional(), // si no se envía, 5
  stock: initialStockField.optional(), // stock inicial; si no se envía, 0
  categoryId: categoryIdField.optional(),
});

// "stock" NO está aquí a propósito: el stock solo cambia con movimientos.
// zod descarta los campos desconocidos, así que enviarlo simplemente se ignora.
const updateProductSchema = z
  .object({
    name: nameField.optional(),
    sku: skuField.optional(),
    price: priceField.optional(),
    cost: costField.optional(),
    minStock: minStockField.optional(),
    categoryId: categoryIdField.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, 'Envía al menos un campo para actualizar');

const updateStatusSchema = z.object({
  isActive: z.boolean(),
});

const listProductsQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(100).optional(), // busca en nombre y SKU
  categoryId: positiveInt('categoryId inválido').optional(),
  isActive: booleanQuery.optional(),
  // Solo se admite lowStock=true (productos activos con stock <= stock mínimo).
  lowStock: z
    .string()
    .refine((value) => value === 'true', 'lowStock solo admite el valor true')
    .transform(() => true)
    .optional(),
});

// ---------------------------------------------------------------------
// Movimientos de stock
// ---------------------------------------------------------------------

const reasonField = z
  .string()
  .trim()
  .min(3, 'Indica el motivo (mínimo 3 caracteres)')
  .max(255, 'Máximo 255 caracteres');

const quantityField = z
  .number()
  .int('La cantidad debe ser un número entero')
  .min(1, 'La cantidad debe ser al menos 1')
  .max(MAX_STOCK, `La cantidad máxima es ${MAX_STOCK}`);

const stockMovementSchema = z.discriminatedUnion('type', [
  // Entrada de mercancía. El motivo es opcional (ej. "Compra a proveedor X").
  z.object({
    type: z.literal('in'),
    quantity: quantityField,
    reason: reasonField.optional(),
  }),
  // Salida manual (consumo interno, daño, pérdida). El motivo es obligatorio.
  z.object({
    type: z.literal('out'),
    quantity: quantityField,
    reason: reasonField,
  }),
  // Conteo físico: se envía el stock REAL y el sistema calcula la diferencia.
  z.object({
    type: z.literal('adjustment'),
    newStock: initialStockField,
    reason: reasonField,
  }),
]);

module.exports = {
  createProductSchema,
  updateProductSchema,
  updateStatusSchema,
  listProductsQuerySchema,
  stockMovementSchema,
};