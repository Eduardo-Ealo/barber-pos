const { query, queryOne } = require('../config/db');
const { escapeLike } = require('../utils/sql');

/**
 * Forma del usuario autenticado (camelCase). Usada por authenticate y el login.
 * Nunca incluye password_hash ni token_version.
 */
const toAuthUser = (row) => ({
  id: row.id,
  barbershopId: row.barbershop_id ?? null,
  barbershopName: row.barbershop_name ?? null,
  name: row.name,
  email: row.email,
  role: row.role,
  barberId: row.barber_id ?? null, // si el usuario tiene ficha de barbero (barbero, o dueño que también atiende)
});

/** Forma del usuario en el módulo de administración. Nunca incluye password_hash. */
const toPublicUser = (row) => ({
  id: row.id,
  name: row.name,
  email: row.email,
  role: row.role,
  isActive: Boolean(row.is_active),
  lastLoginAt: row.last_login_at,
  createdAt: row.created_at,
  barberId: row.barber_id ?? null,
});

const PUBLIC_SELECT = `
  SELECT u.id, u.name, u.email, u.role, u.is_active, u.last_login_at, u.created_at,
         b.id AS barber_id
    FROM users u
    LEFT JOIN barbers b ON b.user_id = u.id`;

// ---------------------------------------------------------------------
// Autenticación
// ---------------------------------------------------------------------

/** Para el login: trae el hash. Es la ÚNICA consulta que lo devuelve junto al usuario. */
const findByEmailForLogin = (email) =>
  queryOne(
    `SELECT u.id, u.password_hash, u.is_active, u.role, s.is_active AS shop_active
       FROM users u
       LEFT JOIN barbershops s ON s.id = u.barbershop_id
      WHERE u.email = ?
      LIMIT 1`,
    [email]
  );

/** Solo se permite solicitar restablecimientos para cuentas activas. */
const findActiveForPasswordResetByEmail = (email) =>
  queryOne(
    `SELECT u.id, u.email
       FROM users u
       LEFT JOIN barbershops s ON s.id = u.barbershop_id
      WHERE u.email = ? AND u.is_active = 1
        AND (u.role = 'superadmin' OR s.is_active = 1)
      LIMIT 1`,
    [email]
  );

/** Contexto completo del usuario, usado por authenticate en cada petición. */
const findAuthContextById = (id) =>
  queryOne(
    `SELECT u.id, u.barbershop_id, u.name, u.email, u.role, u.is_active, u.token_version,
            s.name AS barbershop_name, s.is_active AS shop_active,
            b.id AS barber_id
       FROM users u
       LEFT JOIN barbershops s ON s.id = u.barbershop_id
       LEFT JOIN barbers b ON b.user_id = u.id
      WHERE u.id = ?
      LIMIT 1`,
    [id]
  );

const findActiveIdsByShop = (barbershopId, { excludeUserId = null } = {}, conn) => {
  const where = ['barbershop_id = ?', 'is_active = 1'];
  const params = [barbershopId];

  if (excludeUserId) {
    where.push('id <> ?');
    params.push(excludeUserId);
  }

  return query(`SELECT id FROM users WHERE ${where.join(' AND ')}`, params, conn).then((rows) =>
    rows.map((row) => row.id)
  );
};

const findActiveAdminIdsByShop = (barbershopId, conn) =>
  query(
    `SELECT id
       FROM users
      WHERE barbershop_id = ? AND role = 'admin' AND is_active = 1`,
    [barbershopId],
    conn
  ).then((rows) => rows.map((row) => row.id));

const getPasswordHash = async (id) => {
  const row = await queryOne('SELECT password_hash FROM users WHERE id = ?', [id]);
  return row ? row.password_hash : null;
};

const touchLastLogin = (id) =>
  query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [id]);

// ---------------------------------------------------------------------
// Administración de usuarios
// ---------------------------------------------------------------------

/**
 * Arma el WHERE dinámico. Solo se concatenan fragmentos FIJOS escritos aquí;
 * todos los valores del usuario van como parámetros (?).
 */
