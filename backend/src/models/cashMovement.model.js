const { query, queryOne } = require('../config/db');

const cut = (dateTime) => (dateTime ? dateTime.slice(0, 16) : null);

const toPublicMovement = (row) => ({
  id: row.id,
  type: row.type, // income | expense
  amount: row.amount,
  concept: row.concept,
  userName: row.user_name ?? null,
  createdAt: cut(row.created_at),
});

const SELECT_COLUMNS = `
  SELECT m.id, m.type, m.amount, m.concept, m.created_at, u.name AS user_name
    FROM cash_movements m
    JOIN users u ON u.id = m.user_id`;

const create = async ({ barbershopId, cashRegisterId, type, amount, concept, userId, createdAt }, conn) => {
  const result = await query(
    `INSERT INTO cash_movements
       (barbershop_id, cash_register_id, type, amount, concept, user_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [barbershopId, cashRegisterId, type, amount, concept, userId, createdAt],
    conn
  );
  return result.insertId;
};

const findByIdInShop = (id, barbershopId) =>
  queryOne(`${SELECT_COLUMNS} WHERE m.id = ? AND m.barbershop_id = ? LIMIT 1`, [id, barbershopId]);

const findByRegister = (registerId, barbershopId, { limit, offset }) =>
  query(
    `${SELECT_COLUMNS}
      WHERE m.cash_register_id = ? AND m.barbershop_id = ?
      ORDER BY m.created_at DESC, m.id DESC
      LIMIT ? OFFSET ?`,
    [registerId, barbershopId, String(limit), String(offset)]
  );

const countByRegister = async (registerId, barbershopId) => {
  const row = await queryOne(
    'SELECT COUNT(*) AS total FROM cash_movements WHERE cash_register_id = ? AND barbershop_id = ?',
    [registerId, barbershopId]
  );
  return row.total;
};

module.exports = { toPublicMovement, create, findByIdInShop, findByRegister, countByRegister };