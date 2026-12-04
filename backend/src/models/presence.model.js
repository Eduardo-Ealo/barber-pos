const { query, queryOne } = require('../config/db');
const { escapeLike } = require('../utils/sql');

const ONLINE_FILTER = `p.last_seen_at >= DATE_SUB(NOW(), INTERVAL 2 MINUTE)
  AND u.is_active = 1
  AND (u.role = 'superadmin' OR s.is_active = 1)`;

const buildSearch = (search) => {
  if (!search) return { sql: '', params: [] };
  const term = `%${escapeLike(search)}%`;
  return {
    sql: " AND (u.name LIKE ? ESCAPE '!' OR s.name LIKE ? ESCAPE '!' OR u.role LIKE ? ESCAPE '!')",
    params: [term, term, term],
  };
};

const recordHeartbeat = (userId) =>
  query(
    `INSERT INTO user_presence (user_id, last_seen_at)
     VALUES (?, NOW())
     ON DUPLICATE KEY UPDATE last_seen_at = NOW()`,
    [userId]
  );

const SELECT_COLUMNS = `
  SELECT u.id, u.name, u.role, s.id AS barbershop_id, s.name AS barbershop_name,
         p.last_seen_at
    FROM user_presence p
    JOIN users u ON u.id = p.user_id
    LEFT JOIN barbershops s ON s.id = u.barbershop_id`;

const findOnlineUsers = ({ search, limit, offset }) => {
  const searchFilter = buildSearch(search);
  return query(
    `${SELECT_COLUMNS}
      WHERE ${ONLINE_FILTER}${searchFilter.sql}
      ORDER BY p.last_seen_at DESC, u.name ASC
      LIMIT ? OFFSET ?`,
    [...searchFilter.params, String(limit), String(offset)]
  );
};

const countOnlineUsers = async (search) => {
  const searchFilter = buildSearch(search);
  const row = await queryOne(
    `SELECT COUNT(*) AS total
       FROM user_presence p
       JOIN users u ON u.id = p.user_id
       LEFT JOIN barbershops s ON s.id = u.barbershop_id
      WHERE ${ONLINE_FILTER}${searchFilter.sql}`,
    searchFilter.params
  );
  return Number(row.total);
};

const countAllOnlineUsers = async () => {
  const row = await queryOne(
    `SELECT COUNT(*) AS total
       FROM user_presence p
       JOIN users u ON u.id = p.user_id
       LEFT JOIN barbershops s ON s.id = u.barbershop_id
      WHERE ${ONLINE_FILTER}`
  );
  return Number(row.total);
};

const terminateOnlineUser = (userId) =>
  query(
    `UPDATE users u
     JOIN user_presence p ON p.user_id = u.id
     LEFT JOIN barbershops s ON s.id = u.barbershop_id
        SET u.token_version = u.token_version + 1,
            p.last_seen_at = DATE_SUB(NOW(), INTERVAL 3 MINUTE)
      WHERE u.id = ?
        AND ${ONLINE_FILTER}`,
    [userId]
  );

const toPublicOnlineUser = (row) => ({
  id: row.id,
  name: row.name,
  role: row.role,
  barbershop: row.barbershop_id
    ? { id: row.barbershop_id, name: row.barbershop_name }
    : null,
  lastSeenAt: row.last_seen_at,
});

module.exports = {
  recordHeartbeat,
  findOnlineUsers,
  countOnlineUsers,
  countAllOnlineUsers,
  terminateOnlineUser,
  toPublicOnlineUser,
};
