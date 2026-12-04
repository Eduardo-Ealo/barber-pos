const { query, queryOne, withTransaction } = require('../config/db');

const findUsableByHash = (tokenHash) =>
  queryOne(
    `SELECT id, user_id
       FROM password_reset_tokens
      WHERE token_hash = ? AND used_at IS NULL AND expires_at > NOW()
      LIMIT 1`,
    [tokenHash]
  );

const createForUser = (userId, tokenHash) =>
  withTransaction(async (conn) => {
    const user = await queryOne(
      `SELECT u.id
         FROM users u
         LEFT JOIN barbershops s ON s.id = u.barbershop_id
        WHERE u.id = ? AND u.is_active = 1
          AND (u.role = 'superadmin' OR s.is_active = 1)
        FOR UPDATE`,
      [userId],
      conn
    );
    if (!user) return false;

    const recentToken = await queryOne(
      `SELECT id
         FROM password_reset_tokens
        WHERE user_id = ? AND created_at >= DATE_SUB(NOW(), INTERVAL 1 MINUTE)
        LIMIT 1`,
      [userId],
      conn
    );
    if (recentToken) return false;

    await query('DELETE FROM password_reset_tokens WHERE user_id = ?', [userId], conn);
    await query(
      `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
       VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 15 MINUTE))`,
      [userId, tokenHash],
      conn
    );
    return true;
  });

const deleteByHash = (tokenHash) =>
  query('DELETE FROM password_reset_tokens WHERE token_hash = ?', [tokenHash]);

const lockUsableByHash = (tokenHash, conn) =>
  queryOne(
    `SELECT id, user_id
       FROM password_reset_tokens
      WHERE token_hash = ? AND used_at IS NULL AND expires_at > NOW()
      FOR UPDATE`,
    [tokenHash],
    conn
  );

const markUsed = (id, conn) =>
  query('UPDATE password_reset_tokens SET used_at = NOW() WHERE id = ?', [id], conn);

module.exports = { findUsableByHash, createForUser, deleteByHash, lockUsableByHash, markUsed };
