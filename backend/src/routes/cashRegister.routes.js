const { Router } = require('express');
const { ROLES } = require('../utils/roles');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const controller = require('../controllers/cashRegister.controller');
const { idParamSchema, paginationQuerySchema } = require('../validators/common.validator');
const {
  openRegisterSchema,
  closeRegisterSchema,
  movementSchema,
  listRegistersQuerySchema,
} = require('../validators/cashRegister.validator');

const router = Router();

// Toda ruta nueva de este archivo DEBE llevar su authorize(). Los barberos no entran aquí.
const { ADMIN, CASHIER } = ROLES;
const staff = authorize(ADMIN, CASHIER);
const adminOnly = authorize(ADMIN);

router.use(authenticate);

// --- La caja abierta ("current") ---
// ⚠️ Estas rutas van ANTES de "/:id": si no, Express leería "current" como un id.
router.get('/current', staff, controller.getCurrent);
router.get('/current/movements', staff, validate(paginationQuerySchema, 'query'), controller.listCurrentMovements);
router.post('/current/movements', staff, validate(movementSchema), controller.addMovement);
router.post('/current/close', staff, validate(closeRegisterSchema), controller.close);
router.post('/open', staff, validate(openRegisterSchema), controller.open);

// --- Historial (solo administrador) ---
router.get('/', adminOnly, validate(listRegistersQuerySchema, 'query'), controller.list);
router.get('/:id', adminOnly, validate(idParamSchema, 'params'), controller.getById);
router.get(
  '/:id/movements',
  adminOnly,
  validate(idParamSchema, 'params'),
  validate(paginationQuerySchema, 'query'),
  controller.listMovements
);

module.exports = router;