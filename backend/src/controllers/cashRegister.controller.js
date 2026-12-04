const asyncHandler = require('../utils/asyncHandler');
const { success, created } = require('../utils/response');
const cashRegisterService = require('../services/cashRegister.service');

// Pasamos req.user completo: de ahí salen la barbería (barbershopId), el id del usuario
// y el rol (que decide qué ve cada quien). Nunca se confía en el body para la barbería.

const getCurrent = asyncHandler(async (req, res) => {
  // data: null cuando no hay caja abierta
  success(res, await cashRegisterService.getCurrent(req.user));
});

const getById = asyncHandler(async (req, res) => {
  success(res, await cashRegisterService.getById(req.user, req.params.id));
});

const list = asyncHandler(async (req, res) => {
  const { items, meta } = await cashRegisterService.list(req.user, req.query);
  success(res, items, 200, meta);
});

const listCurrentMovements = asyncHandler(async (req, res) => {
  const { items, meta } = await cashRegisterService.listMovements(req.user, { query: req.query });
  success(res, items, 200, meta);
});

const listMovements = asyncHandler(async (req, res) => {
  const { items, meta } = await cashRegisterService.listMovements(req.user, {
    registerId: req.params.id,
    query: req.query,
  });
  success(res, items, 200, meta);
});

const open = asyncHandler(async (req, res) => {
  created(res, await cashRegisterService.open(req.user, req.body));
});

const addMovement = asyncHandler(async (req, res) => {
  created(res, await cashRegisterService.addMovement(req.user, req.body));
});

const close = asyncHandler(async (req, res) => {
  success(res, await cashRegisterService.close(req.user, req.body));
});

module.exports = {
  getCurrent,
  getById,
  list,
  listCurrentMovements,
  listMovements,
  open,
  addMovement,
  close,
};