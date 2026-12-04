const asyncHandler = require('../utils/asyncHandler');
const { success } = require('../utils/response');
const presenceService = require('../services/presence.service');

const heartbeat = asyncHandler(async (req, res) => {
  await presenceService.heartbeat(req.user.id);
  success(res, { accepted: true });
});

const listOnlineUsers = asyncHandler(async (req, res) => {
  const result = await presenceService.listOnlineUsers(req.query);
  success(res, result.items, 200, result.meta);
});

const terminateOnlineUser = asyncHandler(async (req, res) => {
  await presenceService.terminateOnlineUser(req.params.id);
  success(res, { message: 'Sesión del usuario cerrada' });
});

module.exports = { heartbeat, listOnlineUsers, terminateOnlineUser };
