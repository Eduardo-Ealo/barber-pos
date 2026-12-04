const { query, queryOne } = require('../config/db');

// La BD devuelve 'YYYY-MM-DD HH:mm:ss'; al cliente le damos 'YYYY-MM-DD HH:mm'.
const cut = (dateTime) => (dateTime ? dateTime.slice(0, 16) : null);

/** `now` = 'YYYY-MM-DD HH:mm' en la hora de la barbería (para isOverdue / isStale). */
const toPublicWalkin = (row, now) => {
  const isActive = row.status === 'waiting' || row.status === 'in_service';

  return {
    id: row.id,
    status: row.status,
    customerName: row.client_id ? row.client_name : row.customer_name,
    client: row.client_id
      ? {
          id: row.client_id,
          name: row.client_name,
          phone: row.client_phone,
          birthdayToday: Boolean(row.birth_date && row.birth_date.slice(5) === now.slice(5, 10)),
        }
      : null,
    // Mientras espera: el barbero que pidió (si pidió alguno). Después: el que lo atiende.
    barber: row.barber_id ? { id: row.barber_id, name: row.barber_name } : null,
    service: row.service_id
      ? { id: row.service_id, name: row.service_name, durationMinutes: row.service_duration }
      : null,
    notes: row.notes,
    arrivedAt: cut(row.arrived_at),
    startedAt: cut(row.started_at),
    expectedEndAt: cut(row.expected_end_at),
    finishedAt: cut(row.finished_at),
    position: row.status === 'waiting' ? row.queue_position : null,
    isOverdue:
      row.status === 'in_service' && row.expected_end_at !== null && cut(row.expected_end_at) < now,
    isStale: isActive && row.arrived_at.slice(0, 10) < now.slice(0, 10),
  };
};

const SELECT_COLUMNS = `
  SELECT w.id, w.client_id, w.customer_name, w.barber_id, w.service_id, w.status, w.notes,
         w.arrived_at, w.started_at, w.expected_end_at, w.finished_at,
         c.name AS client_name, c.phone AS client_phone, c.birth_date,
         b.name AS barber_name,
         s.name AS service_name, s.duration_minutes AS service_duration,
         CASE WHEN w.status = 'waiting' THEN (
           SELECT COUNT(*)
             FROM walkin_queue q
            WHERE q.barbershop_id = w.barbershop_id AND q.status = 'waiting'
              AND (q.arrived_at < w.arrived_at OR (q.arrived_at = w.arrived_at AND q.id <= w.id))
         ) END AS queue_position
    FROM walkin_queue w
    LEFT JOIN clients c ON c.id = w.client_id
    LEFT JOIN barbers b ON b.id = w.barber_id
    LEFT JOIN services s ON s.id = w.service_id`;

/**
 * WHERE dinámico: fragmentos fijos escritos aquí; los valores van como parámetros.
 * Sin status ni fecha = la cola ACTIVA (en espera + en atención).
 */
const buildFilters = ({ barbershopId, status, barberId, fromDateTime, toDateTime }) => {
  const where = ['w.barbershop_id = ?'];
  const params = [barbershopId];

  if (status) {
    where.push('w.status = ?');
    params.push(status);
  } else if (!fromDateTime) {
    where.push("w.status IN ('waiting', 'in_service')");
  }
  if (barberId) {
    where.push('w.barber_id = ?');
    params.push(barberId);
  }
  if (fromDateTime) {
    where.push('w.arrived_at >= ? AND w.arrived_at < ?');
    params.push(fromDateTime, toDateTime);
  }

  return { whereSql: where.join(' AND '), params };
};

const findAll = (filters, { limit, offset }) => {
  const { whereSql, params } = buildFilters(filters);
  const isHistory = filters.status === 'done' || filters.status === 'cancelled';
  // Cola activa: primero los que se están atendiendo, luego por orden de llegada.
  // Historial: lo más reciente primero. (Literales fijos, nunca texto del usuario.)
  const orderSql = isHistory
    ? 'w.arrived_at DESC, w.id DESC'
    : "(w.status = 'in_service') DESC, w.arrived_at ASC, w.id ASC";

  // LIMIT/OFFSET como texto: con números JS, MySQL 8.0.22+ rechaza el statement preparado.
  return query(
    `${SELECT_COLUMNS}
      WHERE ${whereSql}
      ORDER BY ${orderSql}
      LIMIT ? OFFSET ?`,
    [...params, String(limit), String(offset)]
  );
};

const count = async (filters) => {
  const { whereSql, params } = buildFilters(filters);
  const row = await queryOne(`SELECT COUNT(*) AS total FROM walkin_queue w WHERE ${whereSql}`, params);
  return row.total;
};

/** Siempre filtra por barbería: un id de otra barbería simplemente "no existe". */
const findByIdInShop = (id, barbershopId) =>
  queryOne(`${SELECT_COLUMNS} WHERE w.id = ? AND w.barbershop_id = ? LIMIT 1`, [id, barbershopId]);

/** Bloquea la fila hasta que termine la transacción. */
const lockByIdInShop = (id, barbershopId, conn) =>
  queryOne(
    `SELECT id, client_id, barber_id, service_id, status, arrived_at
       FROM walkin_queue
      WHERE id = ? AND barbershop_id = ?
      FOR UPDATE`,
    [id, barbershopId],
    conn
  );

/** Bloquea al cliente: serializa dos registros simultáneos del MISMO cliente. */
const lockClientInShop = (clientId, barbershopId, conn) =>
  queryOne(
    'SELECT id, name, is_active FROM clients WHERE id = ? AND barbershop_id = ? FOR UPDATE',
    [clientId, barbershopId],
    conn
  );

