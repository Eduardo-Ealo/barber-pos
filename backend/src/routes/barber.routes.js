const { Router } = require('express');
const { ROLES } = require('../utils/roles');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const controller = require('../controllers/barber.controller');
const { idParamSchema } = require('../validators/common.validator');
const {
  createBarberSchema,
  updateBarberSchema,
  updateStatusSchema,
  setServicesSchema,
  setScheduleSchema,
  listBarbersQuerySchema,
} = require('../validators/barber.validator');

const router = Router();

// Toda ruta nueva de este archivo DEBE llevar su authorize().
const { ADMIN, CASHIER, BARBER } = ROLES;
const anyStaff = authorize(ADMIN, CASHIER, BARBER);
const adminOnly = authorize(ADMIN);

router.use(authenticate);

router.get('/', anyStaff, validate(listBarbersQuerySchema, 'query'), controller.list);
router.post('/', adminOnly, validate(createBarberSchema), controller.create);

router.get('/:id', anyStaff, validate(idParamSchema, 'params'), controller.getById);
router.patch(
  '/:id',
  adminOnly,
  validate(idParamSchema, 'params'),
  validate(updateBarberSchema),
  controller.update
);
router.patch(
  '/:id/status',
  adminOnly,
  validate(idParamSchema, 'params'),
  validate(updateStatusSchema),
  controller.setStatus
);

// PUT = "reemplaza el conjunto completo por esta lista".
router.put(
  '/:id/services',
  adminOnly,
  validate(idParamSchema, 'params'),
  validate(setServicesSchema),
  controller.setServices
);
router.put(
  '/:id/schedule',
  adminOnly,
  validate(idParamSchema, 'params'),
  validate(setScheduleSchema),
  controller.setSchedule
);

module.exports = router;