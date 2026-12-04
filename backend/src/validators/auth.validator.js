const { z } = require('zod');
const { emailField, accountEmailField, passwordField } = require('./common.validator');

const registerShopSchema = z.object({
  shopName: z.string().trim().min(2, 'El nombre de la barbería es obligatorio').max(120),
  shopPhone: z.string().trim().max(30).optional(),
  shopAddress: z.string().trim().max(255).optional(),
  name: z.string().trim().min(2, 'Tu nombre es obligatorio').max(120),
  email: accountEmailField,
  password: passwordField,
});

// En el login NO exigimos complejidad: solo que venga algo.
const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, 'La contraseña es obligatoria').max(128),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'La contraseña actual es obligatoria').max(128),
  newPassword: passwordField,
});

const requestPasswordResetSchema = z.object({ email: emailField });

const resetPasswordSchema = z.object({
  token: z.string().min(40).max(64).regex(/^[A-Za-z0-9_-]+$/, 'Enlace de recuperación inválido'),
  newPassword: passwordField,
});

module.exports = {
  registerShopSchema,
  loginSchema,
  changePasswordSchema,
  requestPasswordResetSchema,
  resetPasswordSchema,
};