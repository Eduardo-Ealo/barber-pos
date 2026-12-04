const { query, queryOne, withTransaction } = require('../config/db');

const upsertActive = async ({ key, severity, title, message }) => {
  try {
    return await withTransaction(async (conn) => {
      const current = await queryOne(
        `SELECT id, last_email_attempt_at,
                (last_email_attempt_at IS NULL OR last_email_attempt_at <= DATE_SUB(NOW(), INTERVAL 1 HOUR)) AS email_due
           FROM system_alerts
          WHERE active_key = ?
          FOR UPDATE`,
        [key],
        conn
      );

      if (current) {
        await query(
          `UPDATE system_alerts
              SET severity = ?, title = ?, message = ?, last_seen_at = NOW(),
                  occurrence_count = occurrence_count + 1
            WHERE id = ?`,
          [severity, title, message, current.id],
          conn
        );
        return { id: Number(current.id), shouldEmail: Boolean(current.email_due) };
      }

      const result = await query(
        `INSERT INTO system_alerts
           (alert_key, active_key, severity, title, message)
         VALUES (?, ?, ?, ?, ?)`,
        [key, key, severity, title, message],
        conn
      );
      return { id: Number(result.insertId), shouldEmail: true };
    });
  } catch (error) {
    if (error.code !== 'ER_DUP_ENTRY') throw error;
    return upsertActive({ key, severity, title, message });
  }
};

const markEmailed = (id) =>
  query('UPDATE system_alerts SET last_emailed_at = NOW() WHERE id = ?', [id]);

const markEmailAttempted = (id) =>
  query('UPDATE system_alerts SET last_email_attempt_at = NOW() WHERE id = ?', [id]);

const resolveInactive = (activeKeys) => {
  if (!activeKeys.length) {
    return query(
      `UPDATE system_alerts
          SET active_key = NULL, resolved_at = NOW()
        WHERE active_key IS NOT NULL AND resolved_at IS NULL`
    );
  }
  const placeholders = activeKeys.map(() => '?').join(', ');
  return query(
    `UPDATE system_alerts
        SET active_key = NULL, resolved_at = NOW()
      WHERE active_key IS NOT NULL AND resolved_at IS NULL
        AND active_key NOT IN (${placeholders})`,
    activeKeys
  );
};

const listRecent = () =>
  query(
    `SELECT id, alert_key AS alertKey, severity, title, message,
            first_seen_at AS firstSeenAt, last_seen_at AS lastSeenAt,
            occurrence_count AS occurrenceCount, resolved_at AS resolvedAt
       FROM system_alerts
      WHERE resolved_at IS NULL
         OR first_seen_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
      ORDER BY resolved_at IS NULL DESC, last_seen_at DESC, id DESC
      LIMIT 50`
  ).then((rows) =>
    rows.map((row) => ({
      ...row,
      id: Number(row.id),
      occurrenceCount: Number(row.occurrenceCount),
      status: row.resolvedAt ? 'resolved' : 'active',
    }))
  );

const findActiveSuperadminEmails = () =>
  query(
    `SELECT email
       FROM users
      WHERE role = 'superadmin' AND is_active = 1
      ORDER BY id ASC`
  ).then((rows) => rows.map((row) => row.email));

module.exports = {
  upsertActive,
  markEmailed,
  markEmailAttempted,
  resolveInactive,
  listRecent,
  findActiveSuperadminEmails,
};
