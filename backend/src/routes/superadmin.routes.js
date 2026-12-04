const { Router } = require('express');
const { ROLES } = require('../utils/roles');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const controller = require('../controllers/superadmin.controller');
const {
  activationSchema,
  planIdParamSchema,
  planSchema,
  paymentRequestIdParamSchema,
  paymentRequestListQuerySchema,
  paymentRequestRejectionSchema,
  shopIdParamSchema,
  shopListQuerySchema,
  suspendSchema,
  paymentEvidenceSettingSchema,
} = require('../validators/subscription.validator');
const {
  listSalesQuerySchema,
  superadminSalesAuditQuerySchema,
} = require('../validators/saleManage.validator');
const { listAppointmentsQuerySchema } = require('../validators/appointment.validator');
const { listRegistersQuerySchema } = require('../validators/cashRegister.validator');
const { listProductsQuerySchema } = require('../validators/product.validator');
const { listUsersQuerySchema } = require('../validators/user.validator');
const { listClientsQuerySchema } = require('../validators/client.validator');
const { positiveInt, paginationQuerySchema, idParamSchema } = require('../validators/common.validator');
const { listOnlineUsersQuerySchema } = require('../validators/presence.validator');
const presenceController = require('../controllers/presence.controller');
const systemHealthController = require('../controllers/systemHealth.controller');
const { platformAuditQuerySchema } = require('../validators/superadminAudit.validator');
const { systemHealthHistoryQuerySchema } = require('../validators/systemHealth.validator');
const { announcementSchema } = require('../validators/announcement.validator');

const supportCashMovementParamsSchema = shopIdParamSchema.extend({
  id: positiveInt('ID de caja inválido'),
});

const router = Router();

router.use(authenticate, authorize(ROLES.SUPERADMIN));
router.get('/dashboard', controller.dashboardSummary);
router.post(
  '/announcements',
  validate(announcementSchema),
  controller.sendAnnouncement
);
router.get(
  '/online-users',
  validate(listOnlineUsersQuerySchema, 'query'),
  presenceController.listOnlineUsers
);
router.post(
  '/online-users/:id/logout',
  validate(idParamSchema, 'params'),
  presenceController.terminateOnlineUser
);
router.get('/system-health', systemHealthController.snapshot);
router.get(
  '/system-health/history',
  validate(systemHealthHistoryQuerySchema, 'query'),
  systemHealthController.history
);
router.get('/audit-log', validate(platformAuditQuerySchema, 'query'), controller.listPlatformAudit);
router.get('/cloudinary-usage', controller.cloudinaryUsage);
router.get(
  '/payment-requests',
  validate(paymentRequestListQuerySchema, 'query'),
  controller.listPaymentRequests
);
router.get(
  '/sales-audit',
  validate(superadminSalesAuditQuerySchema, 'query'),
  controller.listSalesAudit
);
router.post(
  '/payment-requests/:requestId/approve',
  validate(paymentRequestIdParamSchema, 'params'),
  controller.approvePaymentRequest
);
router.post(
  '/payment-requests/:requestId/reject',
  validate(paymentRequestIdParamSchema, 'params'),
  validate(paymentRequestRejectionSchema),
  controller.rejectPaymentRequest
);
router.get('/shops', validate(shopListQuerySchema, 'query'), controller.listShops);
router.get('/shops/:shopId/history', validate(shopIdParamSchema, 'params'), controller.history);
router.get('/shops/:shopId/support/overview', validate(shopIdParamSchema, 'params'), controller.supportOverview);
router.get(
  '/shops/:shopId/support/sales',
  validate(shopIdParamSchema, 'params'),
  validate(listSalesQuerySchema, 'query'),
  controller.supportSales
);
router.get(
  '/shops/:shopId/support/cash-registers',
  validate(shopIdParamSchema, 'params'),
  validate(listRegistersQuerySchema, 'query'),
  controller.supportCashRegisters
);
router.get(
  '/shops/:shopId/support/cash-registers/:id/movements',
  validate(supportCashMovementParamsSchema, 'params'),
  validate(paginationQuerySchema, 'query'),
  controller.supportCashMovements
);
router.get(
  '/shops/:shopId/support/appointments',
  validate(shopIdParamSchema, 'params'),
  validate(listAppointmentsQuerySchema, 'query'),
  controller.supportAppointments
);
router.get(
  '/shops/:shopId/support/inventory',
  validate(shopIdParamSchema, 'params'),
  validate(listProductsQuerySchema, 'query'),
  controller.supportInventory
);
router.get(
  '/shops/:shopId/support/team',
  validate(shopIdParamSchema, 'params'),
  validate(listUsersQuerySchema, 'query'),
  controller.supportTeam
);
router.get(
  '/shops/:shopId/support/clients',
  validate(shopIdParamSchema, 'params'),
  validate(listClientsQuerySchema, 'query'),
  controller.supportClients
);
router.post('/shops/:shopId/activate', validate(shopIdParamSchema, 'params'), validate(activationSchema), controller.activate);
router.post('/shops/:shopId/suspend', validate(shopIdParamSchema, 'params'), validate(suspendSchema), controller.suspend);
router.patch(
  '/shops/:shopId/payment-evidence',
  validate(shopIdParamSchema, 'params'),
  validate(paymentEvidenceSettingSchema),
  controller.setPaymentEvidence
);
router.get('/plans', controller.listPlans);
router.post('/plans', validate(planSchema), controller.createPlan);
router.patch(
  '/plans/:planId',
  validate(planIdParamSchema, 'params'),
  validate(planSchema),
  controller.updatePlan
);

module.exports = router;
