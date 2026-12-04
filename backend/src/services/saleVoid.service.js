const AppError = require('../utils/AppError');
const { withTransaction } = require('../config/db');
const registerModel = require('../models/cashRegister.model');
const productModel = require('../models/product.model');
const voidModel = require('../models/saleVoid.model');
const stockService = require('./stock.service');
const saleService = require('./sale.service');
const { getShopNow } = require('./clock.service');

const voidSale = async (actor, id, { reason }) => {
  const { barbershopId } = actor;

  // ANTES de abrir la transacción (usa el pool): una transacción debe usar UNA sola conexión.
  const now = await getShopNow(barbershopId);

  await withTransaction(async (conn) => {
    // ⚠️ Orden de bloqueos (el mismo de todo el sistema): 1) la caja  2) la venta
    // 3) los productos, por id ascendente. La caja es la PRIMERA consulta: anular, cobrar,
    // mover dinero y cerrar la caja quedan en fila y nunca se cruzan.
    const register = await registerModel.lockOpenByShop(barbershopId, conn);

    const sale = await voidModel.lockSaleInShop(id, barbershopId, conn);
    if (!sale) throw AppError.notFound('Venta no encontrada'); // 404 también si es de otra barbería

    if (sale.status === 'voided') {
      throw AppError.conflict('Esta venta ya está anulada');
    }

    // Solo se anula mientras la caja de ESTA venta sigue abierta: si no, el efectivo esperado
    // que guardó el cierre dejaría de coincidir con la realidad.
    if (!register || register.id !== sale.cash_register_id) {
      throw AppError.conflict(
        'No se puede anular: la caja de esta venta ya está cerrada. Si hay que devolver dinero, regístralo como egreso en la caja actual'
      );
    }

    // Devolver el stock con la misma función que usan las ventas y los ajustes (5.5).
    // Se actualiza un producto a la vez, en orden ascendente de id.
    const productLines = await voidModel.findProductLines(id, conn);
    for (const line of productLines) {
      const product = await productModel.lockByIdInShop(line.productId, barbershopId, conn);
      if (!product) {
        throw new Error(`Producto ${line.productId} no encontrado al anular la venta ${id}`);
      }

      await stockService.applyDelta(conn, {
        barbershopId,
        product,
        delta: line.quantity, // positivo: el producto vuelve al inventario
        type: 'void',
        reason: `Anulación de la venta #${id}`,
        userId: actor.id,
        saleId: id,
      });
    }

    const updated = await voidModel.markVoided(
      id,
      { reason, voidedAt: `${now}:00`, voidedBy: actor.id },
      conn
    );
    if (!updated) throw AppError.conflict('Esta venta ya está anulada');
  });

  return saleService.getById(actor, id);
};

module.exports = { voidSale };