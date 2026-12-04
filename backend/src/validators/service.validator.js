const { z } = require('zod');
const { positiveInt, booleanQuery, paginationQuerySchema } = require('./common.validator');

const nameField = z
  .string()
  .trim()
  .min(2, 'El nombre es obligatorio (mínimo 2 caracteres)')
  .max(120, 'Máximo 120 caracteres');

// Texto vacío se guarda como NULL.
const descriptionField = z
  .string()
  .trim()
  .max(255, 'Máximo 255 caracteres')
  .transform((value) => (value === '' ? null : value))
  .nullable();

const durationField = z
  .number()
  .int('La duración debe ser un número entero de minutos')
  .min(5, 'La duración mínima es 5 minutos')
  .max(480, 'La duración máxima es 480 minutos (8 horas)')
  .refine((n) => n % 5 === 0, 'La duración debe ser múltiplo de 5 minutos');

const priceField = z
  .number()
  .min(0, 'El precio no puede ser negativo')
  .max(99999999.99, 'El precio es demasiado alto')
  .multipleOf(0.01, 'El precio admite máximo 2 decimales');

// null = servicio sin categoría
const categoryIdField = z.number().int().positive('Categoría inválida').nullable();

const createServiceSchema = z.object({
  name: nameField,
  description: descriptionField.optional(),
  durationMinutes: durationField,
  price: priceField,
  categoryId: categoryIdField.optional(),
});

const updateServiceSchema = z
  .object({
    name: nameField.optional(),
    description: descriptionField.optional(),
    durationMinutes: durationField.optional(),
    price: priceField.optional(),
    categoryId: categoryIdField.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, 'Envía al menos un campo para actualizar');

const updateStatusSchema = z.object({
  isActive: z.boolean(),
});

const listServicesQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(100).optional(),
  categoryId: positiveInt('categoryId inválido').optional(),
  isActive: booleanQuery.optional(),
});

module.exports = {
  createServiceSchema,
  updateServiceSchema,
  updateStatusSchema,
  listServicesQuerySchema,
};