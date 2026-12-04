const { z } = require('zod');
const { isRealDate, parseLocalDateTime, daysBetween } = require('../utils/datetime');
const { positiveInt, paginationQuerySchema } = require('./common.validator');

const STATUSES = ['pending', 'confirmed', 'completed', 'cancelled', 'no_show'];
const LIST_STATUSES = ['all', ...STATUSES];
const MAX_SERVICES = 5;
const MAX_RANGE_DAYS = 31;
const STEP_OPTIONS = [5, 10, 15, 20, 30, 60];

// 'AAAA-MM-DD HH:mm' (o con T). Devuelve el formato canónico 'AAAA-MM-DD HH:mm'.
const startAtField = z
  .string()
  .trim()
  .refine(
    (value) => parseLocalDateTime(value) !== null,
    'Fecha y hora inválidas. Usa AAAA-MM-DD HH:mm con minutos en pasos de 5 (ej. 2026-11-10 09:30)'
  )
  .transform((value) => parseLocalDateTime(value));

const dateField = z.string().trim().refine(isRealDate, 'Fecha inválida. Usa AAAA-MM-DD');

const idField = (label) => z.number().int(`${label} inválido`).positive(`${label} inválido`);

const serviceIdsField = z
  .array(idField('ID de servicio'))
  .min(1, 'Elige al menos un servicio')
  .max(MAX_SERVICES, `Máximo ${MAX_SERVICES} servicios por cita`)
  .refine((ids) => new Set(ids).size === ids.length, 'Hay servicios repetidos');

const createAppointmentSchema = z.object({
  clientId: idField('Cliente'),
  barberId: idField('Barbero'),
  startAt: startAtField,
  serviceIds: serviceIdsField,
  notes: z
    .string()
    .trim()
    .max(255, 'Máximo 255 caracteres')
    .transform((value) => (value === '' ? null : value))
    .nullable()
    .optional(),
});

const rescheduleSchema = z.object({
  startAt: startAtField,
  barberId: idField('Barbero').optional(), // si no se envía, sigue con el mismo barbero
});

const updateStatusSchema = z
  .object({
    status: z.enum(['confirmed', 'completed', 'cancelled', 'no_show'], {
      message: 'Estado inválido. Usa: confirmed, completed, cancelled o no_show',
    }),
    reason: z.string().trim().min(3, 'Mínimo 3 caracteres').max(255, 'Máximo 255 caracteres').optional(),
  })
  .refine((data) => data.reason === undefined || data.status === 'cancelled', {
    message: 'El motivo solo aplica al cancelar una cita',
    path: ['reason'],
  });

const listAppointmentsQuerySchema = paginationQuerySchema
  .extend({
    date: dateField.optional(),
    from: dateField.optional(),
    to: dateField.optional(),
    barberId: positiveInt('barberId inválido').optional(),
    clientId: positiveInt('clientId inválido').optional(),
    status: z.enum(LIST_STATUSES, { message: `status inválido. Usa: ${LIST_STATUSES.join(', ')}` }).optional(),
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
        ctx.addIssue({
          code: 'custom',
          message: `El rango máximo es de ${MAX_RANGE_DAYS} días`,
          path: ['to'],
        });
      }
    }
  });

// serviceIds llega como texto en la URL: "1,2,3"
const serviceIdsQueryField = z
  .string()
  .regex(/^\d+(,\d+)*$/, 'serviceIds debe ser una lista separada por comas (ej. 1,2)')
  .transform((value) => value.split(',').map(Number))
  .refine((ids) => ids.length <= MAX_SERVICES, `Máximo ${MAX_SERVICES} servicios`)
  .refine((ids) => ids.every((id) => Number.isSafeInteger(id) && id > 0), 'ID de servicio inválido')
  .refine((ids) => new Set(ids).size === ids.length, 'Hay servicios repetidos');

const availabilityQuerySchema = z.object({
  barberId: positiveInt('barberId inválido'),
  date: dateField,
  serviceIds: serviceIdsQueryField,
  step: positiveInt('step inválido')
    .refine((n) => STEP_OPTIONS.includes(n), `step debe ser uno de: ${STEP_OPTIONS.join(', ')}`)
    .optional(),
});

module.exports = {
  createAppointmentSchema,
  rescheduleSchema,
  updateStatusSchema,
  listAppointmentsQuerySchema,
  availabilityQuerySchema,
};