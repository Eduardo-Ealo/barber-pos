const AppError = require('../utils/AppError');
const { getPagination, buildMeta } = require('../utils/pagination');
const { withTransaction } = require('../config/db');
const categoryModel = require('../models/productCategory.model');

const notFound = () => AppError.notFound('Categoría no encontrada');

const assertNameAvailable = async (barbershopId, name, excludeId = null) => {
  const existing = await categoryModel.findByName(barbershopId, name, excludeId);
  if (!existing) return;

  throw AppError.conflict(
    existing.is_active
      ? `Ya existe una categoría llamada "${existing.name}"`
      : `Ya existe una categoría desactivada llamada "${existing.name}". Reactívala en lugar de crear una nueva`
  );
};

const list = async (barbershopId, query) => {
  const { page, limit, ...filters } = query;
  const pagination = getPagination({ page, limit });
  const scope = { barbershopId, ...filters };

  const [rows, total] = await Promise.all([
    categoryModel.findAll(scope, pagination),
    categoryModel.count(scope),
  ]);

  return { items: rows.map(categoryModel.toPublicCategory), meta: buildMeta(pagination, total) };
};

const getById = async (barbershopId, id) => {
  const row = await categoryModel.findByIdInShop(id, barbershopId);
  if (!row) throw notFound(); // 404 también si existe en otra barbería
  return categoryModel.toPublicCategory(row);
};

const create = async (barbershopId, { name }) => {
  await assertNameAvailable(barbershopId, name);
  // Ante dos peticiones simultáneas, el índice único de la BD es la última barrera (409).
  const id = await categoryModel.create({ barbershopId, name });
  return getById(barbershopId, id);
};

const update = async (barbershopId, id, { name }) => {
  const current = await getById(barbershopId, id);

  if (name !== current.name) {
    await assertNameAvailable(barbershopId, name, id);
    await categoryModel.updateName(id, name);
  }
  return getById(barbershopId, id);
};

const setStatus = async (barbershopId, id, isActive) => {
  await withTransaction(async (conn) => {
    // 1) Bloqueamos la categoría: crear, mover o reactivar un producto aquí también la bloquea.
    const category = await categoryModel.lockByIdInShop(id, barbershopId, conn);
    if (!category) throw notFound();

    // 2) El conteo va DESPUÉS del bloqueo, para ver cualquier producto recién confirmado.
    if (!isActive) {
      const activeProducts = await categoryModel.countActiveProducts(id, conn);
      if (activeProducts > 0) {
        throw AppError.conflict(
          `No puedes desactivar esta categoría: tiene ${activeProducts} producto(s) activo(s). Muévelos a otra categoría o desactívalos primero`
        );
      }
    }

    await categoryModel.setActive(id, isActive, conn);
  });

  return getById(barbershopId, id);
};

module.exports = { list, getById, create, update, setStatus };