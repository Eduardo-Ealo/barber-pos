const AppError = require('../utils/AppError');
const { assertAllowedAccountEmail } = require('../utils/emailDomainPolicy');
const { createHash, randomBytes } = require('crypto');
const { ROLES } = require('../utils/roles');
const { signToken } = require('../utils/token');
const { generateUniqueSlug } = require('../utils/slug');
const { hashPassword, comparePassword, FAKE_HASH } = require('../utils/password');
const { withTransaction } = require('../config/db');
const userModel = require('../models/user.model');
const passwordResetModel = require('../models/passwordReset.model');
const barbershopModel = require('../models/barbershop.model');
const emailService = require('./email.service');
const env = require('../config/env');

const PASSWORD_RESET_MESSAGE =
  'Si el correo está asociado a una cuenta activa, recibirás instrucciones para restablecer tu contraseña.';

/** Token + usuario. El token lleva la versión de sesión vigente del usuario. */
const buildSession = async (userId) => {
  const row = await userModel.findAuthContextById(userId);
  return { token: signToken(userId, row.token_version), user: userModel.toAuthUser(row) };
};

/** Registro SaaS: crea la barbería (con su enlace de reserva) y su administrador de forma atómica. */
const registerShop = async ({ shopName, shopPhone, shopAddress, name, email, password }) => {
  assertAllowedAccountEmail(email);
  if (await userModel.emailExists(email)) {
    throw AppError.conflict('Ese correo ya está registrado');
  }

  const passwordHash = await hashPassword(password);
  // El enlace nace del nombre. Si dos registros simultáneos eligen el mismo, el índice único de
  // la base de datos deja pasar solo uno (el otro recibe un 409 y puede reintentar).
  const slug = await generateUniqueSlug(shopName, (candidate) => barbershopModel.slugExists(candidate));

  const userId = await withTransaction(async (conn) => {
    const barbershopId = await barbershopModel.create(
      { name: shopName, slug, phone: shopPhone, address: shopAddress },
      conn
    );
    return userModel.create(
      { barbershopId, name, email, passwordHash, role: ROLES.ADMIN },
      conn
    );
  });

  return buildSession(userId);
};

const login = async ({ email, password }) => {
  assertAllowedAccountEmail(email);
  const user = await userModel.findByEmailForLogin(email);

  // Siempre comparamos, aunque el usuario no exista (ver FAKE_HASH).
  const passwordOk = await comparePassword(password, user ? user.password_hash : FAKE_HASH);

  // Mismo mensaje para "no existe" y "clave incorrecta".
  if (!user || !passwordOk) {
    throw AppError.unauthorized('Correo o contraseña incorrectos');
  }

  // Solo revelamos que la cuenta está desactivada si la clave era correcta.
  if (!user.is_active || (user.role !== ROLES.SUPERADMIN && !user.shop_active)) {
    throw AppError.forbidden('Tu cuenta está desactivada. Contacta al administrador');
  }

  await userModel.touchLastLogin(user.id);
  return buildSession(user.id);
};

/**
 * Cambia la contraseña de quien está conectado. Esto cierra TODAS sus sesiones (la versión de
 * sesión sube): por eso se devuelve una sesión NUEVA, para que este dispositivo siga conectado.
 */
const changePassword = async (userId, { currentPassword, newPassword }) => {
  const currentHash = await userModel.getPasswordHash(userId);
  const ok = currentHash && (await comparePassword(currentPassword, currentHash));

  // 400 y no 401: un 401 haría que el frontend cierre la sesión por un simple error de tipeo.
  if (!ok) throw AppError.badRequest('La contraseña actual es incorrecta');
  if (currentPassword === newPassword) {
    throw AppError.badRequest('La nueva contraseña debe ser diferente a la actual');
  }

  await userModel.updatePassword(userId, await hashPassword(newPassword));
  return buildSession(userId);
};

const requestPasswordReset = async ({ email }) => {
  const user = await userModel.findActiveForPasswordResetByEmail(email);
  if (!user) return;

  const token = randomBytes(32).toString('base64url');
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const created = await passwordResetModel.createForUser(user.id, tokenHash);
  if (!created) return;

  const resetUrl = `${env.publicAppUrl}/reset-password?token=${encodeURIComponent(token)}`;
  try {
    await emailService.sendPasswordResetEmail(user.email, resetUrl);
  } catch (error) {
    console.error('No se pudo enviar el correo de recuperación:', error.message);
    try {
      await passwordResetModel.deleteByHash(tokenHash);
    } catch (cleanupError) {
      console.error('No se pudo invalidar el token de recuperación:', cleanupError.message);
    }
  }
};

const resetPassword = async ({ token, newPassword }) => {
  const tokenHash = createHash('sha256').update(token).digest('hex');
  if (!(await passwordResetModel.findUsableByHash(tokenHash))) {
    throw AppError.badRequest('El enlace de recuperación no es válido o ya expiró');
  }

  const passwordHash = await hashPassword(newPassword);
  const consumed = await withTransaction(async (conn) => {
    const resetToken = await passwordResetModel.lockUsableByHash(tokenHash, conn);
    if (!resetToken) return false;

    await passwordResetModel.markUsed(resetToken.id, conn);
    await userModel.updatePassword(resetToken.user_id, passwordHash, conn);
    return true;
  });
  if (!consumed) {
    throw AppError.badRequest('El enlace de recuperación no es válido o ya expiró');
  }
};

module.exports = {
  registerShop,
  login,
  changePassword,
  requestPasswordReset,
  resetPassword,
  PASSWORD_RESET_MESSAGE,
};