const asyncHandler = require('../utils/asyncHandler');
const { success, created } = require('../utils/response');
const serviceService = require('../services/service.service');

// Pasamos req.user completo: de ahí salen la barbería (barbershopId) y el rol,
// que decide si se muestran los precios.

const list = asyncHandler(async (req, res) => {
  const { items, meta } = await serviceService.list(req.user, req.query);
  success(res, items, 200, meta);
});

const getById = asyncHandler(async (req, res) => {
  const service = await serviceService.getById(req.user, req.params.id);
  success(res, service);
});

const create = asyncHandler(async (req, res) => {
  const service = await serviceService.create(req.user, req.body);
  created(res, service);
});

const update = asyncHandler(async (req, res) => {
  const service = await serviceService.update(req.user, req.params.id, req.body);
  success(res, service);
});

const setStatus = asyncHandler(async (req, res) => {
  const service = await serviceService.setStatus(req.user, req.params.id, req.body.isActive);
  success(res, service);
});

module.exports = { list, getById, create, update, setStatus };