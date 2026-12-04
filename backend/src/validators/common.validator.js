const { z } = require('zod');
const { BLOCKED_EMAIL_MESSAGE, isBlockedEmailDomain } = require('../utils/emailDomainPolicy');

const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .email('Correo electrónico inválido')
  .max(150, 'El correo es demasiado largo');

const accountEmailField = emailField.superRefine((email, ctx) => {
  if (isBlockedEmailDomain(email)) {
    ctx.addIssue({ code: 'custom', message: BLOCKED_EMAIL_MESSAGE });
  }
});

const passwordField = z
  .string()
  .min(8, 'La contraseña debe tener mínimo 8 caracteres')
  .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'La contraseña no puede superar 72 bytes')
  .regex(/[A-Za-z]/, 'La contraseña debe incluir al menos una letra')
  .regex(/\d/, 'La contraseña debe incluir al menos un número');

const positiveInt = (message = 'Debe ser un número entero positivo') =>
  z
    .string()
    .regex(/^\d+$/, message)
    .transform(Number)
    .refine((value) => Number.isSafeInteger(value) && value > 0, message);

const booleanQuery = z
  .string()
  .refine((value) => value === 'true' || value === 'false', 'Debe ser true o false')
  .transform((value) => value === 'true');

const idParamSchema = z.object({ id: positiveInt('ID inválido') });

const paginationQuerySchema = z.object({
  page: positiveInt('page debe ser un entero positivo').optional(),
  limit: positiveInt('limit debe ser un entero positivo')
    .refine((value) => value <= 100, 'El límite máximo es 100')
    .optional(),
});

module.exports = {
  emailField,
  accountEmailField,
  passwordField,
  positiveInt,
  booleanQuery,
  idParamSchema,
  paginationQuerySchema,
};