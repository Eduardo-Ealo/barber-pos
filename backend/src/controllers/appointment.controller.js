const asyncHandler = require('../utils/asyncHandler');
const { success, created } = require('../utils/response');
const appointmentService = require('../services/appointment.service');

// Pasamos req.user completo: de ahí salen la barbería (barbershopId) y el rol/barberId,
// que deciden qué citas y qué datos ve cada quien.

const list = asyncHandler(async (req, res) => {
  const { items, meta } = await appointmentService.list(req.user, req.query);
  success(res, items, 200, meta);
});

const getById = asyncHandler(async (req, res) => {
  const appointment = await appointmentService.getById(req.user, req.params.id);
  success(res, appointment);
});

const availability = asyncHandler(async (req, res) => {
  const data = await appointmentService.getAvailability(req.user, req.query);
  success(res, data);
});

const create = asyncHandler(async (req, res) => {
  const appointment = await appointmentService.create(req.user, req.body);
  created(res, appointment);
});

const reschedule = asyncHandler(async (req, res) => {
  const appointment = await appointmentService.reschedule(req.user, req.params.id, req.body);
  success(res, appointment);
});

const setStatus = asyncHandler(async (req, res) => {
  const appointment = await appointmentService.setStatus(req.user, req.params.id, req.body);
  success(res, appointment);
});

module.exports = { list, getById, availability, create, reschedule, setStatus };