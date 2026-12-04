const { query, queryOne } = require('../config/db');

const create = async ({ name, slug, phone, address }, conn) => {
  const result = await query(
    'INSERT INTO barbershops (name, slug, phone, address) VALUES (?, ?, ?, ?)',
    [name, slug, phone || null, address || null],
    conn
  );
  return result.insertId;
};

/** Zona horaria de la barbería (la agenda necesita saber qué hora es "ahora" allá). */
const findTimezone = async (id) => {
  const row = await queryOne('SELECT timezone FROM barbershops WHERE id = ?', [id]);
  return row ? row.timezone : null;
};

/** ¿Otra barbería ya usa este enlace? excludeId: al editar, la propia barbería no cuenta. */
const slugExists = async (slug, excludeId = null) => {
  const row = await queryOne('SELECT 1 AS found FROM barbershops WHERE slug = ? AND id <> ? LIMIT 1', [
    slug,
    excludeId ?? 0,
  ]);
  return Boolean(row);
};

const BOOKING_COLUMNS = `
  SELECT id, name, slug, phone, address, is_active,
         booking_enabled, booking_max_days_ahead, booking_min_lead_minutes
    FROM barbershops`;

const findBySlug = (slug) => queryOne(`${BOOKING_COLUMNS} WHERE slug = ? LIMIT 1`, [slug]);

const findBookingSettings = (id) => queryOne(`${BOOKING_COLUMNS} WHERE id = ? LIMIT 1`, [id]);

// Lista blanca: solo estas claves pueden llegar a un UPDATE, y las columnas las fijamos nosotros.
const BOOKING_UPDATABLE = {
  slug: 'slug',
  enabled: 'booking_enabled',
  maxDaysAhead: 'booking_max_days_ahead',
  minLeadMinutes: 'booking_min_lead_minutes',
};

const updateBookingSettings = async (id, fields) => {
  const sets = [];
  const params = [];

  for (const [key, column] of Object.entries(BOOKING_UPDATABLE)) {
    if (fields[key] !== undefined) {
      sets.push(`${column} = ?`);
      params.push(key === 'enabled' ? (fields[key] ? 1 : 0) : fields[key]);
    }
  }
  if (sets.length === 0) return;

  params.push(id);
  await query(`UPDATE barbershops SET ${sets.join(', ')} WHERE id = ?`, params);
};

module.exports = {
  create,
  findTimezone,
  slugExists,
  findBySlug,
  findBookingSettings,
  updateBookingSettings,
};