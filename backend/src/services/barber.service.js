const AppError = require('../utils/AppError');
const { ROLES } = require('../utils/roles');
const { getPagination, buildMeta } = require('../utils/pagination');
const { withTransaction } = require('../config/db');
const barberModel = require('../models/barber.model');
const userModel = require('../models/user.model');

const DEFAULT_COMMISSION = 50;

const notFound = () => AppError.notFound('Barbero no encontrado');

/** La comisión la ven el admin y el propio barbero; nadie más. */
const present = (actor, row) => {
  const barber = barberModel.toPublicBarber(row);
  const canSeeCommission = actor.role === ROLES.ADMIN || actor.barberId === row.id;

  if (!canSeeCommission) {
    const { commissionPercent, ...withoutCommission } = barber;
    return withoutCommission;
  }
  return barber;
};

/**
 * Bloquea al barbero Y a su usuario, SIEMPRE en el mismo orden: primero el usuario,
 * después el barbero. user.service.js (5.1) bloquea en ese mismo orden. Si dos
 * operaciones bloquearan en orden contrario, podrían quedar esperándose
 * mutuamente (deadlock) y una fallaría con un error 500.
 */
const lockBarberWithUser = async (barbershopId, id, conn) => {
  const preview = await barberModel.findBasicInShop(id, barbershopId, conn);
  if (!preview) throw notFound();

  if (preview.user_id) {
    await userModel.lockByIdInShop(preview.user_id, barbershopId, conn);
  }

  const barber = await barberModel.lockByIdInShop(id, barbershopId, conn);
  if (!barber) throw notFound();
  return barber;
};

/**
 * Los servicios deben ser de ESTA barbería (las claves foráneas solo garantizan que
 * el id existe, no de quién es). Un servicio desactivado no se puede asignar de nuevo,
 * pero si el barbero ya lo tenía puede conservarlo.
 */
const assertServicesAssignable = async (barbershopId, serviceIds, currentIds, conn) => {
  if (serviceIds.length === 0) return;

  const rows = await barberModel.findShopServicesByIds(barbershopId, serviceIds, conn);
  if (rows.length !== serviceIds.length) {
    // Mismo mensaje si no existe o es de otra barbería: no revelamos nada.
    throw AppError.badRequest('Uno o más servicios no existen');
  }

  const alreadyAssigned = new Set(currentIds);
  if (rows.some((row) => !row.is_active && !alreadyAssigned.has(row.id))) {
    throw AppError.badRequest('No puedes asignar servicios desactivados');
  }
};

// ---------------------------------------------------------------------
// Consultas
// ---------------------------------------------------------------------

const list = async (actor, query) => {
  const { page, limit, ...filters } = query;
  const pagination = getPagination({ page, limit });
  const scope = { barbershopId: actor.barbershopId, ...filters };

  const [rows, total] = await Promise.all([
    barberModel.findAll(scope, pagination),
    barberModel.count(scope),
  ]);

  return { items: rows.map((row) => present(actor, row)), meta: buildMeta(pagination, total) };
};

const getById = async (actor, id) => {
  const row = await barberModel.findByIdInShop(id, actor.barbershopId);
  if (!row) throw notFound(); // 404 también si existe en otra barbería

  const [services, schedule] = await Promise.all([
    barberModel.findServices(id),
    barberModel.findSchedule(id),
  ]);

  return {
    ...present(actor, row),
    services: services.map(barberModel.toBarberService),
    schedule: schedule.map(barberModel.toScheduleBlock),
  };
};

// ---------------------------------------------------------------------
// Escritura
// ---------------------------------------------------------------------

const create = async (actor, { name, phone, commissionPercent, serviceIds = [] }) => {
  const { barbershopId } = actor;

  const id = await withTransaction(async (conn) => {
    await assertServicesAssignable(barbershopId, serviceIds, [], conn);

    const newId = await barberModel.create(
      { barbershopId, name, phone, commissionPercent: commissionPercent ?? DEFAULT_COMMISSION },
      conn
    );
    await barberModel.replaceServices(newId, serviceIds, conn);
    return newId;
  });

  return getById(actor, id);
};

const update = async (actor, id, changes) => {
  await withTransaction(async (conn) => {
    const barber = await lockBarberWithUser(actor.barbershopId, id, conn);

    // El nombre vive en dos tablas cuando el barbero tiene usuario: se mantienen iguales.
    if (changes.name !== undefined && changes.name !== barber.name && barber.user_id) {
      await userModel.update(barber.user_id, { name: changes.name }, conn);
    }

    await barberModel.update(id, changes, conn);
  });

  return getById(actor, id);
};

const setStatus = async (actor, id, isActive) => {
  await withTransaction(async (conn) => {
    const barber = await lockBarberWithUser(actor.barbershopId, id, conn);

    if (barber.user_id) {
      throw AppError.conflict(
        'Este barbero tiene usuario de acceso: actívalo o desactívalo desde el módulo de Usuarios'
      );
    }

    await barberModel.setActive(id, isActive, conn);
  });

  return getById(actor, id);
};

const setServices = async (actor, id, serviceIds) => {
  await withTransaction(async (conn) => {
    const barber = await barberModel.lockByIdInShop(id, actor.barbershopId, conn);
    if (!barber) throw notFound();

    const currentIds = await barberModel.findServiceIds(id, conn);
    await assertServicesAssignable(actor.barbershopId, serviceIds, currentIds, conn);
    await barberModel.replaceServices(id, serviceIds, conn);
  });

  return getById(actor, id);
};

const setSchedule = async (actor, id, schedule) => {
  await withTransaction(async (conn) => {
    const barber = await barberModel.lockByIdInShop(id, actor.barbershopId, conn);
    if (!barber) throw notFound();

    await barberModel.replaceSchedule(actor.barbershopId, id, schedule, conn);
  });

  return getById(actor, id);
};

module.exports = { list, getById, create, update, setStatus, setServices, setSchedule };