const { z } = require('zod');
const { RESERVED_SLUGS, SLUG_PATTERN } = require('../utils/slug');

const slugField = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'El enlace debe tener al menos 3 caracteres')
  .max(50, 'El enlace admite máximo 50 caracteres')
  .regex(SLUG_PATTERN, 'Usa solo letras minúsculas, números y guiones, sin tildes ni espacios (ej. barberia-el-corte)')
  .refine((value) => !RESERVED_SLUGS.has(value), 'Ese enlace está reservado, elige otro');

const updateBookingSettingsSchema = z
  .object({
    slug: slugField.optional(),
    enabled: z.boolean().optional(),
    maxDaysAhead: z
      .number()
      .int('Debe ser un número entero de días')
      .min(1, 'Mínimo 1 día')
      .max(90, 'Máximo 90 días')
      .optional(),
    minLeadMinutes: z
      .number()
      .int('Debe ser un número entero de minutos')
      .min(0, 'No puede ser negativo')
      .max(1440, 'Máximo 1440 minutos (24 horas)')
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, 'Envía al menos un campo para actualizar');

module.exports = { updateBookingSettingsSchema };