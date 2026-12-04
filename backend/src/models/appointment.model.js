const { query, queryOne } = require('../config/db');

// Estados que OCUPAN el horario del barbero. "cancelled" y "no_show" lo liberan.
const OCCUPYING_STATUSES_SQL = "('pending', 'confirmed', 'completed')";

// La BD devuelve 'YYYY-MM-DD HH:mm:ss'; al cliente le damos 'YYYY-MM-DD HH:mm'.
const cut = (dateTime) => dateTime.slice(0, 16);

const toPublicAppointment = (row, serviceRows, { showPrices, today }) => {
  const services = serviceRows.map((s) => ({
    serviceId: s.service_id,
    name: s.name,
    durationMinutes: s.duration_minutes,
    ...(showPrices && { price: s.price }),
  }));

  const appointment = {
    id: row.id,
    status: row.status,
    startAt: cut(row.start_at),
    endAt: cut(row.end_at),
    durationMinutes: serviceRows.reduce((sum, s) => sum + s.duration_minutes, 0),
    notes: row.notes,
    cancelReason: row.cancel_reason,
    client: {
      id: row.client_id,
      name: row.client_name,
      phone: row.client_phone,
      birthdayToday: Boolean(row.birth_date && row.birth_date.slice(5) === today.slice(5)),
    },
    barber: { id: row.barber_id, name: row.barber_name },
    services,
    createdAt: row.created_at,
  };

  if (showPrices) {
    // Suma en centavos enteros: nunca se suman decimales con coma flotante.
    const cents = serviceRows.reduce((sum, s) => sum + Math.round(s.price * 100), 0);
    appointment.totalPrice = cents / 100;
  }
  return appointment;
};

const SELECT_COLUMNS = `
  SELECT a.id, a.client_id, a.barber_id, a.start_at, a.end_at, a.status, a.notes,
         a.cancel_reason, a.created_at,
         c.name AS client_name, c.phone AS client_phone, c.birth_date,
         b.name AS barber_name
    FROM appointments a
    JOIN clients c ON c.id = a.client_id
    JOIN barbers b ON b.id = a.barber_id`;

/** WHERE dinámico: fragmentos fijos escritos aquí; los valores van como parámetros. */
const buildFilters = ({ barbershopId, barberId, clientId, status, fromDateTime, toDateTime }) => {
  const where = ['a.barbershop_id = ?'];
  const params = [barbershopId];

  if (barberId) {
    where.push('a.barber_id = ?');
    params.push(barberId);
  }
  if (clientId) {
    where.push('a.client_id = ?');
    params.push(clientId);
  }
  if (status && status !== 'all') {
    where.push('a.status = ?');
    params.push(status);
  } else if (status !== 'all') {
    // Sin estado explícito, la agenda y POS muestran solo las citas que aún requieren atención.
    where.push("a.status IN ('pending', 'confirmed')");
  }
  if (fromDateTime) {
    where.push('a.start_at >= ?');
    params.push(fromDateTime);
  }
  if (toDateTime) {
    where.push('a.start_at < ?');
    params.push(toDateTime);
  }

  return { whereSql: where.join(' AND '), params };
};

const findAll = (filters, { limit, offset }) => {
  const { whereSql, params } = buildFilters(filters);
  // LIMIT/OFFSET como texto: con números JS, MySQL 8.0.22+ rechaza el statement preparado.
  return query(
    `${SELECT_COLUMNS}
      WHERE ${whereSql}
      ORDER BY a.start_at ASC, a.id ASC
      LIMIT ? OFFSET ?`,
    [...params, String(limit), String(offset)]
  );
};

const count = async (filters) => {
  const { whereSql, params } = buildFilters(filters);
  const row = await queryOne(`SELECT COUNT(*) AS total FROM appointments a WHERE ${whereSql}`, params);
  return row.total;
};

/** Siempre filtra por barbería: un id de otra barbería simplemente "no existe". */
const findByIdInShop = (id, barbershopId, conn) =>
  queryOne(
    `${SELECT_COLUMNS} WHERE a.id = ? AND a.barbershop_id = ? LIMIT 1`,
    [id, barbershopId],
    conn
  );

/** Bloquea la fila hasta que termine la transacción. */
const lockByIdInShop = (id, barbershopId, conn) =>
  queryOne(
    `SELECT id, barber_id, client_id, start_at, end_at, status
       FROM appointments
      WHERE id = ? AND barbershop_id = ?
      FOR UPDATE`,
    [id, barbershopId],
    conn
  );

