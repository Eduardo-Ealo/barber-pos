const asyncHandler = require('../utils/asyncHandler');
const { success, created } = require('../utils/response');
const productService = require('../services/product.service');
const stockService = require('../services/stock.service');

// Pasamos req.user completo: de ahí salen la barbería (barbershopId) y el rol,
// que decide si se muestra el costo.

const list = asyncHandler(async (req, res) => {
  const { items, meta } = await productService.list(req.user, req.query);
  success(res, items, 200, meta);
});

const getById = asyncHandler(async (req, res) => {
  const product = await productService.getById(req.user, req.params.id);
  success(res, product);
});

const create = asyncHandler(async (req, res) => {
  const product = await productService.create(req.user, req.body);
  created(res, product);
});

const update = asyncHandler(async (req, res) => {
  const product = await productService.update(req.user, req.params.id, req.body);
  success(res, product);
});

const setStatus = asyncHandler(async (req, res) => {
  const product = await productService.setStatus(req.user, req.params.id, req.body.isActive);
  success(res, product);
});

const addMovement = asyncHandler(async (req, res) => {
  const product = await stockService.registerMovement(req.user, req.params.id, req.body);
  created(res, product); // devuelve el producto con su stock ya actualizado
});

const listMovements = asyncHandler(async (req, res) => {
  const { items, meta } = await stockService.listMovements(req.user, req.params.id, req.query);
  success(res, items, 200, meta);
});

module.exports = { list, getById, create, update, setStatus, addMovement, listMovements };