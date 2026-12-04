const AppError = require('../utils/AppError');
const { ROLES } = require('../utils/roles');
const { getPagination, buildMeta } = require('../utils/pagination');
const { withTransaction } = require('../config/db');
const productModel = require('../models/product.model');
const categoryModel = require('../models/productCategory.model');
const movementModel = require('../models/stockMovement.model');

const DEFAULT_MIN_STOCK = 5; // igual que el DEFAULT de la columna

const notFound = () => AppError.notFound('Producto no encontrado');

/** El costo (y por tanto el margen) solo lo ve el administrador. */
const present = (actor, row) => {
  const product = productModel.toPublicProduct(row);

  if (actor.role !== ROLES.ADMIN) {
    const { cost, ...withoutCost } = product;
    return withoutCost;
  }
  return product;
};

const assertNameAvailable = async (barbershopId, name, excludeId = null, conn) => {
  const existing = await productModel.findByName(barbershopId, name, excludeId, conn);
  if (!existing) return;

  throw AppError.conflict(
    existing.is_active
      ? `Ya existe un producto llamado "${existing.name}"`
      : `Ya existe un producto desactivado llamado "${existing.name}". Reactívalo en lugar de crear uno nuevo`
  );
};

const assertSkuAvailable = async (barbershopId, sku, excludeId = null, conn) => {
  const existing = await productModel.findBySku(barbershopId, sku, excludeId, conn);
  if (existing) {
    throw AppError.conflict(`Ya existe un producto con ese SKU: ${existing.name}`);
  }
};

/**
 * La categoría debe ser de ESTA barbería y estar activa. Las claves foráneas solo
 * garantizan que el id existe, no que sea de tu barbería. Además la bloquea, para que
 * nadie pueda desactivarla mientras se asigna a este producto.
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
    productModel.findAll(scope, pagination),
    productModel.count(scope),
  ]);

  return { items: rows.map((row) => present(actor, row)), meta: buildMeta(pagination, total) };
};

const getById = async (actor, id) => {
  const row = await productModel.findByIdInShop(id, actor.barbershopId);
  if (!row) throw notFound(); // 404 también si existe en otra barbería
  return present(actor, row);
};

const create = async (actor, { name, sku, price, cost, minStock, stock, categoryId }) => {
  const { barbershopId } = actor;
  const initialStock = stock ?? 0;

  await assertNameAvailable(barbershopId, name);
  if (sku) await assertSkuAvailable(barbershopId, sku);

  // Producto + movimiento de stock inicial: o se guardan los dos, o ninguno.
  const id = await withTransaction(async (conn) => {
    if (categoryId) await assertCategoryUsable(barbershopId, categoryId, conn);

    const newId = await productModel.create(
      {
        barbershopId,
        categoryId,
        name,
        sku,
        price,
        cost: cost ?? 0,
        minStock: minStock ?? DEFAULT_MIN_STOCK,
        stock: initialStock,
      },
      conn
    );

    if (initialStock > 0) {
      await movementModel.create(
        {
          barbershopId,
          productId: newId,
          type: 'in',
          quantity: initialStock,
          stockAfter: initialStock,
          reason: 'Stock inicial',
          userId: actor.id,
        },
        conn
      );
    }
    return newId;
  });

  return getById(actor, id);
};

const update = async (actor, id, changes) => {
  const { barbershopId } = actor;

  await withTransaction(async (conn) => {
    const current = await productModel.lockByIdInShop(id, barbershopId, conn);
    if (!current) throw notFound();

    if (changes.name !== undefined && changes.name !== current.name) {
      await assertNameAvailable(barbershopId, changes.name, id, conn);
    }
    if (changes.sku && changes.sku !== current.sku) {
      await assertSkuAvailable(barbershopId, changes.sku, id, conn);
    }
    // categoryId null = quitarle la categoría (permitido); un número = validar la nueva.
    if (changes.categoryId && changes.categoryId !== current.category_id) {
      await assertCategoryUsable(barbershopId, changes.categoryId, conn);
    }

    await productModel.update(id, changes, conn);
  });

  return getById(actor, id);
};

const setStatus = async (actor, id, isActive) => {
  const { barbershopId } = actor;

  await withTransaction(async (conn) => {
    const product = await productModel.lockByIdInShop(id, barbershopId, conn);
    if (!product) throw notFound();

    // No se puede reactivar un producto dentro de una categoría desactivada.
    if (isActive && product.category_id) {
      const category = await categoryModel.lockByIdInShop(product.category_id, barbershopId, conn);
      if (category && !category.is_active) {
        throw AppError.conflict(
          'No puedes activar este producto: su categoría está desactivada. Reactiva la categoría o cambia el producto de categoría'
        );
      }
    }

    await productModel.setActive(id, isActive, conn);
  });

  return getById(actor, id);
};

module.exports = { list, getById, create, update, setStatus };