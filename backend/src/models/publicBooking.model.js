const { query, queryOne } = require('../config/db');

/**
 * Servicios que un cliente PUEDE reservar hoy: activos y realizados por al menos un barbero
 * activo que tenga horario. Así la página nunca ofrece algo que no se puede agendar.
 */
const findBookableServices = (barbershopId) =>
  query(
    `SELECT s.id, s.name, s.description, s.duration_minutes, s.price, c.name AS category_name
       FROM services s
       LEFT JOIN service_categories c ON c.id = s.category_id
      WHERE s.barbershop_id = ? AND s.is_active = 1
        AND EXISTS (
          SELECT 1
            FROM barber_services bs
            JOIN barbers b ON b.id = bs.barber_id
           WHERE bs.service_id = s.id AND b.is_active = 1
             AND EXISTS (SELECT 1 FROM barber_schedules sc WHERE sc.barber_id = b.id)
        )
      ORDER BY (c.name IS NULL), c.name ASC, s.name ASC`,
    [barbershopId]
  );

/** Barberos activos, con horario, que realizan TODOS los servicios pedidos. */
const findEligibleBarbers = (barbershopId, serviceIds, conn) => {
  const placeholders = serviceIds.map(() => '?').join(', '); // solo "?", nunca valores
  return query(
    `SELECT b.id, b.name
       FROM barbers b
      WHERE b.barbershop_id = ? AND b.is_active = 1
        AND EXISTS (SELECT 1 FROM barber_schedules sc WHERE sc.barber_id = b.id)
        AND (SELECT COUNT(DISTINCT bs.service_id)
               FROM barber_services bs
              WHERE bs.barber_id = b.id AND bs.service_id IN (${placeholders})) = ?
      ORDER BY b.name ASC`,
    [barbershopId, ...serviceIds, serviceIds.length],
    conn
  );
};

/** Citas que ya tiene cada barbero ese día (para repartir la carga con "cualquiera disponible"). */
const countBarberLoad = async (barberIds, dayStart, nextDayStart) => {
  if (barberIds.length === 0) return new Map();

  const placeholders = barberIds.map(() => '?').join(', ');
  const rows = await query(
    `SELECT barber_id, COUNT(*) AS total
       FROM appointments
      WHERE barber_id IN (${placeholders})
        AND status IN ('pending', 'confirmed', 'completed')
        AND start_at >= ? AND start_at < ?
      GROUP BY barber_id`,
    [...barberIds, dayStart, nextDayStart]
  );
  return new Map(rows.map((row) => [row.barber_id, row.total]));
};

/** Bloquea al cliente de este teléfono (FOR UPDATE): dos reservas simultáneas del mismo número se ordenan. */
const lockClientByPhone = (barbershopId, phone, conn) =>
  queryOne(
    'SELECT id, is_active FROM clients WHERE barbershop_id = ? AND phone = ? FOR UPDATE',
    [barbershopId, phone],
    conn
  );

const createClient = async ({ barbershopId, name, phone, consentAt }, conn) => {
  const result = await query(
    'INSERT INTO clients (barbershop_id, name, phone, data_consent_at) VALUES (?, ?, ?, ?)',
    [barbershopId, name, phone, consentAt],
    conn
  );
  return result.insertId;
};

/** Registra la autorización de datos solo si el cliente aún no la tenía (no pisa la fecha original). */
const setConsentIfMissing = (clientId, consentAt, conn) =>
  query('UPDATE clients SET data_consent_at = ? WHERE id = ? AND data_consent_at IS NULL', [consentAt, clientId], conn);

const countOpenFutureAppointments = async (clientId, now, conn) => {
  const row = await queryOne(
    `SELECT COUNT(*) AS total
       FROM appointments
      WHERE client_id = ? AND status IN ('pending', 'confirmed') AND start_at >= ?`,
    [clientId, now],
    conn
  );
  return row.total;
};

/** Reservas en línea (sin usuario que las cree) registradas desde `since`. */
const countOnlineBookingsSince = async (barbershopId, since) => {
  const row = await queryOne(
    'SELECT COUNT(*) AS total FROM appointments WHERE barbershop_id = ? AND created_by IS NULL AND created_at >= ?',
    [barbershopId, since]
  );
  return row.total;
};

module.exports = {
  findBookableServices,
  findEligibleBarbers,
  countBarberLoad,
  lockClientByPhone,
  createClient,
  setConsentIfMissing,
  countOpenFutureAppointments,
  countOnlineBookingsSince,
};