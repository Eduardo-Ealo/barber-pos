const asyncHandler = require('../utils/asyncHandler');
const { success } = require('../utils/response');
const settingsService = require('../services/settings.service');

// El barbershopId SIEMPRE sale de req.user (el token), nunca del body ni de la URL.

const getBooking = asyncHandler(async (req, res) => {
  success(res, await settingsService.getBooking(req.user.barbershopId));
});

const updateBooking = asyncHandler(async (req, res) => {
  success(res, await settingsService.updateBooking(req.user.barbershopId, req.body));
});

module.exports = { getBooking, updateBooking };