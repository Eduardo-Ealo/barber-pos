const { Router } = require('express');
const { ROLES } = require('../utils/roles');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const controller = require('../controllers/product.controller');
const { idParamSchema, paginationQuerySchema } = require('../validators/common.validator');
const {
  createProductSchema,
  updateProductSchema,
  updateStatusSchema,
  listProductsQuerySchema,
  stockMovementSchema,
} = require('../validators/product.validator');

const router = Router();

// Toda ruta nueva de este archivo DEBE llevar su authorize().
const { ADMIN, CASHIER } = ROLES;
const readers = authorize(ADMIN, CASHIER);
const adminOnly = authorize(ADMIN);

router.use(authenticate);

router.get('/', readers, validate(listProductsQuerySchema, 'query'), controller.list);
router.post('/', adminOnly, validate(createProductSchema), controller.create);

router.get('/:id', readers, validate(idParamSchema, 'params'), controller.getById);
router.patch(
  '/:id',
  adminOnly,
  validate(idParamSchema, 'params'),
  validate(updateProductSchema),
  controller.update
);
router.patch(
  '/:id/status',
  adminOnly,
  validate(idParamSchema, 'params'),
  validate(updateStatusSchema),
  controller.setStatus
);

// Movimientos de stock
router.get(
  '/:id/stock-movements',
  adminOnly,
  validate(idParamSchema, 'params'),
  validate(paginationQuerySchema, 'query'),
  controller.listMovements
);
router.post(
  '/:id/stock-movements',
  adminOnly,
  validate(idParamSchema, 'params'),
  validate(stockMovementSchema),
  controller.addMovement
);

module.exports = router;