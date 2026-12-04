const { query, queryOne } = require('../config/db');
const { escapeLike } = require('../utils/sql');

const toPublicService = (row) => ({
  id: row.id,
  name: row.name,
  description: row.description,
  durationMinutes: row.duration_minutes,
  price: row.price, // DECIMAL llega como número (decimalNumbers: true en el pool)
  categoryId: row.category_id,
  categoryName: row.category_name ?? null,
  isActive: Boolean(row.is_active),
  createdAt: row.created_at,
});

const SELECT_COLUMNS = `
  SELECT s.id, s.category_id, s.name, s.description, s.duration_minutes,
         s.price, s.is_active, s.created_at,
         c.name AS category_name
    FROM services s
    LEFT JOIN service_categories c ON c.id = s.category_id`;

/** WHERE dinámico: fragmentos fijos escritos aquí; los valores van como parámetros. */
const buildFilters = ({ barbershopId, search, categoryId, isActive }) => {
  const where = ['s.barbershop_id = ?'];
  const params = [barbershopId];

  if (search) {
    where.push("s.name LIKE ? ESCAPE '!'");
    params.push(`%${escapeLike(search)}%`);
  }
  if (categoryId) {
    where.push('s.category_id = ?');
    params.push(categoryId);
  }
  if (isActive !== undefined) {
    where.push('s.is_active = ?');
    params.push(isActive ? 1 : 0);
  }

  return { whereSql: where.join(' AND '), params };
};

const findAll = (filters, { limit, offset }) => {
  const { whereSql, params } = buildFilters(filters);
  // Primero por categoría (los que no tienen, al final) y luego por nombre.
  return query(
    `${SELECT_COLUMNS}
      WHERE ${whereSql}
      ORDER BY (c.name IS NULL), c.name ASC, s.name ASC
      LIMIT ? OFFSET ?`,
    [...params, String(limit), String(offset)]
  );
};

const count = async (filters) => {
  const { whereSql, params } = buildFilters(filters);
  const row = await queryOne(`SELECT COUNT(*) AS total FROM services s WHERE ${whereSql}`, params);
  return row.total;
};

/** Siempre filtra por barbería: un id de otra barbería simplemente "no existe". */
const findByIdInShop = (id, barbershopId, conn) =>
  queryOne(`${SELECT_COLUMNS} WHERE s.id = ? AND s.barbershop_id = ? LIMIT 1`, [id, barbershopId], conn);

/** Bloquea la fila hasta que termine la transacción. */
const lockByIdInShop = (id, barbershopId, conn) =>
  queryOne(
    `SELECT id, category_id, name, is_active
       FROM services
      WHERE id = ? AND barbershop_id = ?
      FOR UPDATE`,
    [id, barbershopId],
    conn
  );

/** Para detectar nombres duplicados. excludeId: al editar, el propio servicio no cuenta. */
const findByName = (barbershopId, name, excludeId = null, conn) =>
  queryOne(
    `SELECT id, name, is_active
       FROM services
      WHERE barbershop_id = ? AND name = ? AND id <> ?
      LIMIT 1`,
    [barbershopId, name, excludeId ?? 0],
    conn
  );

const create = async ({ barbershopId, categoryId, name, description, durationMinutes, price }, conn) => {
  const result = await query(
    `INSERT INTO services (barbershop_id, category_id, name, description, duration_minutes, price)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [barbershopId, categoryId ?? null, name, description ?? null, durationMinutes, price],
    conn
  );
  return result.insertId;
};

// Lista blanca: solo estas claves pueden llegar a un UPDATE, y las columnas las fijamos nosotros.
const UPDATABLE_COLUMNS = {
  name: 'name',
  description: 'description',
  categoryId: 'category_id',
  durationMinutes: 'duration_minutes',
  price: 'price',
};

const update = async (id, fields, conn) => {
  const sets = [];
  const params = [];

  for (const [key, column] of Object.entries(UPDATABLE_COLUMNS)) {
    if (fields[key] !== undefined) {
      sets.push(`${column} = ?`);
      params.push(fields[key]); // null es válido: borra la descripción o la categoría
    }
  }
  if (sets.length === 0) return;

  params.push(id);
  await query(`UPDATE services SET ${sets.join(', ')} WHERE id = ?`, params, conn);
};

const setActive = (id, isActive, conn) =>
  query('UPDATE services SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, id], conn);

module.exports = {
  toPublicService,
  findAll,
  count,
  findByIdInShop,
  lockByIdInShop,
  findByName,
  create,
  update,
  setActive,
};