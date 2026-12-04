const { z } = require('zod');
const { ROLES } = require('../utils/roles');
const {
  accountEmailField,
  passwordField,
  positiveInt,
  booleanQuery,
} = require('./common.validator');

const ROLE_VALUES = [ROLES.ADMIN, ROLES.CASHIER, ROLES.BARBER];

const roleField = z
  .string()
  .refine((value) => ROLE_VALUES.includes(value), `Rol inválido. Usa: ${ROLE_VALUES.join(', ')}`);

const nameField = z.string().trim().min(2, 'El nombre es obligatorio').max(120);

const createUserSchema = z.object({
  name: nameField,
  email: accountEmailField,
  password: passwordField,
  role: roleField,
  // Solo se usa si role === 'barber'. Si no se envía, se asigna 50 %.
  commissionPercent: z
    .number()
    .min(0, 'La comisión debe estar entre 0 y 100')
    .max(100, 'La comisión debe estar entre 0 y 100')
    .optional(),
});

const updateUserSchema = z
  .object({
    name: nameField.optional(),
    email: accountEmailField.optional(),
    role: roleField.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, 'Envía al menos un campo para actualizar');

const updateStatusSchema = z.object({
  isActive: z.boolean(),
});

const resetPasswordSchema = z.object({
  newPassword: passwordField,
});

// Ficha de barbero para un usuario que NO es barbero (ej. el dueño, que también atiende clientes).
const barberProfileSchema = z.object({
  commissionPercent: z
    .number()
    .min(0, 'La comisión debe estar entre 0 y 100')
    .max(100, 'La comisión debe estar entre 0 y 100')
    .multipleOf(0.01, 'La comisión admite máximo 2 decimales')
    .optional(),
});

const listUsersQuerySchema = z.object({
  page: positiveInt('page debe ser un entero positivo').optional(),
  limit: positiveInt('limit debe ser un entero positivo')
    .refine((n) => n <= 100, 'El límite máximo es 100')
    .optional(),
  search: z.string().trim().max(100).optional(),
  role: roleField.optional(),
  isActive: booleanQuery.optional(),
});

module.exports = {
  createUserSchema,
  updateUserSchema,
  updateStatusSchema,
  resetPasswordSchema,
  barberProfileSchema,
  listUsersQuerySchema,
};