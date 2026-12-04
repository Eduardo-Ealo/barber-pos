const asyncHandler = require('../utils/asyncHandler');
const { success, created } = require('../utils/response');
const saleService = require('../services/sale.service');
const saleListService = require('../services/saleList.service');
const saleVoidService = require('../services/saleVoid.service');
const paymentEvidenceService = require('../services/paymentEvidence.service');

// Pasamos req.user completo: de ahí salen la barbería (barbershopId), el id del usuario
// y el rol (que decide qué se ve). Nunca se confía en el body para eso.

const create = asyncHandler(async (req, res) => {
  const { sale, replayed } = await saleService.create(req.user, req.body);

  // 201 = venta nueva. 200 = reintento: devolvemos la venta que ya existía.
  if (replayed) return success(res, sale);
  return created(res, sale);
});

const getById = asyncHandler(async (req, res) => {
  success(res, await saleService.getById(req.user, req.params.id));
});

const list = asyncHandler(async (req, res) => {
  const { items, meta } = await saleListService.list(req.user, req.query);
  success(res, items, 200, meta);
});

const voidSale = asyncHandler(async (req, res) => {
  success(res, await saleVoidService.voidSale(req.user, req.params.id, req.body));
});

const getPaymentEvidenceConfig = asyncHandler(async (req, res) => {
  success(res, await paymentEvidenceService.getConfig(req.user.barbershopId));
});

const uploadPaymentEvidence = asyncHandler(async (req, res) => {
  success(res, await paymentEvidenceService.upload(req.user, req.file), 201);
});

const deletePaymentEvidence = asyncHandler(async (req, res) => {
  success(res, await paymentEvidenceService.deleteUpload(req.user, req.params.id));
});

module.exports = {
  create,
  getById,
  list,
  voidSale,
  getPaymentEvidenceConfig,
  uploadPaymentEvidence,
  deletePaymentEvidence,
};