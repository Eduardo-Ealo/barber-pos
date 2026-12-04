const AppError = require('../utils/AppError');
const { ROLES } = require('../utils/roles');
const { getPagination, buildMeta } = require('../utils/pagination');
const { withTransaction } = require('../config/db');
const serviceModel = require('../models/service.model');
const categoryModel = require('../models/serviceCategory.model');

// Decisión de negocio por defecto: el barbero NO ve los precios.
// Si decides lo contrario, cambia esta constante a true.
const BARBERS_SEE_PRICES = false;

const notFound = () => AppError.notFound('Servicio no encontrado');

/** Adapta la respuesta según quién pregunta. */
const present = (actor, row) => {
  const service = serviceModel.toPublicService(row);

  if (actor.role === ROLES.BARBER && !BARBERS_SEE_PRICES) {
    const { price, ...withoutPrice } = service;
    return withoutPrice;
  }
  return service;
};

const assertNameAvailable = async (barbershopId, name, excludeId = null, conn) => {
  const existing = await serviceModel.findByName(barbershopId, name, excludeId, conn);
  if (!existing) return;

  throw AppError.conflict(
    existing.is_active
      ? `Ya existe un servicio llamado "${existing.name}"`
      : `Ya existe un servicio desactivado llamado "${existing.name}". Reactívalo en lugar de crear uno nuevo`
  );
};

/**
 * La categoría debe ser de ESTA barbería y estar activa. Las claves foráneas solo
 * garantizan que el id existe, no que sea de tu barbería: esta es la validación
 * que cierra ese hueco. Además bloquea la categoría, para que nadie pueda
 * desactivarla mientras se asigna a este servicio.
 */
const assertCategoryUsable = async (barbershopId, categoryId, conn) => {
  const category = await categoryModel.lockByIdInShop(categoryId, barbershopId, conn);
  if (!category || !category.is_active) {
    // Mismo mensaje si no existe, es de otra barbería o está desactivada.
    throw AppError.badRequest('La categoría no existe o está desactivada');
  }
};

const list = async (actor, query) => {
  const { page, limit, ...filters } = query;
  const pagination = getPagination({ page, limit });
  const scope = { barbershopId: actor.barbershopId, ...filters };

  const [rows, total] = await Promise.all([
    serviceModel.findAll(scope, pagination),
    serviceModel.count(scope),
  ]);

  return { items: rows.map((row) => present(actor, row)), meta: buildMeta(pagination, total) };
};

const getById = async (actor, id) => {
  const row = await serviceModel.findByIdInShop(id, actor.barbershopId);
  if (!row) throw notFound(); // 404 también si existe en otra barbería
  return present(actor, row);
};

const create = async (actor, { name, description, durationMinutes, price, categoryId }) => {
  const { barbershopId } = actor;
  await assertNameAvailable(barbershopId, name);

  const id = await withTransaction(async (conn) => {
    if (categoryId) await assertCategoryUsable(barbershopId, categoryId, conn);

    return serviceModel.create(
      { barbershopId, categoryId, name, description, durationMinutes, price },
      conn
    );
  });

  return getById(actor, id);
};

const update = async (actor, id, changes) => {
  const { barbershopId } = actor;

  await withTransaction(async (conn) => {
    const current = await serviceModel.lockByIdInShop(id, barbershopId, conn);
    if (!current) throw notFound();

    if (changes.name !== undefined && changes.name !== current.name) {
      await assertNameAvailable(barbershopId, changes.name, id, conn);
    }

    // categoryId null = quitarle la categoría (permitido); un número = validar la nueva.
    if (changes.categoryId && changes.categoryId !== current.category_id) {
      await assertCategoryUsable(barbershopId, changes.categoryId, conn);
    }

    await serviceModel.update(id, changes, conn);
  });

  return getById(actor, id);
};

const setStatus = async (actor, id, isActive) => {
  const { barbershopId } = actor;

  await withTransaction(async (conn) => {
    const service = await serviceModel.lockByIdInShop(id, barbershopId, conn);
    if (!service) throw notFound();

    // No se puede reactivar un servicio dentro de una categoría desactivada.
    if (isActive && service.category_id) {
      const category = await categoryModel.lockByIdInShop(service.category_id, barbershopId, conn);
      if (category && !category.is_active) {
        throw AppError.conflict(
          'No puedes activar este servicio: su categoría está desactivada. Reactiva la categoría o cambia el servicio de categoría'
        );
      }
    }

    await serviceModel.setActive(id, isActive, conn);
  });

  return getById(actor, id);
};

module.exports = { list, getById, create, update, setStatus };