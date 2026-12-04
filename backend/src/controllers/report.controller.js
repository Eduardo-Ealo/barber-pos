const asyncHandler = require('../utils/asyncHandler');
const { success } = require('../utils/response');
const reportService = require('../services/report.service');

// Pasamos req.user completo: de ahí salen la barbería (barbershopId), el rol y el barberId.
// Nunca se confía en la URL para decidir de quién son los datos.

const salesByDay = asyncHandler(async (req, res) => {
  const { items, meta } = await reportService.salesByDay(req.user, req.query);
  success(res, items, 200, meta);
});

const topServices = asyncHandler(async (req, res) => {
  const { items, meta } = await reportService.topServices(req.user, req.query);
  success(res, items, 200, meta);
});

const topProducts = asyncHandler(async (req, res) => {
  const { items, meta } = await reportService.topProducts(req.user, req.query);
  success(res, items, 200, meta);
});

const barbers = asyncHandler(async (req, res) => {
  const { items, meta } = await reportService.barbersPerformance(req.user, req.query);
  success(res, items, 200, meta);
});

const lowStock = asyncHandler(async (req, res) => {
  const { items, meta } = await reportService.lowStock(req.user, req.query);
  success(res, items, 200, meta);
});

module.exports = { salesByDay, topServices, topProducts, barbers, lowStock };