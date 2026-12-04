const { Router } = require('express');
const { ROLES } = require('../utils/roles');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const controller = require('../controllers/billing.controller');
const { paymentRequestSchema } = require('../validators/subscription.validator');

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN));
router.get('/', controller.current);
router.post('/payment-requests', validate(paymentRequestSchema), controller.submitPaymentRequest);

module.exports = router;
