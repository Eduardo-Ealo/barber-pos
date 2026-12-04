const { z } = require('zod');
const { isRealDate, parseLocalDateTime } = require('../utils/datetime');
const { normalizePhone } = require('../utils/phone');
const { positiveInt } = require('./common.validator');

const MAX_SERVICES = 5; // igual que la agenda interna

const slugParamSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{3,60}$/, 'Enlace inválido'),
});

const dateField = z.string().trim().refine(isRealDate, 'Fecha inválida. Usa AAAA-MM-DD');

// serviceIds llega como texto en la URL: "1,2,3"
const serviceIdsQueryField = z
  .string()
  .regex(/^\d+(,\d+)*$/, 'serviceIds debe ser una lista separada por comas (ej. 1,2)')
  .transform((value) => value.split(',').map(Number))
  .refine((ids) => ids.length <= MAX_SERVICES, `Máximo ${MAX_SERVICES} servicios`)
  .refine((ids) => ids.every((id) => Number.isSafeInteger(id) && id > 0), 'ID de servicio inválido')
  .refine((ids) => new Set(ids).size === ids.length, 'Hay servicios repetidos');

const publicBarbersQuerySchema = z.object({ serviceIds: serviceIdsQueryField });

const publicAvailabilityQuerySchema = z.object({
  serviceIds: serviceIdsQueryField,
  date: dateField,
  barberId: positiveInt('barberId inválido').optional(), // sin barbero = "cualquiera disponible"
});

const startAtField = z
  .string()
  .trim()
  .refine(
    (value) => parseLocalDateTime(value) !== null,
    'Fecha y hora inválidas. Usa AAAA-MM-DD HH:mm con minutos en pasos de 5'
  )
  .transform((value) => parseLocalDateTime(value));

// El teléfono se guarda solo con dígitos, igual que en el módulo de clientes.
const phoneField = z
  .string()
  .trim()
  .transform(normalizePhone)
  .refine((phone) => phone.length >= 7 && phone.length <= 15, 'Teléfono inválido (de 7 a 15 dígitos)');

const publicBookingSchema = z.object({
  name: z.string().trim().min(2, 'Escribe tu nombre').max(120, 'Máximo 120 caracteres'),
  phone: phoneField,
  serviceIds: z
    .array(z.number().int('ID de servicio inválido').positive('ID de servicio inválido'))
    .min(1, 'Elige al menos un servicio')
    .max(MAX_SERVICES, `Máximo ${MAX_SERVICES} servicios por reserva`)
    .refine((ids) => new Set(ids).size === ids.length, 'Hay servicios repetidos'),
  barberId: z.number().int().positive('Barbero inválido').nullable().optional(),
  startAt: startAtField,
  notes: z
    .string()
    .trim()
    .max(200, 'Máximo 200 caracteres')
    .transform((value) => (value === '' ? undefined : value))
    .optional(),
  // Sin autorización no se guardan datos personales (Ley 1581 de 2012).
  acceptedPolicy: z.literal(true, { message: 'Debes autorizar el tratamiento de tus datos para reservar' }),
  // Campo trampa: está oculto en la página, así que una persona nunca lo llena.
  fax: z.string().max(200).optional(),
});

module.exports = {
  slugParamSchema,
  publicBarbersQuerySchema,
  publicAvailabilityQuerySchema,
  publicBookingSchema,
};