const asyncHandler = require('../utils/asyncHandler');
const { success, created } = require('../utils/response');
const userService = require('../services/user.service');

// Observa que el barbershopId SIEMPRE sale de req.user (el token), nunca del body ni de la URL.

const list = asyncHandler(async (req, res) => {
  const { items, meta } = await userService.list(req.user.barbershopId, req.query);
  success(res, items, 200, meta);
});

const getById = asyncHandler(async (req, res) => {
  const user = await userService.getById(req.user.barbershopId, req.params.id);
  success(res, user);
});

const create = asyncHandler(async (req, res) => {
  const user = await userService.create(req.user.barbershopId, req.body);
  created(res, user);
});

const update = asyncHandler(async (req, res) => {
  const user = await userService.update(req.user, req.params.id, req.body);
  success(res, user);
});

const setStatus = asyncHandler(async (req, res) => {
  const user = await userService.setStatus(req.user, req.params.id, req.body.isActive);
  success(res, user);
});

const resetPassword = asyncHandler(async (req, res) => {
  await userService.resetPassword(req.user.barbershopId, req.params.id, req.body.newPassword);
  success(res, { message: 'Contraseña restablecida correctamente' });
});

const addBarberProfile = asyncHandler(async (req, res) => {
  const user = await userService.addBarberProfile(req.user, req.params.id, req.body);
  created(res, user);
});

module.exports = { list, getById, create, update, setStatus, resetPassword, addBarberProfile };