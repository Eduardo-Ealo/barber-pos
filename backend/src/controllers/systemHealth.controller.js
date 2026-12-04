const asyncHandler = require('../utils/asyncHandler');
const { success } = require('../utils/response');
const systemHealthService = require('../services/systemHealth.service');

const snapshot = asyncHandler(async (_req, res) => {
  const health = await systemHealthService.getSnapshot();
  success(res, health);
});

const history = asyncHandler(async (req, res) => {
  success(res, await systemHealthService.getHistory(req.query.range));
});

module.exports = { snapshot, history };
