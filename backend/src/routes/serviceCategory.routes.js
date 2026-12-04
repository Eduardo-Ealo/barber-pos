const { Router } = require('express');
const { ROLES } = require('../utils/roles');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const controller = require('../controllers/serviceCategory.controller');
const { idParamSchema } = require('../validators/common.validator');
const {
  createCategorySchema,
  updateCategorySchema,
  updateStatusSchema,
  listCategoriesQuerySchema,
} = require('../validators/serviceCategory.validator');

const router = Router();

// Toda ruta nueva de este archivo DEBE llevar su authorize().
const { ADMIN, CASHIER, BARBER } = ROLES;
const anyStaff = authorize(ADMIN, CASHIER, BARBER);
const adminOnly = authorize(ADMIN);

router.use(authenticate);

router.get('/', anyStaff, validate(listCategoriesQuerySchema, 'query'), controller.list);
router.post('/', adminOnly, validate(createCategorySchema), controller.create);

router.get('/:id', anyStaff, validate(idParamSchema, 'params'), controller.getById);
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