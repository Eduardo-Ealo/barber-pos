const { query, queryOne } = require('../config/db');
const { escapeLike } = require('../utils/sql');

// ---------------------------------------------------------------------
// Presentadores (nunca devuelven columnas internas por accidente)
// ---------------------------------------------------------------------

const toPublicBarber = (row) => ({
  id: row.id,
  userId: row.user_id,
  hasLogin: row.user_id !== null,
  name: row.name,
  phone: row.phone,
  commissionPercent: row.commission_percent, // el service decide quién la ve
  isActive: Boolean(row.is_active),
  servicesCount: row.services_count,
  createdAt: row.created_at,
});

const toBarberService = (row) => ({
  id: row.id,
  name: row.name,
  durationMinutes: row.duration_minutes,
  categoryName: row.category_name ?? null,
  isActive: Boolean(row.is_active),
});

// MySQL devuelve TIME como 'HH:MM:SS'; al cliente le damos 'HH:MM'.
const toScheduleBlock = (row) => ({
  weekday: row.weekday,
  startTime: row.start_time.slice(0, 5),
  endTime: row.end_time.slice(0, 5),
});

// ---------------------------------------------------------------------
// Consultas
// ---------------------------------------------------------------------

const SELECT_COLUMNS = `
  SELECT b.id, b.user_id, b.name, b.phone, b.commission_percent, b.is_active, b.created_at,
         (SELECT COUNT(*) FROM barber_services bs WHERE bs.barber_id = b.id) AS services_count
    FROM barbers b`;

/** WHERE dinámico: fragmentos fijos escritos aquí; los valores van como parámetros. */
const buildFilters = ({ barbershopId, search, isActive, serviceId }) => {
  const where = ['b.barbershop_id = ?'];
  const params = [barbershopId];

  if (search) {
    where.push("b.name LIKE ? ESCAPE '!'");
    params.push(`%${escapeLike(search)}%`);
  }
  if (isActive !== undefined) {
    where.push('b.is_active = ?');
    params.push(isActive ? 1 : 0);
  }
  if (serviceId) {
    where.push(
      'EXISTS (SELECT 1 FROM barber_services bs WHERE bs.barber_id = b.id AND bs.service_id = ?)'
    );
    params.push(serviceId);
  }

  return { whereSql: where.join(' AND '), params };
};

const findAll = (filters, { limit, offset }) => {
  const { whereSql, params } = buildFilters(filters);
  // LIMIT/OFFSET como texto: con números JS, MySQL 8.0.22+ rechaza el statement preparado.
  return query(
    `${SELECT_COLUMNS}
      WHERE ${whereSql}
      ORDER BY b.name ASC
      LIMIT ? OFFSET ?`,
    [...params, String(limit), String(offset)]
  );
};

const count = async (filters) => {
  const { whereSql, params } = buildFilters(filters);
  const row = await queryOne(`SELECT COUNT(*) AS total FROM barbers b WHERE ${whereSql}`, params);
  return row.total;
};

/** Siempre filtra por barbería: un id de otra barbería simplemente "no existe". */
const findByIdInShop = (id, barbershopId) =>
  queryOne(`${SELECT_COLUMNS} WHERE b.id = ? AND b.barbershop_id = ? LIMIT 1`, [id, barbershopId]);

/** Lectura SIN bloqueo, solo para saber si el barbero tiene usuario. */
const findBasicInShop = (id, barbershopId, conn) =>
  queryOne(
    'SELECT id, user_id FROM barbers WHERE id = ? AND barbershop_id = ? LIMIT 1',
    [id, barbershopId],
    conn
  );

/** Bloquea la fila hasta que termine la transacción. */
const lockByIdInShop = (id, barbershopId, conn) =>
  queryOne(
    `SELECT id, user_id, name, is_active
       FROM barbers
      WHERE id = ? AND barbershop_id = ?
      FOR UPDATE`,
    [id, barbershopId],
    conn
  );

/** Barbero SIN usuario de acceso (user_id = NULL). */
const create = async ({ barbershopId, name, phone, commissionPercent }, conn) => {
  const result = await query(
    `INSERT INTO barbers (barbershop_id, user_id, name, phone, commission_percent)
     VALUES (?, NULL, ?, ?, ?)`,
    [barbershopId, name, phone ?? null, commissionPercent],
    conn
  );
  return result.insertId;
};

// Lista blanca: solo estas claves pueden llegar a un UPDATE, y las columnas las fijamos nosotros.
const UPDATABLE_COLUMNS = {
  name: 'name',
  phone: 'phone',
  commissionPercent: 'commission_percent',
};

