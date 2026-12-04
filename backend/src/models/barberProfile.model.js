const { queryOne } = require('../config/db');

/** ¿Este usuario ya tiene ficha de barbero? (barbers.user_id es único). */
const findByUserId = (userId, conn) =>
  queryOne('SELECT id FROM barbers WHERE user_id = ? LIMIT 1', [userId], conn);

module.exports = { findByUserId };