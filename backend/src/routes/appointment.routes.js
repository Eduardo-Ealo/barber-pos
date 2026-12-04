const { Router } = require('express');
const { ROLES } = require('../utils/roles');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const controller = require('../controllers/appointment.controller');
const { idParamSchema } = require('../validators/common.validator');
const {
  createAppointmentSchema,
  rescheduleSchema,
  updateStatusSchema,
  listAppointmentsQuerySchema,
  availabilityQuerySchema,
} = require('../validators/appointment.validator');

const router = Router();

// Toda ruta nueva de este archivo DEBE llevar su authorize().
const { ADMIN, CASHIER, BARBER } = ROLES;
const anyStaff = authorize(ADMIN, CASHIER, BARBER);
const frontDesk = authorize(ADMIN, CASHIER);

router.use(authenticate);

router.get('/', anyStaff, validate(listAppointmentsQuerySchema, 'query'), controller.list);
router.post('/', frontDesk, validate(createAppointmentSchema), controller.create);

// ⚠️ "/availability" va ANTES de "/:id": si no, Express la leería como un id ("availability").
router.get('/availability', frontDesk, validate(availabilityQuerySchema, 'query'), controller.availability);

router.get('/:id', anyStaff, validate(idParamSchema, 'params'), controller.getById);
router.patch(
  '/:id/reschedule',
  frontDesk,
  validate(idParamSchema, 'params'),
  validate(rescheduleSchema),
  controller.reschedule
);
router.patch(
  '/:id/status',
  frontDesk,
  validate(idParamSchema, 'params'),
  validate(updateStatusSchema),
  controller.setStatus
);

module.exports = router;