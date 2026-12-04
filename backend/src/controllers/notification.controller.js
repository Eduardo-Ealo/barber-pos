const asyncHandler = require('../utils/asyncHandler');
const { success } = require('../utils/response');
const notificationService = require('../services/notification.service');

const list = asyncHandler(async (req, res) => {
  success(res, await notificationService.list(req.user, req.query.limit ?? 20));
});

const markRead = asyncHandler(async (req, res) => {
  await notificationService.markRead(req.user, req.params.id);
  success(res, { updated: true });
});

const markAllRead = asyncHandler(async (req, res) => {
  await notificationService.markAllRead(req.user);
  success(res, { updated: true });
});

module.exports = { list, markRead, markAllRead };
