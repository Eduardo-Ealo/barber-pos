const asyncHandler = require('../utils/asyncHandler');
const { success, created } = require('../utils/response');
const clientService = require('../services/client.service');

const list = asyncHandler(async (req, res) => {
  const { items, meta } = await clientService.list(req.user.barbershopId, req.query);
  success(res, items, 200, meta);
});

const getById = asyncHandler(async (req, res) => {
  const client = await clientService.getById(req.user.barbershopId, req.params.id);
  success(res, client);
});

const create = asyncHandler(async (req, res) => {
  const client = await clientService.create(req.user.barbershopId, req.body);
  created(res, client);
});

const update = asyncHandler(async (req, res) => {
  const client = await clientService.update(req.user.barbershopId, req.params.id, req.body);
  success(res, client);
});

const setStatus = asyncHandler(async (req, res) => {
  const client = await clientService.setStatus(
    req.user.barbershopId,
    req.params.id,
    req.body.isActive
  );
  success(res, client);
});

const listNotes = asyncHandler(async (req, res) => {
  const { items, meta } = await clientService.listNotes(
    req.user.barbershopId,
    req.params.id,
    req.query
  );
  success(res, items, 200, meta);
});

const addNote = asyncHandler(async (req, res) => {
  const note = await clientService.addNote(req.user, req.params.id, req.body.note);
  created(res, note);
});

const deleteNote = asyncHandler(async (req, res) => {
  await clientService.deleteNote(req.user.barbershopId, req.params.id, req.params.noteId);
  success(res, { message: 'Nota eliminada correctamente' });
});

const getHistory = asyncHandler(async (req, res) => {
  const { items, meta } = await clientService.getHistory(req.user, req.params.id, req.query);
  success(res, items, 200, meta);
});

module.exports = {
  list,
  getById,
  create,
  update,
  setStatus,
  listNotes,
  addNote,
  deleteNote,
  getHistory,
};