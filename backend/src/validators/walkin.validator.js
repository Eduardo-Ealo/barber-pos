const { z } = require('zod');
const { isRealDate } = require('../utils/datetime');
const { positiveInt, paginationQuerySchema } = require('./common.validator');

const STATUSES = ['waiting', 'in_service', 'done', 'cancelled'];

const idField = (label) => z.number().int(`${label} inválido`).positive(`${label} inválido`);

const customerNameField = z
  .string()
  .trim()
  .min(2, 'El nombre debe tener mínimo 2 caracteres')
  .max(120, 'Máximo 120 caracteres');

// '' -> null (sin notas)
const notesField = z
  .string()
  .trim()
  .max(255, 'Máximo 255 caracteres')
  .transform((value) => (value === '' ? null : value))
  .nullable();

const createWalkinSchema = z
  .object({
    clientId: idField('Cliente').optional(),
    customerName: customerNameField.optional(),
    barberId: idField('Barbero').optional(), // barbero preferido
    serviceId: idField('Servicio').optional(),
    notes: notesField.optional(),
  })
  .superRefine((data, ctx) => {
    const hasClient = data.clientId !== undefined;
    const hasName = data.customerName !== undefined;

    if (!hasClient && !hasName) {
      ctx.addIssue({
        code: 'custom',
        message: 'Indica un cliente registrado (clientId) o un nombre (customerName)',
        path: ['customerName'],
      });
    }
    if (hasClient && hasName) {
      ctx.addIssue({
        code: 'custom',
        message: 'Envía clientId o customerName, no ambos',
        path: ['customerName'],
      });
    }
  });

// null = quitar la preferencia / el servicio / las notas
const updateWalkinSchema = z
  .object({
    barberId: idField('Barbero').nullable().optional(),
    serviceId: idField('Servicio').nullable().optional(),
    notes: notesField.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, 'Envía al menos un campo para actualizar');

const startWalkinSchema = z.object({
  barberId: idField('Barbero').optional(), // si no se envía, se usa el barbero preferido
  force: z.boolean().optional(), // ignora los avisos de turno, preferencia y cita próxima
});

const listWalkinsQuerySchema = paginationQuerySchema.extend({
  status: z
    .enum(STATUSES, { message: `status inválido. Usa: ${STATUSES.join(', ')}` })
    .optional(),
  barberId: positiveInt('barberId inválido').optional(),
  date: z.string().trim().refine(isRealDate, 'Fecha inválida. Usa AAAA-MM-DD').optional(),
});

module.exports = {
  createWalkinSchema,
  updateWalkinSchema,
  startWalkinSchema,
  listWalkinsQuerySchema,
};