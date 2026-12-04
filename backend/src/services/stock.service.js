const AppError = require('../utils/AppError');
const { MAX_STOCK } = require('../utils/limits');
const { getPagination, buildMeta } = require('../utils/pagination');
const { withTransaction } = require('../config/db');
const productModel = require('../models/product.model');
const movementModel = require('../models/stockMovement.model');
const productService = require('./product.service');

const notFound = () => AppError.notFound('Producto no encontrado');

/**
 * ÚNICA puerta para cambiar el stock: actualiza el número Y deja el movimiento.
 *
 * Requisitos de quien la llame:
 *  - Estar dentro de una transacción (conn).
 *  - Haber bloqueado el producto (productModel.lockByIdInShop) y pasar esa fila en `product`:
 *    así el stock que leímos no puede cambiar hasta el commit.
 *  - delta: positivo entra, negativo sale.
 *
 * La reutilizará el módulo de ventas (5.8) para descontar stock con las mismas reglas.
 */
const applyDelta = async (conn, { barbershopId, product, delta, type, reason = null, userId = null, saleId = null }) => {
  const newStock = product.stock + delta;

  if (newStock < 0) {
    throw AppError.conflict(
      `Stock insuficiente de "${product.name}": hay ${product.stock} unidad(es) y se necesitan ${-delta}`
    );
  }
  if (newStock > MAX_STOCK) {
    throw AppError.badRequest(`El stock de "${product.name}" no puede superar ${MAX_STOCK} unidades`);
  }

  await productModel.updateStock(product.id, newStock, conn);
  await movementModel.create(
    {
      barbershopId,
      productId: product.id,
      type,
      quantity: delta,
      stockAfter: newStock,
      reason,
      saleId,
      userId,
    },
    conn
  );

  return newStock;
};

/** Entrada, salida o ajuste manual de un producto. */
const registerMovement = async (actor, productId, input) => {
  const { barbershopId } = actor;

  await withTransaction(async (conn) => {
    // Bloqueo de la fila: si llegan dos movimientos a la vez, se ejecutan UNO DETRÁS DEL OTRO.
    const product = await productModel.lockByIdInShop(productId, barbershopId, conn);
    if (!product) throw notFound();

    let delta;
    if (input.type === 'in') delta = input.quantity;
    else if (input.type === 'out') delta = -input.quantity;
    else delta = input.newStock - product.stock; // ajuste: diferencia contra el conteo real

    if (delta === 0) {
      throw AppError.badRequest('El stock ya tiene ese valor: no hay nada que ajustar');
    }

    await applyDelta(conn, {
      barbershopId,
      product,
      delta,
      type: input.type,
      reason: input.reason ?? null,
      userId: actor.id,
    });
  });

  return productService.getById(actor, productId);
};

const listMovements = async (actor, productId, query) => {
  const { barbershopId } = actor;

  const product = await productModel.findByIdInShop(productId, barbershopId);
  if (!product) throw notFound();

  const pagination = getPagination(query);
  const [rows, total] = await Promise.all([
    movementModel.findByProduct(productId, barbershopId, pagination),
    movementModel.countByProduct(productId, barbershopId),
  ]);

  return { items: rows.map(movementModel.toPublicMovement), meta: buildMeta(pagination, total) };
};

module.exports = { applyDelta, registerMovement, listMovements };