/** Servicios de varias citas en UNA sola consulta (evita una consulta por cita). */
const findServicesForAppointments = (appointmentIds) => {
  const placeholders = appointmentIds.map(() => '?').join(', '); // solo "?", nunca valores
  return query(
    `SELECT aps.appointment_id, aps.service_id, aps.price, aps.duration_minutes, s.name
       FROM appointment_services aps
       JOIN services s ON s.id = aps.service_id
      WHERE aps.appointment_id IN (${placeholders})
      ORDER BY aps.id ASC`,
    appointmentIds
  );
};

const findAppointmentServiceRows = (appointmentId, conn) =>
  query(
    'SELECT service_id, duration_minutes FROM appointment_services WHERE appointment_id = ?',
    [appointmentId],
    conn
  );

const findClientForBooking = (clientId, barbershopId, conn) =>
  queryOne(
    'SELECT id, is_active FROM clients WHERE id = ? AND barbershop_id = ? LIMIT 1',
    [clientId, barbershopId],
    conn
  );

/** Solo devuelve servicios de ESTA barbería (los ajenos no aparecen). */
const findServicesForBooking = (barbershopId, serviceIds, conn) => {
  const placeholders = serviceIds.map(() => '?').join(', ');
  return query(
    `SELECT id, name, price, duration_minutes, is_active
       FROM services
      WHERE barbershop_id = ? AND id IN (${placeholders})`,
    [barbershopId, ...serviceIds],
    conn
  );
};

const findScheduleBlocks = (barberId, weekday, conn) =>
  query(
    `SELECT start_time, end_time
       FROM barber_schedules
      WHERE barber_id = ? AND weekday = ?
      ORDER BY start_time ASC`,
    [barberId, weekday],
    conn
  );

/**
 * ¿Hay una cita que ocupe horario y se cruce con [startAt, endAt)?
 * Se cruzan si: existente.inicio < nuevo.fin  Y  existente.fin > nuevo.inicio.
 * Al usar desigualdades estrictas, dos citas pegadas NO se consideran cruce.
 * excludeId: al reprogramar, la propia cita no cuenta.
 */
const findOverlap = ({ barberId, startAt, endAt, excludeId = null }, conn) =>
  queryOne(
    `SELECT id, start_at, end_at
       FROM appointments
      WHERE barber_id = ?
        AND status IN ${OCCUPYING_STATUSES_SQL}
        AND start_at < ? AND end_at > ?
        AND id <> ?
      LIMIT 1`,
    [barberId, endAt, startAt, excludeId ?? 0],
    conn
  );

/** Citas que ocupan horario de un barbero en un día (para calcular disponibilidad). */
const findBusySlots = (barberId, dayStart, nextDayStart, conn) =>
  query(
    `SELECT start_at, end_at
       FROM appointments
      WHERE barber_id = ?
        AND status IN ${OCCUPYING_STATUSES_SQL}
        AND start_at >= ? AND start_at < ?`,
    [barberId, dayStart, nextDayStart],
    conn
  );

const create = async ({ barbershopId, clientId, barberId, startAt, endAt, notes, createdBy }, conn) => {
  const result = await query(
    `INSERT INTO appointments
       (barbershop_id, client_id, barber_id, start_at, end_at, status, notes, created_by)
     VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)`,
    [barbershopId, clientId, barberId, startAt, endAt, notes ?? null, createdBy],
    conn
  );
  return result.insertId;
};

/** Copia servicio, precio y duración vigentes al momento de agendar. */
const insertServices = async (appointmentId, services, conn) => {
  const placeholders = services.map(() => '(?, ?, ?, ?)').join(', ');
  const params = services.flatMap((s) => [appointmentId, s.id, s.price, s.duration_minutes]);
  await query(
    `INSERT INTO appointment_services (appointment_id, service_id, price, duration_minutes)
     VALUES ${placeholders}`,
    params,
    conn
  );
};

const updateSlot = (id, { barberId, startAt, endAt }, conn) =>
  query('UPDATE appointments SET barber_id = ?, start_at = ?, end_at = ? WHERE id = ?', [barberId, startAt, endAt, id], conn);

const updateStatus = (id, status, cancelReason, conn) =>
  query('UPDATE appointments SET status = ?, cancel_reason = ? WHERE id = ?', [status, cancelReason, id], conn);

module.exports = {
  toPublicAppointment,
  findAll,
  count,
  findByIdInShop,
  lockByIdInShop,
  findServicesForAppointments,
  findAppointmentServiceRows,
  findClientForBooking,
  findServicesForBooking,
  findScheduleBlocks,
  findOverlap,
  findBusySlots,
  create,
  insertServices,
  updateSlot,
  updateStatus,
};