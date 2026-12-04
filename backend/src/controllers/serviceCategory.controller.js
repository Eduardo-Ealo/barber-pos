const asyncHandler = require('../utils/asyncHandler');
const { success, created } = require('../utils/response');
const categoryService = require('../services/serviceCategory.service');

// El barbershopId SIEMPRE sale de req.user (el token), nunca del body ni de la URL.

const list = asyncHandler(async (req, res) => {
  const { items, meta } = await categoryService.list(req.user.barbershopId, req.query);
  success(res, items, 200, meta);
});

const getById = asyncHandler(async (req, res) => {
  const category = await categoryService.getById(req.user.barbershopId, req.params.id);
  success(res, category);
});

const create = asyncHandler(async (req, res) => {
  const category = await categoryService.create(req.user.barbershopId, req.body);
  created(res, category);
});

const update = asyncHandler(async (req, res) => {
  const category = await categoryService.update(req.user.barbershopId, req.params.id, req.body);
  success(res, category);
});

const setStatus = asyncHandler(async (req, res) => {
  const category = await categoryService.setStatus(
    req.user.barbershopId,
    req.params.id,
    req.body.isActive
  );
  success(res, category);
});

module.exports = { list, getById, create, update, setStatus };