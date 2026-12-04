const asyncHandler = require('../utils/asyncHandler');
const { success, created } = require('../utils/response');
const barberService = require('../services/barber.service');

// Pasamos req.user completo: de ahí salen la barbería (barbershopId) y el rol/barberId,
// que deciden quién ve la comisión.

const list = asyncHandler(async (req, res) => {
  const { items, meta } = await barberService.list(req.user, req.query);
  success(res, items, 200, meta);
});

const getById = asyncHandler(async (req, res) => {
  const barber = await barberService.getById(req.user, req.params.id);
  success(res, barber);
});

const create = asyncHandler(async (req, res) => {
  const barber = await barberService.create(req.user, req.body);
  created(res, barber);
});

const update = asyncHandler(async (req, res) => {
  const barber = await barberService.update(req.user, req.params.id, req.body);
  success(res, barber);
});

const setStatus = asyncHandler(async (req, res) => {
  const barber = await barberService.setStatus(req.user, req.params.id, req.body.isActive);
  success(res, barber);
});

const setServices = asyncHandler(async (req, res) => {
  const barber = await barberService.setServices(req.user, req.params.id, req.body.serviceIds);
  success(res, barber);
});

const setSchedule = asyncHandler(async (req, res) => {
  const barber = await barberService.setSchedule(req.user, req.params.id, req.body.schedule);
  success(res, barber);
});

module.exports = { list, getById, create, update, setStatus, setServices, setSchedule };