/** Lectura simple (sin bloqueo), para validar un barbero preferido. */
const findBarberInShop = (barberId, barbershopId, conn) =>
  queryOne(
    'SELECT id, is_active FROM barbers WHERE id = ? AND barbershop_id = ? LIMIT 1',
    [barberId, barbershopId],
    conn
  );

const findActiveByClient = (clientId, barbershopId, conn) =>
  queryOne(
    `SELECT id, status
       FROM walkin_queue
      WHERE barbershop_id = ? AND client_id = ? AND status IN ('waiting', 'in_service')
      LIMIT 1`,
    [barbershopId, clientId],
    conn
  );

const create = async (
  { barbershopId, clientId, customerName, barberId, serviceId, notes, arrivedAt },
  conn
) => {
  const result = await query(
    `INSERT INTO walkin_queue
       (barbershop_id, client_id, customer_name, barber_id, service_id, notes, arrived_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      barbershopId,
      clientId ?? null,
      customerName ?? null,
      barberId ?? null,
      serviceId ?? null,
      notes ?? null,
      arrivedAt,
    ],
    conn
  );
  return result.insertId;
};

// Lista blanca: solo estas claves pueden llegar a un UPDATE.
const UPDATABLE_COLUMNS = {
  barberId: 'barber_id',
  serviceId: 'service_id',
  notes: 'notes',
};

const update = async (id, fields, conn) => {
  const sets = [];
  const params = [];

  for (const [key, column] of Object.entries(UPDATABLE_COLUMNS)) {
    if (fields[key] !== undefined) {
      sets.push(`${column} = ?`);
      params.push(fields[key]); // null es válido: borra la preferencia, el servicio o las notas
    }
  }
  if (sets.length === 0) return;

  params.push(id);
  await query(`UPDATE walkin_queue SET ${sets.join(', ')} WHERE id = ?`, params, conn);
};

/** Al iniciar, barber_id pasa a ser el barbero que ATIENDE (puede ser el preferido u otro). */
const markStarted = (id, { barberId, startedAt, expectedEndAt }, conn) =>
  query(
    `UPDATE walkin_queue
        SET status = 'in_service', barber_id = ?, started_at = ?, expected_end_at = ?
      WHERE id = ?`,
    [barberId, startedAt, expectedEndAt, id],
    conn
  );

/** Cierra la entrada: status 'done' o 'cancelled'; finished_at = momento del cierre. */
const close = (id, status, finishedAt, conn) =>
  query('UPDATE walkin_queue SET status = ?, finished_at = ? WHERE id = ?', [status, finishedAt, id], conn);

/** ¿El barbero ya está atendiendo a alguien? */
const findServingByBarber = (barberId, conn) =>
  queryOne(
    "SELECT id FROM walkin_queue WHERE barber_id = ? AND status = 'in_service' LIMIT 1",
    [barberId],
    conn
  );

/**
 * ¿Hay alguien en espera, ELEGIBLE para este barbero, que llegó antes que la entrada indicada?
 * Elegible = no pidió barbero, o pidió justamente a este.
 */
const findEarlierWaitingForBarber = ({ barbershopId, barberId, entryId, arrivedAt }, conn) =>
  queryOne(
    `SELECT w.id, COALESCE(c.name, w.customer_name) AS name
       FROM walkin_queue w
       LEFT JOIN clients c ON c.id = w.client_id
      WHERE w.barbershop_id = ? AND w.status = 'waiting'
        AND (w.barber_id IS NULL OR w.barber_id = ?)
        AND w.id <> ?
        AND (w.arrived_at < ? OR (w.arrived_at = ? AND w.id < ?))
      ORDER BY w.arrived_at ASC, w.id ASC
      LIMIT 1`,
    [barbershopId, barberId, entryId, arrivedAt, arrivedAt, entryId],
    conn
  );

/** Cita pendiente o confirmada del barbero que se cruza con [startAt, endAt). */
const findAppointmentConflict = ({ barberId, startAt, endAt }, conn) =>
  queryOne(
    `SELECT id, start_at, end_at
       FROM appointments
      WHERE barber_id = ? AND status IN ('pending', 'confirmed')
        AND start_at < ? AND end_at > ?
      ORDER BY start_at ASC
      LIMIT 1`,
    [barberId, endAt, startAt],
    conn
  );

// ---------------------------------------------------------------------
// Usadas por la agenda (appointment.service.js): un walk-in en atención ocupa al barbero.
// ---------------------------------------------------------------------

const findInServiceOverlap = ({ barberId, startAt, endAt }, conn) =>
  queryOne(
    `SELECT id, started_at, expected_end_at
       FROM walkin_queue
      WHERE barber_id = ? AND status = 'in_service'
        AND started_at < ? AND expected_end_at > ?
      LIMIT 1`,
    [barberId, endAt, startAt],
    conn
  );

const findBusyInService = (barberId, dayStart, nextDayStart, conn) =>
  query(
    `SELECT started_at, expected_end_at
       FROM walkin_queue
      WHERE barber_id = ? AND status = 'in_service'
        AND started_at < ? AND expected_end_at > ?`,
    [barberId, nextDayStart, dayStart],
    conn
  );

module.exports = {
  toPublicWalkin,
  findAll,
  count,
  findByIdInShop,
  lockByIdInShop,
  lockClientInShop,
  findBarberInShop,
  findActiveByClient,
  create,
  update,
  markStarted,
  close,
  findServingByBarber,
  findEarlierWaitingForBarber,
  findAppointmentConflict,
  findInServiceOverlap,
  findBusyInService,
};