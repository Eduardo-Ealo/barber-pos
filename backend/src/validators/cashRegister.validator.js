const { z } = require('zod');
const { isRealDate, daysBetween } = require('../utils/datetime');
const { positiveInt, paginationQuerySchema } = require('./common.validator');

const MAX_AMOUNT = 99999999.99;
const MAX_RANGE_DAYS = 93;

const moneyField = (label, min) =>
  z
    .number({ message: `${label} debe ser un número` })
    .min(min, min === 0 ? `${label} no puede ser negativo` : `${label} debe ser mayor a 0`)
    .max(MAX_AMOUNT, `${label} es demasiado alto`)
    .multipleOf(0.01, `${label} admite máximo 2 decimales`);

// '' -> null (sin notas)
const notesField = z
  .string()
  .trim()
  .max(255, 'Máximo 255 caracteres')
  .transform((value) => (value === '' ? null : value))
  .nullable();

const dateField = z.string().trim().refine(isRealDate, 'Fecha inválida. Usa AAAA-MM-DD');

const openRegisterSchema = z.object({
  openingAmount: moneyField('El monto inicial', 0), // 0 es válido: se abre sin base
  notes: notesField.optional(),
});

const closeRegisterSchema = z.object({
  countedAmount: moneyField('El efectivo contado', 0),
  notes: notesField.optional(),
});

const movementSchema = z.object({
  type: z.enum(['income', 'expense'], { message: 'type debe ser income o expense' }),
  amount: moneyField('El monto', 0.01),
  concept: z
    .string()
    .trim()
    .min(3, 'Indica el concepto (mínimo 3 caracteres)')
    .max(150, 'Máximo 150 caracteres'),
});

const listRegistersQuerySchema = paginationQuerySchema
  .extend({
    status: z.enum(['open', 'closed'], { message: 'status debe ser open o closed' }).optional(),
    openedBy: positiveInt('openedBy inválido').optional(),
    from: dateField.optional(),
    to: dateField.optional(),
  })
  .superRefine(({ from, to }, ctx) => {
    if ((from && !to) || (!from && to)) {
      ctx.addIssue({ code: 'custom', message: '"from" y "to" van juntos', path: [from ? 'to' : 'from'] });
    } else if (from && to) {
      if (from > to) {
        ctx.addIssue({ code: 'custom', message: '"from" no puede ser posterior a "to"', path: ['from'] });
      } else if (daysBetween(from, to) + 1 > MAX_RANGE_DAYS) {
        ctx.addIssue({ code: 'custom', message: `El rango máximo es de ${MAX_RANGE_DAYS} días`, path: ['to'] });
      }
    }
  });

module.exports = {
  openRegisterSchema,
  closeRegisterSchema,
  movementSchema,
  listRegistersQuerySchema,
};