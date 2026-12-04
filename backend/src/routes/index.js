const { Router } = require('express');
const { success } = require('../utils/response');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');
const { query } = require('../config/db');

const router = Router();

// Health check: verifica API y base de datos.
router.get(
  '/health',
  asyncHandler(async (req, res) => {
    try {
      await query('SELECT 1');
    } catch (err) {
      console.error('Health check: fallo de BD:', err.message);
      throw new AppError('Base de datos no disponible', 503);
    }

    success(res, {
      status: 'ok',
      database: 'up',
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  })
);

// --- Públicas (sin sesión) ---
router.use('/public', require('./public.routes'));
router.use('/superadmin', require('./superadmin.routes'));
router.use('/billing', require('./billing.routes'));

// --- Módulos (con sesión) ---
router.use('/auth', require('./auth.routes'));
router.use('/users', require('./user.routes'));
router.use('/clients', require('./client.routes'));
router.use('/service-categories', require('./serviceCategory.routes'));
router.use('/services', require('./service.routes'));
router.use('/barbers', require('./barber.routes'));
router.use('/product-categories', require('./productCategory.routes'));
router.use('/products', require('./product.routes'));
router.use('/appointments', require('./appointment.routes'));
router.use('/notifications', require('./notification.routes'));
router.use('/walkins', require('./walkin.routes'));
router.use('/cash-registers', require('./cashRegister.routes'));
router.use('/sales', require('./sale.routes'));
router.use('/reports', require('./report.routes'));
router.use('/settings', require('./settings.routes'));

module.exports = router;