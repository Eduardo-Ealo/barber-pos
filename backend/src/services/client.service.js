const AppError = require('../utils/AppError');
const { ROLES } = require('../utils/roles');
const { getPagination, buildMeta } = require('../utils/pagination');
const clientModel = require('../models/client.model');
const noteModel = require('../models/clientNote.model');
const { getShopNow } = require('./clock.service');

const notFound = () => AppError.notFound('Cliente no encontrado');
const addBirthdayStatus = (row, today) => ({
  ...clientModel.toPublicClient(row),
  birthdayToday: Boolean(row.birth_date && row.birth_date.slice(5, 10) === today.slice(5, 10)),
});

const getClientOrFail = async (barbershopId, id) => {
  const row = await clientModel.findByIdInShop(id, barbershopId);
  if (!row) throw notFound();
  return row;
};

const assertPhoneAvailable = async (barbershopId, phone, excludeId = null) => {
  const existing = await clientModel.findByPhone(barbershopId, phone, excludeId);
  if (!existing) return;

  throw AppError.conflict(
    existing.is_active
      ? `Ya existe un cliente con ese teléfono: ${existing.name}`
      : `Ya existe un cliente desactivado con ese teléfono (${existing.name}). Reactívalo en lugar de crear uno nuevo`
  );
};

const list = async (barbershopId, query) => {
  const { page, limit, ...filters } = query;
  const pagination = getPagination({ page, limit });
  const scope = { barbershopId, ...filters };
  const [rows, total, now] = await Promise.all([
    clientModel.findAll(scope, pagination),
    clientModel.count(scope),
    getShopNow(barbershopId),
  ]);

  return {
    items: rows.map((row) => addBirthdayStatus(row, now)),
    meta: buildMeta(pagination, total),
  };
};

const getById = async (barbershopId, id) => {
  const row = await getClientOrFail(barbershopId, id);
  const [stats, now] = await Promise.all([
    clientModel.getVisitStats(id, barbershopId),
    getShopNow(barbershopId),
  ]);
  return {
    ...addBirthdayStatus(row, now),
    visitsCount: stats.visits_count,
    lastVisitAt: stats.last_visit_at,
  };
};

const create = async (barbershopId, { name, phone, email, birthDate }) => {
  await assertPhoneAvailable(barbershopId, phone);
  const id = await clientModel.create({ barbershopId, name, phone, email, birthDate });
  return getById(barbershopId, id);
};

const update = async (barbershopId, id, changes) => {
  const current = await getClientOrFail(barbershopId, id);
  if (changes.phone !== undefined && changes.phone !== current.phone) {
    await assertPhoneAvailable(barbershopId, changes.phone, id);
  }

  await clientModel.update(id, changes);
  return getById(barbershopId, id);
};

const setStatus = async (barbershopId, id, isActive) => {
  await getClientOrFail(barbershopId, id);
  await clientModel.setActive(id, isActive);
  return getById(barbershopId, id);
};

const listNotes = async (barbershopId, clientId, query) => {
  await getClientOrFail(barbershopId, clientId);
  const pagination = getPagination(query);
  const [rows, total] = await Promise.all([
    noteModel.findByClient(clientId, barbershopId, pagination),
    noteModel.countByClient(clientId, barbershopId),
  ]);

  return { items: rows.map(noteModel.toPublicNote), meta: buildMeta(pagination, total) };
};

const addNote = async (actor, clientId, text) => {
  await getClientOrFail(actor.barbershopId, clientId);
  const noteId = await noteModel.create({
    barbershopId: actor.barbershopId,
    clientId,
    barberId: actor.barberId,
    createdBy: actor.id,
    note: text,
  });

  const row = await noteModel.findByIdInShop(noteId, actor.barbershopId);
  return noteModel.toPublicNote(row);
};

const deleteNote = async (barbershopId, clientId, noteId) => {
  const removed = await noteModel.remove(noteId, clientId, barbershopId);
  if (!removed) throw AppError.notFound('Nota no encontrada');
};

const getHistory = async (actor, clientId, query) => {
  await getClientOrFail(actor.barbershopId, clientId);
  const pagination = getPagination(query);
  const [rows, total] = await Promise.all([
    clientModel.findHistory(clientId, actor.barbershopId, pagination),
    clientModel.countHistory(clientId, actor.barbershopId),
  ]);

  let items = rows.map(clientModel.toHistoryItem);
  if (actor.role === ROLES.BARBER) {
    items = items.map(({ unitPrice, lineTotal, ...withoutPrices }) => withoutPrices);
  }

  return { items, meta: buildMeta(pagination, total) };
};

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