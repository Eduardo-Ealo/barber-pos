const { Router } = require('express');
const rateLimit = require('express-rate-limit');

const env = require('../config/env');
const validate = require('../middlewares/validate');
const controller = require('../controllers/public.controller');
const {
  slugParamSchema,
  publicBarbersQuerySchema,
  publicAvailabilityQuerySchema,
  publicBookingSchema,
} = require('../validators/public.validator');

const router = Router();

// ⚠️ Estas rutas NO exigen sesión: cualquiera en internet puede llamarlas. Por eso tienen sus
// propios límites, más estrictos que el general.
const limiterOptions = { standardHeaders: true, legacyHeaders: false };

// Consultar (servicios, barberos, horarios): un cliente navegando hace pocas peticiones.
const readLimiter = rateLimit({
  ...limiterOptions,
  windowMs: 60 * 1000,
  limit: 90,
  message: { success: false, message: 'Demasiadas consultas, espera un momento' },
});

// Reservar: lo más sensible (ocupa horarios y crea datos). Por IP y por hora.
const bookLimiter = rateLimit({
  ...limiterOptions,
  windowMs: 60 * 60 * 1000,
  limit: env.publicBookingRateLimit,
  message: {
    success: false,
    message: 'Has hecho demasiados intentos de reserva. Intenta más tarde o llama a la barbería',
  },
});

const slug = validate(slugParamSchema, 'params');

router.get('/:slug', readLimiter, slug, controller.info);
router.get('/:slug/services', readLimiter, slug, controller.services);
router.get('/:slug/barbers', readLimiter, slug, validate(publicBarbersQuerySchema, 'query'), controller.barbers);
router.get(
  '/:slug/availability',
  readLimiter,
  slug,
  validate(publicAvailabilityQuerySchema, 'query'),
  controller.availability
);
router.post('/:slug/appointments', bookLimiter, slug, validate(publicBookingSchema), controller.book);

module.exports = router;