const update = async (id, fields, conn) => {
  const sets = [];
  const params = [];

  for (const [key, column] of Object.entries(UPDATABLE_COLUMNS)) {
    if (fields[key] !== undefined) {
      sets.push(`${column} = ?`);
      params.push(fields[key]); // null es válido: borra el teléfono
    }
  }
  if (sets.length === 0) return;

  params.push(id);
  await query(`UPDATE barbers SET ${sets.join(', ')} WHERE id = ?`, params, conn);
};

const setActive = (id, isActive, conn) =>
  query('UPDATE barbers SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, id], conn);

// ---------------------------------------------------------------------
// Servicios que realiza
// ---------------------------------------------------------------------

const findServices = (barberId) =>
  query(
    `SELECT s.id, s.name, s.duration_minutes, s.is_active, c.name AS category_name
       FROM barber_services bs
       JOIN services s ON s.id = bs.service_id
       LEFT JOIN service_categories c ON c.id = s.category_id
      WHERE bs.barber_id = ?
      ORDER BY s.name ASC`,
    [barberId]
  );

const findServiceIds = async (barberId, conn) => {
  const rows = await query('SELECT service_id FROM barber_services WHERE barber_id = ?', [barberId], conn);
  return rows.map((row) => row.service_id);
};

/** Trae solo los servicios que existen en ESTA barbería (los ajenos no aparecen). */
const findShopServicesByIds = (barbershopId, serviceIds, conn) => {
  const placeholders = serviceIds.map(() => '?').join(', '); // solo "?", nunca valores
  return query(
    `SELECT id, is_active FROM services WHERE barbershop_id = ? AND id IN (${placeholders})`,
    [barbershopId, ...serviceIds],
    conn
  );
};

/** Reemplaza el conjunto completo. Debe ejecutarse dentro de una transacción. */
const replaceServices = async (barberId, serviceIds, conn) => {
  await query('DELETE FROM barber_services WHERE barber_id = ?', [barberId], conn);
  if (serviceIds.length === 0) return;

  const placeholders = serviceIds.map(() => '(?, ?)').join(', ');
  const params = serviceIds.flatMap((serviceId) => [barberId, serviceId]);
  await query(`INSERT INTO barber_services (barber_id, service_id) VALUES ${placeholders}`, params, conn);
};

// ---------------------------------------------------------------------
// Horario
// ---------------------------------------------------------------------

const findSchedule = (barberId) =>
  query(
    `SELECT weekday, start_time, end_time
       FROM barber_schedules
      WHERE barber_id = ?
      ORDER BY weekday ASC, start_time ASC`,
    [barberId]
  );

/** Reemplaza el horario completo. Debe ejecutarse dentro de una transacción. */
const replaceSchedule = async (barbershopId, barberId, blocks, conn) => {
  await query('DELETE FROM barber_schedules WHERE barber_id = ?', [barberId], conn);
  if (blocks.length === 0) return;

  const placeholders = blocks.map(() => '(?, ?, ?, ?, ?)').join(', ');
  const params = blocks.flatMap((b) => [barbershopId, barberId, b.weekday, b.startTime, b.endTime]);
  await query(
    `INSERT INTO barber_schedules (barbershop_id, barber_id, weekday, start_time, end_time)
     VALUES ${placeholders}`,
    params,
    conn
  );
};

// ---------------------------------------------------------------------
// Usadas por user.service.js (5.1): NO borrar
// ---------------------------------------------------------------------

const createProfile = async ({ barbershopId, userId, name, commissionPercent }, conn) => {
  const result = await query(
    `INSERT INTO barbers (barbershop_id, user_id, name, commission_percent)
     VALUES (?, ?, ?, ?)`,
    [barbershopId, userId, name, commissionPercent],
    conn
  );
  return result.insertId;
};

const setActiveByUserId = (userId, isActive, conn) =>
  query('UPDATE barbers SET is_active = ? WHERE user_id = ?', [isActive ? 1 : 0, userId], conn);

const updateNameByUserId = (userId, name, conn) =>
  query('UPDATE barbers SET name = ? WHERE user_id = ?', [name, userId], conn);

module.exports = {
  toPublicBarber,
  toBarberService,
  toScheduleBlock,
  findAll,
  count,
  findByIdInShop,
  findBasicInShop,
  lockByIdInShop,
  create,
  update,
  setActive,
  findServices,
  findServiceIds,
  findShopServicesByIds,
  replaceServices,
  findSchedule,
  replaceSchedule,
  createProfile,
  setActiveByUserId,
  updateNameByUserId,
};