const { Router } = require('express');
const { ROLES } = require('../utils/roles');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const controller = require('../controllers/report.controller');
const { paginationQuerySchema } = require('../validators/common.validator');
const {
  salesByDayQuerySchema,
  topServicesQuerySchema,
  topProductsQuerySchema,
  barbersReportQuerySchema,
} = require('../validators/report.validator');

const router = Router();

// Toda ruta nueva de este archivo DEBE llevar su authorize(). El cajero no accede a reportes.
const { ADMIN, BARBER } = ROLES;
const adminOnly = authorize(ADMIN);

router.use(authenticate);

router.get('/sales-by-day', adminOnly, validate(salesByDayQuerySchema, 'query'), controller.salesByDay);
router.get('/top-services', adminOnly, validate(topServicesQuerySchema, 'query'), controller.topServices);
router.get('/top-products', adminOnly, validate(topProductsQuerySchema, 'query'), controller.topProducts);
router.get('/low-stock', adminOnly, validate(paginationQuerySchema, 'query'), controller.lowStock);

// El barbero puede ver SU rendimiento; el service lo limita a su propia fila.
router.get(
  '/barbers',
  authorize(ADMIN, BARBER),
  validate(barbersReportQuerySchema, 'query'),
  controller.barbers
);

module.exports = router;