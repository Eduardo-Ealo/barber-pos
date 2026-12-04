const { query, queryOne } = require('../config/db');

/** Bloquea la venta hasta que termine la transacción. Siempre filtra por barbería. */
const lockSaleInShop = (id, barbershopId, conn) =>
  queryOne(
    `SELECT id, status, cash_register_id
       FROM sales
      WHERE id = ? AND barbershop_id = ?
      FOR UPDATE`,
    [id, barbershopId],
    conn
  );

/** Productos vendidos, agrupados y en orden de id ASCENDENTE (para bloquear sin deadlocks). */
const findProductLines = async (saleId, conn) => {
  const rows = await query(
    `SELECT product_id, SUM(quantity) AS quantity
       FROM sale_items
      WHERE sale_id = ? AND item_type = 'product'
      GROUP BY product_id
      ORDER BY product_id ASC`,
    [saleId],
    conn
  );
  return rows.map((row) => ({ productId: row.product_id, quantity: Number(row.quantity) }));
};

/** Devuelve true si anuló. El "AND status = 'completed'" evita anular dos veces. */
const markVoided = async (id, { reason, voidedAt, voidedBy }, conn) => {
  const result = await query(
    `UPDATE sales
        SET status = 'voided', void_reason = ?, voided_at = ?, voided_by = ?
      WHERE id = ? AND status = 'completed'`,
    [reason, voidedAt, voidedBy, id],
    conn
  );
  return result.affectedRows > 0;
};

module.exports = { lockSaleInShop, findProductLines, markVoided };