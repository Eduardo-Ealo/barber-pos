const AppError = require('../utils/AppError');
const { assertAllowedAccountEmail } = require('../utils/emailDomainPolicy');
const { ROLES } = require('../utils/roles');
const { hashPassword } = require('../utils/password');
const { getPagination, buildMeta } = require('../utils/pagination');
const { withTransaction } = require('../config/db');
const userModel = require('../models/user.model');
const barberModel = require('../models/barber.model');
const barberProfileModel = require('../models/barberProfile.model');

const DEFAULT_COMMISSION = 50;

const notFound = () => AppError.notFound('Usuario no encontrado');

/**
 * Regla: siempre debe quedar al menos un admin activo.
 * Bloquea (FOR UPDATE) a los admins activos para que dos peticiones simultáneas
 * no puedan, entre las dos, dejar la barbería sin administrador.
 */
const assertAnotherActiveAdminExists = async (barbershopId, excludedUserId, conn) => {
  const admins = await userModel.lockActiveAdmins(barbershopId, conn);
  if (!admins.some((admin) => admin.id !== excludedUserId)) {
    throw AppError.conflict('Debe quedar al menos un administrador activo en la barbería');
  }
};

const list = async (barbershopId, query) => {
  const { page, limit, ...filters } = query;
  const pagination = getPagination({ page, limit });
  const scope = { barbershopId, ...filters };

  const [rows, total] = await Promise.all([
    userModel.findAll(scope, pagination),
    userModel.count(scope),
  ]);

  return { items: rows.map(userModel.toPublicUser), meta: buildMeta(pagination, total) };
};

const getById = async (barbershopId, id) => {
  const row = await userModel.findByIdInShop(id, barbershopId);
  if (!row) throw notFound(); // 404 también si existe en otra barbería: no revelamos nada
  return userModel.toPublicUser(row);
};

const create = async (barbershopId, { name, email, password, role, commissionPercent }) => {
  assertAllowedAccountEmail(email);
  if (await userModel.emailExists(email)) {
    throw AppError.conflict('Ese correo ya está registrado');
  }

  const passwordHash = await hashPassword(password);

  // Usuario + ficha de barbero: o se crean los dos, o ninguno.
  const userId = await withTransaction(async (conn) => {
    const newUserId = await userModel.create(
      { barbershopId, name, email, passwordHash, role },
      conn
    );

    if (role === ROLES.BARBER) {
      await barberModel.createProfile(
        {
          barbershopId,
          userId: newUserId,
          name,
          commissionPercent: commissionPercent ?? DEFAULT_COMMISSION,
        },
        conn
      );
    }
    return newUserId;
  });

  return getById(barbershopId, userId);
};

const update = async (actor, id, changes) => {
  if (changes.email) assertAllowedAccountEmail(changes.email);
  await withTransaction(async (conn) => {
    const target = await userModel.lockByIdInShop(id, actor.barbershopId, conn);
    if (!target) throw notFound();

    if (
      changes.email &&
      changes.email !== target.email &&
      (await userModel.emailExists(changes.email, conn, id))
    ) {
      throw AppError.conflict('Ese correo ya está registrado');
    }

    if (changes.role !== undefined && changes.role !== target.role) {
      if (id === actor.id) {
        throw AppError.badRequest('No puedes cambiar tu propio rol');
      }
      if (target.role === ROLES.BARBER || changes.role === ROLES.BARBER) {
        throw AppError.badRequest(
          'El rol de barbero no se puede asignar ni quitar desde aquí. Crea un usuario nuevo con ese rol'
        );
      }
      // Quitarle el rol de admin a un admin activo.
      if (target.role === ROLES.ADMIN && target.is_active) {
        await assertAnotherActiveAdminExists(actor.barbershopId, id, conn);
      }
    }

    await userModel.update(id, changes, conn);

    // El nombre vive también en barbers para CUALQUIER usuario con ficha de barbero
    // (barbero, o administrador/cajero que también atiende): se mantiene sincronizado.
    // Si el usuario no tiene ficha, el UPDATE simplemente no afecta ninguna fila.
    if (changes.name) {
      await barberModel.updateNameByUserId(id, changes.name, conn);
    }
  });

  return getById(actor.barbershopId, id);
};

const setStatus = async (actor, id, isActive) => {
  await withTransaction(async (conn) => {
    const target = await userModel.lockByIdInShop(id, actor.barbershopId, conn);
    if (!target) throw notFound();

    if (!isActive) {
      if (id === actor.id) {
        throw AppError.badRequest('No puedes desactivar tu propia cuenta');
      }
      if (target.role === ROLES.ADMIN && target.is_active) {
        await assertAnotherActiveAdminExists(actor.barbershopId, id, conn);
      }
    }

    await userModel.setActive(id, isActive, conn);

    // Quien tiene ficha de barbero (barbero, o administrador/cajero que también atiende) deja
    // de aparecer para agendar citas mientras esté desactivado. Sin ficha, no afecta ninguna fila.
    await barberModel.setActiveByUserId(id, isActive, conn);
  });

  return getById(actor.barbershopId, id);
};

const resetPassword = async (barbershopId, id, newPassword) => {
  const target = await userModel.findByIdInShop(id, barbershopId);
  if (!target) throw notFound();

  await userModel.updatePassword(id, await hashPassword(newPassword));
};

/**
 * Crea la ficha de barbero de un usuario que ya existe y NO es barbero (típicamente el dueño).
 * Su rol no cambia: sigue siendo administrador o cajero, con sus mismos permisos.
 * Orden de bloqueos del sistema: primero el usuario, después el barbero.
 */
const addBarberProfile = async (actor, id, { commissionPercent }) => {
  await withTransaction(async (conn) => {
    const target = await userModel.lockByIdInShop(id, actor.barbershopId, conn);
    if (!target) throw notFound();

    if (target.role === ROLES.BARBER) {
      throw AppError.conflict('Este usuario ya es barbero');
    }
    if (!target.is_active) {
      throw AppError.badRequest('Activa al usuario antes de crear su ficha de barbero');
    }
    if (await barberProfileModel.findByUserId(id, conn)) {
      throw AppError.conflict('Este usuario ya tiene ficha de barbero');
    }

    // El índice único de barbers.user_id es la última barrera ante dos peticiones simultáneas.
    await barberModel.createProfile(
      {
        barbershopId: actor.barbershopId,
        userId: id,
        name: target.name,
        commissionPercent: commissionPercent ?? DEFAULT_COMMISSION,
      },
      conn
    );
  });

  return getById(actor.barbershopId, id);
};

module.exports = { list, getById, create, update, setStatus, resetPassword, addBarberProfile };