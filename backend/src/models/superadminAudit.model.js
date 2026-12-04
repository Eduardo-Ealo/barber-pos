const { query, queryOne } = require('../config/db');
const { escapeLike } = require('../utils/sql');

const insert = async (
  {
    actorId,
    actorName,
    action,
    entityType,
    entityId = null,
    entityLabel,
    barbershopId = null,
    barbershopName = null,
    details = {},
  },
  conn
) =>
  query(
    `INSERT INTO superadmin_audit_log
       (actor_user_id, actor_name, action, entity_type, entity_id, entity_label,
        barbershop_id, barbershop_name, details)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      actorId ?? null,
      actorName,
      action,
      entityType,
      entityId,
      entityLabel,
      barbershopId,
      barbershopName,
      JSON.stringify(details),
    ],
    conn
  );

const list = async ({ limit, offset, search, action }) => {
  const where = [];
  const params = [];
  if (search) {
    const term = `%${escapeLike(search)}%`;
    where.push(
      "(actor_name LIKE ? ESCAPE '!' OR entity_label LIKE ? ESCAPE '!' OR barbershop_name LIKE ? ESCAPE '!' OR action LIKE ? ESCAPE '!')"
    );
    params.push(term, term, term, term);
  }
  if (action) {
    where.push('action = ?');
    params.push(action);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [items, count] = await Promise.all([
    query(
      `SELECT id, actor_user_id, actor_name, action, entity_type, entity_id,
              entity_label, barbershop_id, barbershop_name, details, created_at
         FROM superadmin_audit_log
         ${whereSql}
        ORDER BY created_at DESC, id DESC
        LIMIT ? OFFSET ?`,
      [...params, String(limit), String(offset)]
    ),
    queryOne(`SELECT COUNT(*) AS total FROM superadmin_audit_log ${whereSql}`, params),
  ]);
  return {
    items: items.map((item) => ({
      ...item,
      id: Number(item.id),
      details: typeof item.details === 'string' ? JSON.parse(item.details) : item.details,
    })),
    total: Number(count.total),
  };
};

module.exports = { insert, list };
