const { Router } = require('express');
const rateLimit = require('express-rate-limit');

const env = require('../config/env');
const controller = require('../controllers/auth.controller');
const presenceController = require('../controllers/presence.controller');
const authenticate = require('../middlewares/authenticate');
const validate = require('../middlewares/validate');
const {
  registerShopSchema,
  loginSchema,
  changePasswordSchema,
  requestPasswordResetSchema,
  resetPasswordSchema,
} = require('../validators/auth.validator');

const router = Router();

const buildLimiter = (limit, message) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message },
  });

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Demasiados intentos fallidos, intenta en 15 minutos' },
});

const registerLimiter = buildLimiter(
  env.isProduction ? 5 : 100,
  'Demasiados registros desde esta red, intenta más tarde'
);
const passwordResetRequestLimiter = buildLimiter(
  5,
  'Demasiadas solicitudes de recuperación, intenta más tarde'
);
const passwordResetLimiter = buildLimiter(
  10,
  'Demasiados intentos de restablecimiento, intenta más tarde'
);
const presenceLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  keyGenerator: (req) => `user:${req.user.id}`,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Demasiadas señales de presencia' },
});

router.post('/register-shop', registerLimiter, validate(registerShopSchema), controller.registerShop);
router.post('/login', loginLimiter, validate(loginSchema), controller.login);
router.post(
  '/forgot-password',
  passwordResetRequestLimiter,
  validate(requestPasswordResetSchema),
  controller.requestPasswordReset
);
router.post(
  '/reset-password',
  passwordResetLimiter,
  validate(resetPasswordSchema),
  controller.resetPassword
);
router.get('/me', authenticate, controller.me);
router.post('/presence/heartbeat', authenticate, presenceLimiter, presenceController.heartbeat);
router.post(
  '/change-password',
  authenticate,
  validate(changePasswordSchema),
  controller.changePassword
);

module.exports = router;