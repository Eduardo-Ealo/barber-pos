const { query, queryOne } = require('../config/db');
const { escapeLike } = require('../utils/sql');

const toPublicClient = (row) => ({
  id: row.id,
  name: row.name,
  phone: row.phone,
  email: row.email,
  birthDate: row.birth_date,
  isActive: Boolean(row.is_active),
  createdAt: row.created_at,
});

const toHistoryItem = (row) => ({
  saleId: row.sale_id,
  date: row.date,
  service: row.service,
  barberName: row.barber_name,
  quantity: row.quantity,
  unitPrice: row.unit_price,
  lineTotal: row.line_total,
});

const SELECT_COLUMNS = `
  SELECT c.id, c.name, c.phone, c.email, c.birth_date, c.is_active, c.created_at
    FROM clients c`;

const buildFilters = ({ barbershopId, search, isActive }) => {
  const where = ['c.barbershop_id = ?'];
  const params = [barbershopId];

  if (search) {
    const nameTerm = `%${escapeLike(search)}%`;
    const digits = search.replace(/\D/g, '');

    if (digits) {
      where.push("(c.name LIKE ? ESCAPE '!' OR c.phone LIKE ?)");
      params.push(nameTerm, `%${digits}%`);
    } else {
      where.push("c.name LIKE ? ESCAPE '!'");
      params.push(nameTerm);
    }
  }
  if (isActive !== undefined) {
    where.push('c.is_active = ?');
    params.push(isActive ? 1 : 0);
  }

  return { whereSql: where.join(' AND '), params };
};

const findAll = (filters, { limit, offset }) => {
  const { whereSql, params } = buildFilters(filters);
  return query(
    `${SELECT_COLUMNS}
      WHERE ${whereSql}
      ORDER BY c.name ASC
      LIMIT ? OFFSET ?`,
    [...params, String(limit), String(offset)]
  );
};

const count = async (filters) => {
  const { whereSql, params } = buildFilters(filters);
  const row = await queryOne(`SELECT COUNT(*) AS total FROM clients c WHERE ${whereSql}`, params);
  return row.total;
};

const findByIdInShop = (id, barbershopId) =>
  queryOne(`${SELECT_COLUMNS} WHERE c.id = ? AND c.barbershop_id = ? LIMIT 1`, [id, barbershopId]);

const findByPhone = (barbershopId, phone, excludeId = null) =>
  queryOne(
    `SELECT id, name, is_active
       FROM clients
      WHERE barbershop_id = ? AND phone = ? AND id <> ?
      LIMIT 1`,
    [barbershopId, phone, excludeId ?? 0]
  );

const create = async ({ barbershopId, name, phone, email, birthDate }) => {
  const result = await query(
    `INSERT INTO clients (barbershop_id, name, phone, email, birth_date)
     VALUES (?, ?, ?, ?, ?)`,
    [barbershopId, name, phone, email ?? null, birthDate ?? null]
  );
  return result.insertId;
};

const UPDATABLE_COLUMNS = {
  name: 'name',
  phone: 'phone',
  email: 'email',
  birthDate: 'birth_date',
};

const update = async (id, fields) => {
  const sets = [];
  const params = [];

  for (const [key, column] of Object.entries(UPDATABLE_COLUMNS)) {
    if (fields[key] !== undefined) {
      sets.push(`${column} = ?`);
      params.push(fields[key]);
    }
  }
  if (sets.length === 0) return;

  params.push(id);
  await query(`UPDATE clients SET ${sets.join(', ')} WHERE id = ?`, params);
};

const setActive = (id, isActive) =>
  query('UPDATE clients SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, id]);

const getVisitStats = (clientId, barbershopId) =>
  queryOne(
    `SELECT COUNT(*) AS visits_count, MAX(created_at) AS last_visit_at
       FROM sales
      WHERE client_id = ? AND barbershop_id = ? AND status = 'completed'`,
    [clientId, barbershopId]
  );

const findHistory = (clientId, barbershopId, { limit, offset }) =>
  query(
    `SELECT s.id AS sale_id, s.created_at AS date, si.description AS service,
            si.quantity, si.unit_price, si.line_total, b.name AS barber_name
       FROM sale_items si
       JOIN sales s ON s.id = si.sale_id
       LEFT JOIN barbers b ON b.id = si.barber_id
      WHERE s.client_id = ? AND s.barbershop_id = ?
        AND s.status = 'completed' AND si.item_type = 'service'
      ORDER BY s.created_at DESC, si.id DESC
      LIMIT ? OFFSET ?`,
    [clientId, barbershopId, String(limit), String(offset)]
  );

const countHistory = async (clientId, barbershopId) => {
  const row = await queryOne(
    `SELECT COUNT(*) AS total
       FROM sale_items si
       JOIN sales s ON s.id = si.sale_id
      WHERE s.client_id = ? AND s.barbershop_id = ?
        AND s.status = 'completed' AND si.item_type = 'service'`,
    [clientId, barbershopId]
  );
  return row.total;
};

module.exports = {
  toPublicClient,
  toHistoryItem,
  findAll,
  count,
  findByIdInShop,
  findByPhone,
  create,
  update,
  setActive,
  getVisitStats,
  findHistory,
  countHistory,
};