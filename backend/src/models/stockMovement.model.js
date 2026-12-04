const { query, queryOne } = require('../config/db');

const toPublicMovement = (row) => ({
  id: row.id,
  type: row.type, // in | out | adjustment | sale | void
  quantity: row.quantity, // con signo: positivo entra, negativo sale
  stockAfter: row.stock_after,
  reason: row.reason,
  saleId: row.sale_id,
  userName: row.user_name ?? null,
  createdAt: row.created_at,
});

const create = async (
  { barbershopId, productId, type, quantity, stockAfter, reason = null, saleId = null, userId = null },
  conn
) => {
  const result = await query(
    `INSERT INTO stock_movements
       (barbershop_id, product_id, type, quantity, stock_after, reason, sale_id, user_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [barbershopId, productId, type, quantity, stockAfter, reason, saleId, userId],
    conn
  );
  return result.insertId;
};

const findByProduct = (productId, barbershopId, { limit, offset }) =>
  query(
    `SELECT m.id, m.type, m.quantity, m.stock_after, m.reason, m.sale_id, m.created_at,
            u.name AS user_name
       FROM stock_movements m
       LEFT JOIN users u ON u.id = m.user_id
      WHERE m.product_id = ? AND m.barbershop_id = ?
      ORDER BY m.created_at DESC, m.id DESC
      LIMIT ? OFFSET ?`,
    [productId, barbershopId, String(limit), String(offset)]
  );

const countByProduct = async (productId, barbershopId) => {
  const row = await queryOne(
    'SELECT COUNT(*) AS total FROM stock_movements WHERE product_id = ? AND barbershop_id = ?',
    [productId, barbershopId]
  );
  return row.total;
};

module.exports = { toPublicMovement, create, findByProduct, countByProduct };