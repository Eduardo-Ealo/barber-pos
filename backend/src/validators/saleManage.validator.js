const { z } = require('zod');
const { isRealDate, daysBetween } = require('../utils/datetime');
const { PAYMENT_METHODS } = require('../utils/money');
const { positiveInt, paginationQuerySchema } = require('./common.validator');

const MAX_RANGE_DAYS = 93;

const dateField = z.string().trim().refine(isRealDate, 'Fecha inválida. Usa AAAA-MM-DD');

const voidSaleSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, 'Indica el motivo de la anulación (mínimo 3 caracteres)')
    .max(255, 'Máximo 255 caracteres'),
});

const listSalesQuerySchema = paginationQuerySchema
  .extend({
    date: dateField.optional(),
    from: dateField.optional(),
    to: dateField.optional(),
    status: z.enum(['completed', 'voided'], { message: 'status debe ser completed o voided' }).optional(),
    barberId: positiveInt('barberId inválido').optional(),
    clientId: positiveInt('clientId inválido').optional(),
    cashierId: positiveInt('cashierId inválido').optional(),
    cashRegisterId: positiveInt('cashRegisterId inválido').optional(),
    method: z
      .enum(PAYMENT_METHODS, { message: `method inválido. Usa: ${PAYMENT_METHODS.join(', ')}` })
      .optional(),
  })
  .superRefine((query, ctx) => {
    const { date, from, to } = query;

    if (date && (from || to)) {
      ctx.addIssue({ code: 'custom', message: 'Usa "date" o bien "from" y "to", no ambos', path: ['date'] });
      return;
    }
    if ((from && !to) || (!from && to)) {
      ctx.addIssue({ code: 'custom', message: '"from" y "to" van juntos', path: [from ? 'to' : 'from'] });
      return;
    }
    if (from && to) {
      if (from > to) {
        ctx.addIssue({ code: 'custom', message: '"from" no puede ser posterior a "to"', path: ['from'] });
      } else if (daysBetween(from, to) + 1 > MAX_RANGE_DAYS) {
        ctx.addIssue({ code: 'custom', message: `El rango máximo es de ${MAX_RANGE_DAYS} días`, path: ['to'] });
      }
    }
  });

const superadminSalesAuditQuerySchema = listSalesQuerySchema.safeExtend({
  shopId: positiveInt('shopId inválido').optional(),
});

module.exports = { voidSaleSchema, listSalesQuerySchema, superadminSalesAuditQuerySchema };