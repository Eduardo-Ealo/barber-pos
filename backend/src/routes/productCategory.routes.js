const { Router } = require('express');
const { ROLES } = require('../utils/roles');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const controller = require('../controllers/productCategory.controller');
const { idParamSchema } = require('../validators/common.validator');
// Mismas reglas que las categorías de servicios (nombre, estado, filtros): se reutilizan.
const {
  createCategorySchema,
  updateCategorySchema,
  updateStatusSchema,
  listCategoriesQuerySchema,
} = require('../validators/serviceCategory.validator');

const router = Router();

// Toda ruta nueva de este archivo DEBE llevar su authorize().
const { ADMIN, CASHIER } = ROLES;
const readers = authorize(ADMIN, CASHIER);
const adminOnly = authorize(ADMIN);

router.use(authenticate);

router.get('/', readers, validate(listCategoriesQuerySchema, 'query'), controller.list);
router.post('/', adminOnly, validate(createCategorySchema), controller.create);

router.get('/:id', readers, validate(idParamSchema, 'params'), controller.getById);
router.patch(
  '/:id',
  adminOnly,
  validate(idParamSchema, 'params'),
  validate(updateCategorySchema),
  controller.update
);
router.patch(
  '/:id/status',
  adminOnly,
  validate(idParamSchema, 'params'),
  validate(updateStatusSchema),
  controller.setStatus
);

module.exports = router;