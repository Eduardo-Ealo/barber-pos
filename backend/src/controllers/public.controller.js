const asyncHandler = require('../utils/asyncHandler');
const { success, created } = require('../utils/response');
const publicService = require('../services/publicBooking.service');

// Sin req.user: estas rutas son públicas. La barbería sale del enlace (slug) y el servicio solo
// opera sobre ella.

const info = asyncHandler(async (req, res) => {
  success(res, await publicService.getInfo(req.params.slug));
});

const services = asyncHandler(async (req, res) => {
  success(res, await publicService.getServices(req.params.slug));
});

const barbers = asyncHandler(async (req, res) => {
  success(res, await publicService.getBarbers(req.params.slug, req.query.serviceIds));
});

const availability = asyncHandler(async (req, res) => {
  success(res, await publicService.getAvailability(req.params.slug, req.query));
});

const book = asyncHandler(async (req, res) => {
  created(res, await publicService.book(req.params.slug, req.body));
});

module.exports = { info, services, barbers, availability, book };