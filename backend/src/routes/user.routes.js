const { Router } = require('express');
const { ROLES } = require('../utils/roles');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const controller = require('../controllers/user.controller');
const { idParamSchema } = require('../validators/common.validator');
const {
  createUserSchema,
  updateUserSchema,
  updateStatusSchema,
  resetPasswordSchema,
  barberProfileSchema,
  listUsersQuerySchema,
} = require('../validators/user.validator');

const router = Router();

// "Denegado por defecto": TODAS las rutas de este módulo exigen sesión y rol admin.
// Si mañana agregas una ruta nueva aquí abajo, queda protegida sin acordarte de nada.
router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/', validate(listUsersQuerySchema, 'query'), controller.list);
router.post('/', validate(createUserSchema), controller.create);

router.get('/:id', validate(idParamSchema, 'params'), controller.getById);
router.patch('/:id', validate(idParamSchema, 'params'), validate(updateUserSchema), controller.update);
router.patch(
  '/:id/status',
  validate(idParamSchema, 'params'),
  validate(updateStatusSchema),
  controller.setStatus
);
router.patch(
  '/:id/password',
  validate(idParamSchema, 'params'),
  validate(resetPasswordSchema),
  controller.resetPassword
);
router.post(
  '/:id/barber-profile',
  validate(idParamSchema, 'params'),
  validate(barberProfileSchema),
  controller.addBarberProfile
);

module.exports = router;