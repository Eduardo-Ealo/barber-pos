const asyncHandler = require('../utils/asyncHandler');
const { success, created } = require('../utils/response');
const subscriptionService = require('../services/subscription.service');
const superadminAuditService = require('../services/superadminAudit.service');
const cloudinaryUsageService = require('../services/cloudinaryUsage.service');
const superadminSalesAuditService = require('../services/superadminSalesAudit.service');
const superadminSupportService = require('../services/superadminSupport.service');
const superadminAnnouncementService = require('../services/superadminAnnouncement.service');

const listShops = asyncHandler(async (req, res) => {
  const result = await subscriptionService.listShops(req.query);
  success(res, result.items, 200, result.meta);
});

const dashboardSummary = asyncHandler(async (req, res) => {
  success(res, await subscriptionService.dashboardSummary());
});

const listPaymentRequests = asyncHandler(async (req, res) => {
  const result = await subscriptionService.listPaymentRequests(req.query);
  success(res, result.items, 200, result.meta);
});

const listSalesAudit = asyncHandler(async (req, res) => {
  const result = await superadminSalesAuditService.list(req.query);
  success(res, result.items, 200, result.meta);
});

const listPlatformAudit = asyncHandler(async (req, res) => {
  const result = await superadminAuditService.list(req.query);
  success(res, result.items, 200, result.meta);
});

const cloudinaryUsage = asyncHandler(async (_req, res) => {
  success(res, await cloudinaryUsageService.getUsage());
});

const sendAnnouncement = asyncHandler(async (req, res) => {
  created(res, await superadminAnnouncementService.send(req.user, req.body));
});

const supportOverview = asyncHandler(async (req, res) => {
  success(res, await superadminSupportService.overview(req.params.shopId));
});

const supportSales = asyncHandler(async (req, res) => {
  const result = await superadminSupportService.listSales(req.params.shopId, req.query);
  success(res, result.items, 200, result.meta);
});

const supportCashRegisters = asyncHandler(async (req, res) => {
  const result = await superadminSupportService.listCashRegisters(req.params.shopId, req.query);
  success(res, result.items, 200, result.meta);
});

const supportCashMovements = asyncHandler(async (req, res) => {
  const result = await superadminSupportService.listCashMovements(
    req.params.shopId,
    req.params.id,
    req.query
  );
  success(res, result.items, 200, result.meta);
});

const supportAppointments = asyncHandler(async (req, res) => {
  const result = await superadminSupportService.listAppointments(req.params.shopId, req.query);
  success(res, result.items, 200, result.meta);
});

const supportInventory = asyncHandler(async (req, res) => {
  const result = await superadminSupportService.listInventory(req.params.shopId, req.query);
  success(res, result.items, 200, result.meta);
});

const supportTeam = asyncHandler(async (req, res) => {
  const result = await superadminSupportService.listTeam(req.params.shopId, req.query);
  success(res, result.items, 200, result.meta);
});

const supportClients = asyncHandler(async (req, res) => {
  const result = await superadminSupportService.listClients(req.params.shopId, req.query);
  success(res, result.items, 200, result.meta);
});

const listPlans = asyncHandler(async (req, res) => {
  success(res, await subscriptionService.listPlans());
});

const createPlan = asyncHandler(async (req, res) => {
  created(res, await subscriptionService.createPlan(req.body, req.user));
});

const updatePlan = asyncHandler(async (req, res) => {
  success(res, await subscriptionService.updatePlan(req.params.planId, req.body, req.user));
});

const activate = asyncHandler(async (req, res) => {
  success(res, await subscriptionService.activate(req.params.shopId, req.body, req.user));
});

const suspend = asyncHandler(async (req, res) => {
  success(res, await subscriptionService.suspend(req.params.shopId, req.body, req.user));
});

const setPaymentEvidence = asyncHandler(async (req, res) => {
  success(
    res,
    await subscriptionService.setPaymentEvidenceEnabled(
      req.params.shopId,
      req.body.enabled,
      req.user
    )
  );
});

const history = asyncHandler(async (req, res) => {
  success(res, await subscriptionService.history(req.params.shopId));
});

const approvePaymentRequest = asyncHandler(async (req, res) => {
  success(res, await subscriptionService.approvePaymentRequest(req.params.requestId, req.user));
});

const rejectPaymentRequest = asyncHandler(async (req, res) => {
  success(
    res,
    await subscriptionService.rejectPaymentRequest(req.params.requestId, req.body, req.user)
  );
});

module.exports = {
  listShops,
  dashboardSummary,
  listPaymentRequests,
  listSalesAudit,
  listPlatformAudit,
  cloudinaryUsage,
  sendAnnouncement,
  supportOverview,
  supportSales,
  supportCashRegisters,
  supportCashMovements,
  supportAppointments,
  supportInventory,
  supportTeam,
  supportClients,
  listPlans,
  createPlan,
  updatePlan,
  activate,
  suspend,
  setPaymentEvidence,
  history,
  approvePaymentRequest,
  rejectPaymentRequest,
};
