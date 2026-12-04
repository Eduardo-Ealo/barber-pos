const { query, queryOne } = require('../config/db');
const { escapeLike } = require('../utils/sql');

// El costo se devuelve siempre aquí; el service lo quita si quien pregunta no es admin.
const toPublicProduct = (row) => ({
  id: row.id,
  name: row.name,
  sku: row.sku,
  price: row.price, // DECIMAL llega como número (decimalNumbers: true en el pool)
  cost: row.cost,
  stock: row.stock,
  minStock: row.min_stock,
  isLowStock: Boolean(row.is_active) && row.stock <= row.min_stock,
  categoryId: row.category_id,
  categoryName: row.category_name ?? null,
  isActive: Boolean(row.is_active),
  createdAt: row.created_at,
});

const SELECT_COLUMNS = `
  SELECT p.id, p.category_id, p.name, p.sku, p.price, p.cost, p.stock, p.min_stock,
         p.is_active, p.created_at,
         c.name AS category_name
    FROM products p
    LEFT JOIN product_categories c ON c.id = p.category_id`;

/** WHERE dinámico: fragmentos fijos escritos aquí; los valores van como parámetros. */
const buildFilters = ({ barbershopId, search, categoryId, isActive, lowStock }) => {
  const where = ['p.barbershop_id = ?'];
  const params = [barbershopId];

  if (search) {
    const term = `%${escapeLike(search)}%`;
    where.push("(p.name LIKE ? ESCAPE '!' OR p.sku LIKE ? ESCAPE '!')");
    params.push(term, term);
  }
  if (categoryId) {
    where.push('p.category_id = ?');
    params.push(categoryId);
  }
  if (isActive !== undefined) {
    where.push('p.is_active = ?');
    params.push(isActive ? 1 : 0);
  }
  if (lowStock === true) {
    where.push('p.is_active = 1 AND p.stock <= p.min_stock');
  }

  return { whereSql: where.join(' AND '), params };
};

const findAll = (filters, { limit, offset }) => {
  const { whereSql, params } = buildFilters(filters);
  // LIMIT/OFFSET como texto: con números JS, MySQL 8.0.22+ rechaza el statement preparado.
  return query(
    `${SELECT_COLUMNS}
      WHERE ${whereSql}
      ORDER BY p.name ASC
      LIMIT ? OFFSET ?`,
    [...params, String(limit), String(offset)]
  );
};

const count = async (filters) => {
  const { whereSql, params } = buildFilters(filters);
  const row = await queryOne(`SELECT COUNT(*) AS total FROM products p WHERE ${whereSql}`, params);
  return row.total;
};

/** Siempre filtra por barbería: un id de otra barbería simplemente "no existe". */
const findByIdInShop = (id, barbershopId) =>
  queryOne(`${SELECT_COLUMNS} WHERE p.id = ? AND p.barbershop_id = ? LIMIT 1`, [id, barbershopId]);

/** Bloquea la fila hasta que termine la transacción. Es la base de todo cambio de stock. */
const lockByIdInShop = (id, barbershopId, conn) =>
  queryOne(
    `SELECT id, category_id, name, sku, stock, is_active
       FROM products
      WHERE id = ? AND barbershop_id = ?
      FOR UPDATE`,
    [id, barbershopId],
    conn
  );

const findByName = (barbershopId, name, excludeId = null, conn) =>
  queryOne(
    `SELECT id, name, is_active
       FROM products
      WHERE barbershop_id = ? AND name = ? AND id <> ?
      LIMIT 1`,
    [barbershopId, name, excludeId ?? 0],
    conn
  );

const findBySku = (barbershopId, sku, excludeId = null, conn) =>
  queryOne(
    `SELECT id, name, is_active
       FROM products
      WHERE barbershop_id = ? AND sku = ? AND id <> ?
      LIMIT 1`,
    [barbershopId, sku, excludeId ?? 0],
    conn
  );

const create = async (
  { barbershopId, categoryId, name, sku, price, cost, minStock, stock },
  conn
) => {
  const result = await query(
    `INSERT INTO products (barbershop_id, category_id, name, sku, price, cost, stock, min_stock)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [barbershopId, categoryId ?? null, name, sku ?? null, price, cost, stock, minStock],
    conn
  );
  return result.insertId;
};

// Lista blanca: solo estas claves pueden llegar a un UPDATE. "stock" NO está.
const UPDATABLE_COLUMNS = {
  name: 'name',
  sku: 'sku',
  categoryId: 'category_id',
  price: 'price',
  cost: 'cost',
  minStock: 'min_stock',
};

const update = async (id, fields, conn) => {
  const sets = [];
  const params = [];

  for (const [key, column] of Object.entries(UPDATABLE_COLUMNS)) {
    if (fields[key] !== undefined) {
      sets.push(`${column} = ?`);
      params.push(fields[key]); // null es válido: borra el SKU o la categoría
    }
  }
  if (sets.length === 0) return;

  params.push(id);
  await query(`UPDATE products SET ${sets.join(', ')} WHERE id = ?`, params, conn);
};

const setActive = (id, isActive, conn) =>
  query('UPDATE products SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, id], conn);

/** Único lugar del sistema que escribe la columna stock (después del stock inicial). */
const updateStock = (id, newStock, conn) =>
  query('UPDATE products SET stock = ? WHERE id = ?', [newStock, id], conn);

module.exports = {
  toPublicProduct,
  findAll,
  count,
  findByIdInShop,
  lockByIdInShop,
  findByName,
  findBySku,
  create,
  update,
  setActive,
  updateStock,
};