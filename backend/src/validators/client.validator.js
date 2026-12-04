const { z } = require('zod');
const { normalizePhone } = require('../utils/phone');
const {
  emailField,
  positiveInt,
  booleanQuery,
  paginationQuerySchema,
} = require('./common.validator');

const nameField = z.string().trim().min(2, 'El nombre es obligatorio').max(120);
const phoneField = z
  .string()
  .trim()
  .transform(normalizePhone)
  .refine((phone) => phone.length >= 7 && phone.length <= 15, 'Teléfono inválido (de 7 a 15 dígitos)');

const optionalEmail = emailField.or(z.literal('').transform(() => null)).nullable();
const birthDateField = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Usa el formato AAAA-MM-DD')
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return (
      !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === value &&
      value >= '1900-01-01' &&
      value <= new Date().toISOString().slice(0, 10)
    );
  }, 'Fecha de nacimiento inválida');

const createClientSchema = z.object({
  name: nameField,
  phone: phoneField,
  email: optionalEmail.optional(),
  birthDate: birthDateField.nullable().optional(),
});

const updateClientSchema = z
  .object({
    name: nameField.optional(),
    phone: phoneField.optional(),
    email: optionalEmail.optional(),
    birthDate: birthDateField.nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, 'Envía al menos un campo para actualizar');

const updateStatusSchema = z.object({ isActive: z.boolean() });
const listClientsQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(100).optional(),
  isActive: booleanQuery.optional(),
});
const createNoteSchema = z.object({
  note: z.string().trim().min(1, 'La nota no puede estar vacía').max(1000, 'Máximo 1000 caracteres'),
});
const noteParamsSchema = z.object({
  id: positiveInt('ID de cliente inválido'),
  noteId: positiveInt('ID de nota inválido'),
});

module.exports = {
  createClientSchema,
  updateClientSchema,
  updateStatusSchema,
  listClientsQuerySchema,
  createNoteSchema,
  noteParamsSchema,
  paginationQuerySchema,
};