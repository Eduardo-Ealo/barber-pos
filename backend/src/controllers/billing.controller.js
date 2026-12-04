const asyncHandler = require('../utils/asyncHandler');
const { success, created } = require('../utils/response');
const subscriptionService = require('../services/subscription.service');
const env = require('../config/env');

const current = asyncHandler(async (req, res) => {
  success(res, {
    ...(await subscriptionService.getBilling(req.user.barbershopId)),
    nequiPaymentPhone: env.nequiPaymentPhone,
  });
});

const submitPaymentRequest = asyncHandler(async (req, res) => {
  created(
    res,
    await subscriptionService.submitPaymentRequest(
      req.user.barbershopId,
      req.body,
      req.user.id
    )
  );
});

module.exports = { current, submitPaymentRequest };
