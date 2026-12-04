const asyncHandler = require('../utils/asyncHandler');
const { success, created } = require('../utils/response');
const walkinService = require('../services/walkin.service');

// El barbershopId SIEMPRE sale de req.user (el token), nunca del body ni de la URL.

const list = asyncHandler(async (req, res) => {
  const { items, meta } = await walkinService.list(req.user, req.query);
  success(res, items, 200, meta);
});

const getById = asyncHandler(async (req, res) => {
  const walkin = await walkinService.getById(req.user, req.params.id);
  success(res, walkin);
});

const create = asyncHandler(async (req, res) => {
  const walkin = await walkinService.create(req.user, req.body);
  created(res, walkin);
});

const update = asyncHandler(async (req, res) => {
  const walkin = await walkinService.update(req.user, req.params.id, req.body);
  success(res, walkin);
});

const start = asyncHandler(async (req, res) => {
  const walkin = await walkinService.start(req.user, req.params.id, req.body);
  success(res, walkin);
});

const finish = asyncHandler(async (req, res) => {
  const walkin = await walkinService.finish(req.user, req.params.id);
  success(res, walkin);
});

const cancel = asyncHandler(async (req, res) => {
  const walkin = await walkinService.cancel(req.user, req.params.id);
  success(res, walkin);
});

module.exports = { list, getById, create, update, start, finish, cancel };