const { query, queryOne } = require('../config/db');

const listForUser = async ({ barbershopId, userId, limit }) => {
  const [rows, unread] = await Promise.all([
    query(
      `SELECT id, type, title, message, appointment_id, created_at, read_at
         FROM notifications
        WHERE barbershop_id = ? AND user_id = ?
        ORDER BY created_at DESC, id DESC
        LIMIT ?`,
      [barbershopId, userId, String(limit)]
    ),
    queryOne(
      `SELECT COUNT(*) AS total
         FROM notifications
        WHERE barbershop_id = ? AND user_id = ? AND read_at IS NULL`,
      [barbershopId, userId]
    ),
  ]);

  return {
    items: rows.map((row) => ({
      id: row.id,
      type: row.type,
      title: row.title,
      message: row.message,
      appointmentId: row.appointment_id,
      createdAt: row.created_at,
      readAt: row.read_at,
    })),
    unreadCount: Number(unread.total),
  };
};

const createForUsers = (notification, userIds, conn) => {
  if (userIds.length === 0) return Promise.resolve();

  const values = userIds.map(() => '(?, ?, ?, ?, ?, ?)').join(', ');
  const params = userIds.flatMap((userId) => [
    notification.barbershopId,
    userId,
    notification.type,
    notification.title,
    notification.message,
    notification.appointmentId ?? null,
  ]);

  return query(
    `INSERT INTO notifications
       (barbershop_id, user_id, type, title, message, appointment_id)
     VALUES ${values}`,
    params,
    conn
  );
};

const createForActiveAdmins = ({ title, message }, conn) =>
  query(
    `INSERT INTO notifications
       (barbershop_id, user_id, type, title, message)
     SELECT u.barbershop_id, u.id, 'announcement', ?, ?
       FROM users u
       JOIN barbershops s ON s.id = u.barbershop_id
      WHERE u.role = 'admin' AND u.is_active = 1 AND s.is_active = 1`,
    [title, message],
    conn
  );

const markRead = (id, barbershopId, userId) =>
  query(
    `UPDATE notifications
        SET read_at = COALESCE(read_at, NOW())
      WHERE id = ? AND barbershop_id = ? AND user_id = ?`,
    [id, barbershopId, userId]
  );

const markAllRead = (barbershopId, userId) =>
  query(
    `UPDATE notifications
        SET read_at = NOW()
      WHERE barbershop_id = ? AND user_id = ? AND read_at IS NULL`,
    [barbershopId, userId]
  );

module.exports = {
  listForUser,
  createForUsers,
  createForActiveAdmins,
  markRead,
  markAllRead,
};