const buildFilters = ({ barbershopId, search, role, isActive }) => {
  const where = ['u.barbershop_id = ?'];
  const params = [barbershopId];

  if (search) {
    // escapeLike: un "%" o "_" escrito en el buscador se busca literalmente, no como comodín.
    const term = `%${escapeLike(search)}%`;
    where.push("(u.name LIKE ? ESCAPE '!' OR u.email LIKE ? ESCAPE '!')");
    params.push(term, term);
  }
  if (role) {
    where.push('u.role = ?');
    params.push(role);
  }
  if (isActive !== undefined) {
    where.push('u.is_active = ?');
    params.push(isActive ? 1 : 0);
  }

  return { whereSql: where.join(' AND '), params };
};

const findAll = (filters, { limit, offset }) => {
  const { whereSql, params } = buildFilters(filters);
  // LIMIT/OFFSET como texto: con números JS, MySQL 8.0.22+ rechaza el statement preparado.
  return query(
    `${PUBLIC_SELECT}
      WHERE ${whereSql}
      ORDER BY u.name ASC
      LIMIT ? OFFSET ?`,
    [...params, String(limit), String(offset)]
  );
};

const count = async (filters) => {
  const { whereSql, params } = buildFilters(filters);
  const row = await queryOne(`SELECT COUNT(*) AS total FROM users u WHERE ${whereSql}`, params);
  return row.total;
};

/** Siempre filtra por barbería: un id de otra barbería simplemente "no existe". */
const findByIdInShop = (id, barbershopId, conn) =>
  queryOne(`${PUBLIC_SELECT} WHERE u.id = ? AND u.barbershop_id = ? LIMIT 1`, [id, barbershopId], conn);

/** Bloquea la fila hasta que termine la transacción (evita ediciones simultáneas). */
const lockByIdInShop = (id, barbershopId, conn) =>
  queryOne(
    `SELECT id, name, email, role, is_active
       FROM users
      WHERE id = ? AND barbershop_id = ?
      FOR UPDATE`,
    [id, barbershopId],
    conn
  );

/** Bloquea a los administradores activos de la barbería (regla "siempre uno"). */
const lockActiveAdmins = (barbershopId, conn) =>
  query(
    `SELECT id FROM users
      WHERE barbershop_id = ? AND role = 'admin' AND is_active = 1
      FOR UPDATE`,
    [barbershopId],
    conn
  );

/** excludeUserId: al editar, el propio usuario no cuenta como duplicado. */
const emailExists = async (email, conn, excludeUserId = null) => {
  const row = await queryOne(
    'SELECT 1 AS found FROM users WHERE email = ? AND id <> ? LIMIT 1',
    [email, excludeUserId ?? 0],
    conn
  );
  return Boolean(row);
};

const create = async ({ barbershopId, name, email, passwordHash, role }, conn) => {
  const result = await query(
    `INSERT INTO users (barbershop_id, name, email, password_hash, role)
     VALUES (?, ?, ?, ?, ?)`,
    [barbershopId, name, email, passwordHash, role],
    conn
  );
  return result.insertId;
};

// Lista blanca: solo estas claves pueden llegar a un UPDATE, y las columnas las fijamos nosotros.
const UPDATABLE_COLUMNS = { name: 'name', email: 'email', role: 'role' };

const update = async (id, fields, conn) => {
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
  await query(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, params, conn);
};

/**
 * Activar o desactivar SUBE la versión de sesión: los tokens emitidos antes dejan de servir.
 * Sin esto, reactivar a un usuario "revive" una sesión que se había cortado al desactivarlo.
 */
const setActive = (id, isActive, conn) =>
  query(
    'UPDATE users SET is_active = ?, token_version = token_version + 1 WHERE id = ?',
    [isActive ? 1 : 0, id],
    conn
  );

/** Cambiar o restablecer la contraseña también SUBE la versión de sesión (cierra todas las sesiones abiertas). */
const updatePassword = (id, passwordHash, conn) =>
  query(
    'UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?',
    [passwordHash, id],
    conn
  );

module.exports = {
  toAuthUser,
  toPublicUser,
  findByEmailForLogin,
  findActiveForPasswordResetByEmail,
  findAuthContextById,
  findActiveIdsByShop,
  findActiveAdminIdsByShop,
  getPasswordHash,
  touchLastLogin,
  findAll,
  count,
  findByIdInShop,
  lockByIdInShop,
  lockActiveAdmins,
  emailExists,
  create,
  update,
  setActive,
  updatePassword,
};