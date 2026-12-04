const { Router } = require('express');
const { ROLES } = require('../utils/roles');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const controller = require('../controllers/settings.controller');
const { updateBookingSettingsSchema } = require('../validators/settings.validator');

const router = Router();

// "Denegado por defecto": todo este módulo es solo para administradores.
router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/booking', controller.getBooking);
router.patch('/booking', validate(updateBookingSettingsSchema), controller.updateBooking);

module.exports = router;