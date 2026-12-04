const { query, queryOne } = require('../config/db');
const { escapeLike } = require('../utils/sql');

const toPublicCategory = (row) => ({
  id: row.id,
  name: row.name,
  isActive: Boolean(row.is_active),
  activeServicesCount: row.active_services_count,
  createdAt: row.created_at,
});

const SELECT_COLUMNS = `
  SELECT c.id, c.name, c.is_active, c.created_at,
         (SELECT COUNT(*)
            FROM services s
           WHERE s.category_id = c.id AND s.is_active = 1) AS active_services_count
    FROM service_categories c`;

/** WHERE dinámico: fragmentos fijos escritos aquí; los valores van como parámetros. */
const buildFilters = ({ barbershopId, search, isActive }) => {
  const where = ['c.barbershop_id = ?'];
  const params = [barbershopId];

  if (search) {
    where.push("c.name LIKE ? ESCAPE '!'");
    params.push(`%${escapeLike(search)}%`);
  }
  if (isActive !== undefined) {
    where.push('c.is_active = ?');
    params.push(isActive ? 1 : 0);
  }

  return { whereSql: where.join(' AND '), params };
};

const findAll = (filters, { limit, offset }) => {
  const { whereSql, params } = buildFilters(filters);
  // LIMIT/OFFSET como texto: con números JS, MySQL 8.0.22+ rechaza el statement preparado.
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
  const row = await queryOne(
    `SELECT COUNT(*) AS total FROM service_categories c WHERE ${whereSql}`,
    params
  );
  return row.total;
};

/** Siempre filtra por barbería: un id de otra barbería simplemente "no existe". */
const findByIdInShop = (id, barbershopId, conn) =>
  queryOne(`${SELECT_COLUMNS} WHERE c.id = ? AND c.barbershop_id = ? LIMIT 1`, [id, barbershopId], conn);

/** Bloquea la fila hasta que termine la transacción. */
const lockByIdInShop = (id, barbershopId, conn) =>
  queryOne(
    `SELECT id, name, is_active
       FROM service_categories
      WHERE id = ? AND barbershop_id = ?
      FOR UPDATE`,
    [id, barbershopId],
    conn
  );

/** Para detectar nombres duplicados (la colación ignora mayúsculas y tildes). */
const findByName = (barbershopId, name, excludeId = null, conn) =>
  queryOne(
    `SELECT id, name, is_active
       FROM service_categories
      WHERE barbershop_id = ? AND name = ? AND id <> ?
      LIMIT 1`,
    [barbershopId, name, excludeId ?? 0],
    conn
  );

const create = async ({ barbershopId, name }) => {
  const result = await query(
    'INSERT INTO service_categories (barbershop_id, name) VALUES (?, ?)',
    [barbershopId, name]
  );
  return result.insertId;
};

const updateName = (id, name) =>
  query('UPDATE service_categories SET name = ? WHERE id = ?', [name, id]);

const setActive = (id, isActive, conn) =>
  query('UPDATE service_categories SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, id], conn);

const countActiveServices = async (categoryId, conn) => {
  const row = await queryOne(
    'SELECT COUNT(*) AS total FROM services WHERE category_id = ? AND is_active = 1',
    [categoryId],
    conn
  );
  return row.total;
};

module.exports = {
  toPublicCategory,
  findAll,
  count,
  findByIdInShop,
  lockByIdInShop,
  findByName,
  create,
  updateName,
  setActive,
  countActiveServices,
};