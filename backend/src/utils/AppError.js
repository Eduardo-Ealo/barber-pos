/**
 * Error "esperado" de la aplicación (validación, permisos, no encontrado...).
 * El errorHandler lo convierte en una respuesta JSON limpia.
 */
class AppError extends Error {
  constructor(message, statusCode = 500, errors = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.errors = errors; // detalle opcional (ej. campos inválidos)
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message = 'Petición inválida', errors = null) {
    return new AppError(message, 400, errors);
  }

  static unauthorized(message = 'No autenticado') {
    return new AppError(message, 401);
  }

  static forbidden(message = 'No tienes permiso para esta acción') {
    return new AppError(message, 403);
  }

  static notFound(message = 'Recurso no encontrado') {
    return new AppError(message, 404);
  }

  static conflict(message = 'Conflicto con el estado actual del recurso') {
    return new AppError(message, 409);
  }
}

module.exports = AppError;