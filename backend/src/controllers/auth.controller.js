const asyncHandler = require('../utils/asyncHandler');
const { success, created } = require('../utils/response');
const authService = require('../services/auth.service');

const registerShop = asyncHandler(async (req, res) => {
  const session = await authService.registerShop(req.body);
  created(res, session);
});

const login = asyncHandler(async (req, res) => {
  const session = await authService.login(req.body);
  success(res, session);
});

const requestPasswordReset = asyncHandler(async (req, res) => {
  await authService.requestPasswordReset(req.body);
  success(res, { message: authService.PASSWORD_RESET_MESSAGE });
});

const resetPassword = asyncHandler(async (req, res) => {
  await authService.resetPassword(req.body);
  success(res, { message: 'Contraseña restablecida. Ya puedes iniciar sesión.' });
});

const me = asyncHandler(async (req, res) => {
  success(res, { user: req.user });
});

const changePassword = asyncHandler(async (req, res) => {
  const session = await authService.changePassword(req.user.id, req.body);
  // El token anterior ya no sirve: se entrega el nuevo.
  success(res, { message: 'Contraseña actualizada correctamente', token: session.token });
});

module.exports = {
  registerShop,
  login,
  requestPasswordReset,
  resetPassword,
  me,
  changePassword,
};