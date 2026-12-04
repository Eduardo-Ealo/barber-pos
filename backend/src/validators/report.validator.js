const { z } = require('zod');
const { isRealDate, daysBetween } = require('../utils/datetime');
const { positiveInt } = require('./common.validator');

const MAX_RANGE_DAYS = 93;
const MAX_TOP = 50;

const dateField = z.string().trim().refine(isRealDate, 'Fecha inválida. Usa AAAA-MM-DD');

const rangeFields = {
  from: dateField.optional(),
  to: dateField.optional(),
};

// Misma regla en todos los reportes: "from" y "to" van juntos, en orden y con tope.
const checkRange = ({ from, to }, ctx) => {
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
};

const topLimit = positiveInt('limit debe ser un entero positivo')
  .refine((n) => n <= MAX_TOP, `El límite máximo es ${MAX_TOP}`)
  .optional();

const barberIdField = positiveInt('barberId inválido').optional();

const salesByDayQuerySchema = z.object(rangeFields).superRefine(checkRange);

const topServicesQuerySchema = z
  .object({ ...rangeFields, limit: topLimit, barberId: barberIdField })
  .superRefine(checkRange);

const topProductsQuerySchema = z
  .object({ ...rangeFields, limit: topLimit })
  .superRefine(checkRange);

const barbersReportQuerySchema = z
  .object({ ...rangeFields, barberId: barberIdField })
  .superRefine(checkRange);

module.exports = {
  salesByDayQuerySchema,
  topServicesQuerySchema,
  topProductsQuerySchema,
  barbersReportQuerySchema,
};