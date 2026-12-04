/**
 * Formato uniforme de respuestas exitosas:
 * { success: true, data: ..., meta?: ... }
 */
const success = (res, data = null, statusCode = 200, meta = null) =>
  res.status(statusCode).json({
    success: true,
    data,
    ...(meta && { meta }),
  });

const created = (res, data = null) => success(res, data, 201);

module.exports = { success, created };