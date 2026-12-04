const { query, queryOne } = require('../config/db');

const toPublicNote = (row) => ({
  id: row.id,
  note: row.note,
  createdAt: row.created_at,
  barberName: row.barber_name ?? null,
  authorName: row.author_name ?? null,
});

const SELECT_COLUMNS = `
  SELECT n.id, n.note, n.created_at, b.name AS barber_name, u.name AS author_name
    FROM client_notes n
    LEFT JOIN barbers b ON b.id = n.barber_id
    LEFT JOIN users u ON u.id = n.created_by`;

const findByClient = (clientId, barbershopId, { limit, offset }) =>
  query(
    `${SELECT_COLUMNS}
      WHERE n.client_id = ? AND n.barbershop_id = ?
      ORDER BY n.created_at DESC, n.id DESC
      LIMIT ? OFFSET ?`,
    [clientId, barbershopId, String(limit), String(offset)]
  );

const countByClient = async (clientId, barbershopId) => {
  const row = await queryOne(
    'SELECT COUNT(*) AS total FROM client_notes WHERE client_id = ? AND barbershop_id = ?',
    [clientId, barbershopId]
  );
  return row.total;
};

const findByIdInShop = (id, barbershopId) =>
  queryOne(`${SELECT_COLUMNS} WHERE n.id = ? AND n.barbershop_id = ? LIMIT 1`, [id, barbershopId]);

const create = async ({ barbershopId, clientId, barberId, createdBy, note }) => {
  const result = await query(
    `INSERT INTO client_notes (barbershop_id, client_id, barber_id, created_by, note)
     VALUES (?, ?, ?, ?, ?)`,
    [barbershopId, clientId, barberId ?? null, createdBy, note]
  );
  return result.insertId;
};

const remove = async (id, clientId, barbershopId) => {
  const result = await query(
    'DELETE FROM client_notes WHERE id = ? AND client_id = ? AND barbershop_id = ?',
    [id, clientId, barbershopId]
  );
  return result.affectedRows > 0;
};

module.exports = { toPublicNote, findByClient, countByClient, findByIdInShop, create, remove };