const { z } = require('zod');
const { normalizePhone } = require('../utils/phone');
const { positiveInt, booleanQuery, paginationQuerySchema } = require('./common.validator');

const nameField = z.string().trim().min(2, 'El nombre es obligatorio').max(120);

// '' -> null (sin teléfono). Si viene, se normaliza a solo dígitos (7 a 15).
const phoneField = z
  .string()
  .trim()
  .transform((value) => (value === '' ? null : normalizePhone(value)))
  .refine(
    (phone) => phone === null || (phone.length >= 7 && phone.length <= 15),
    'Teléfono inválido (de 7 a 15 dígitos)'
  )
  .nullable();

const commissionField = z
  .number()
  .min(0, 'La comisión debe estar entre 0 y 100')
  .max(100, 'La comisión debe estar entre 0 y 100')
  .multipleOf(0.01, 'La comisión admite máximo 2 decimales');

const serviceIdsField = z
  .array(z.number().int('ID de servicio inválido').positive('ID de servicio inválido'))
  .max(100, 'Máximo 100 servicios')
  .refine((ids) => new Set(ids).size === ids.length, 'Hay servicios repetidos');

const createBarberSchema = z.object({
  name: nameField,
  phone: phoneField.optional(),
  commissionPercent: commissionField.optional(), // si no se envía, 50 %
  serviceIds: serviceIdsField.optional(),
});

const updateBarberSchema = z
  .object({
    name: nameField.optional(),
    phone: phoneField.optional(),
    commissionPercent: commissionField.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, 'Envía al menos un campo para actualizar');

const updateStatusSchema = z.object({
  isActive: z.boolean(),
});

// Lista vacía permitida: significa "este barbero no realiza ningún servicio".
const setServicesSchema = z.object({
  serviceIds: serviceIdsField,
});

// ---------------------------------------------------------------------
// Horario semanal
// ---------------------------------------------------------------------

// HH:MM con minutos en pasos de 5 (00, 05, ... 55). El día termina a más tardar a las 23:55.
const timeField = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5][05]$/, 'Usa el formato HH:MM en pasos de 5 minutos (ej. 09:05)');

const scheduleBlockSchema = z
  .object({
    weekday: z
      .number()
      .int('El día debe ser un entero')
      .min(0, 'weekday va de 0 (domingo) a 6 (sábado)')
      .max(6, 'weekday va de 0 (domingo) a 6 (sábado)'),
    startTime: timeField,
    endTime: timeField,
  })
  .refine((block) => block.endTime > block.startTime, {
    message: 'La hora de fin debe ser posterior a la de inicio',
    path: ['endTime'],
  });

const MAX_BLOCKS_PER_DAY = 4;

const setScheduleSchema = z.object({
  schedule: z
    .array(scheduleBlockSchema)
    .max(MAX_BLOCKS_PER_DAY * 7, 'Demasiados bloques de horario')
    .superRefine((blocks, ctx) => {
      // Agrupamos por día y revisamos cada día por separado.
      const byDay = new Map();
      blocks.forEach((block, index) => {
        const list = byDay.get(block.weekday) ?? [];
        list.push({ ...block, index });
        byDay.set(block.weekday, list);
      });

      for (const list of byDay.values()) {
        if (list.length > MAX_BLOCKS_PER_DAY) {
          ctx.addIssue({
            code: 'custom',
            message: `Máximo ${MAX_BLOCKS_PER_DAY} bloques por día`,
            path: [list[MAX_BLOCKS_PER_DAY].index],
          });
        }

        // Comparar strings "HH:MM" funciona porque tienen largo fijo.
        list.sort((a, b) => a.startTime.localeCompare(b.startTime));
        for (let i = 1; i < list.length; i += 1) {
          if (list[i].startTime < list[i - 1].endTime) {
            ctx.addIssue({
              code: 'custom',
              message: 'Hay bloques que se cruzan el mismo día',
              path: [list[i].index],
            });
          }
        }
      }
    }),
});

const listBarbersQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(100).optional(),
  isActive: booleanQuery.optional(),
  serviceId: positiveInt('serviceId inválido').optional(),
});

module.exports = {
  createBarberSchema,
  updateBarberSchema,
  updateStatusSchema,
  setServicesSchema,
  setScheduleSchema,
  listBarbersQuerySchema,
};