const { Router } = require('express');
const { ROLES } = require('../utils/roles');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const controller = require('../controllers/walkin.controller');
const { idParamSchema } = require('../validators/common.validator');
const {
  createWalkinSchema,
  updateWalkinSchema,
  startWalkinSchema,
  listWalkinsQuerySchema,
} = require('../validators/walkin.validator');

const router = Router();

// Toda ruta nueva de este archivo DEBE llevar su authorize().
const { ADMIN, CASHIER, BARBER } = ROLES;
const anyStaff = authorize(ADMIN, CASHIER, BARBER);
const frontDesk = authorize(ADMIN, CASHIER);

router.use(authenticate);

router.get('/', anyStaff, validate(listWalkinsQuerySchema, 'query'), controller.list);
router.post('/', frontDesk, validate(createWalkinSchema), controller.create);

router.get('/:id', anyStaff, validate(idParamSchema, 'params'), controller.getById);
router.patch(
  '/:id',
  frontDesk,
  validate(idParamSchema, 'params'),
  validate(updateWalkinSchema),
  controller.update
);

// Acciones con nombre propio: "iniciar" lleva datos (barbero, force) y no es un simple cambio de estado.
router.patch(
  '/:id/start',
  frontDesk,
  validate(idParamSchema, 'params'),
  validate(startWalkinSchema),
  controller.start
);
router.patch('/:id/finish', frontDesk, validate(idParamSchema, 'params'), controller.finish);
router.patch('/:id/cancel', frontDesk, validate(idParamSchema, 'params'), controller.cancel);

module.exports = router;