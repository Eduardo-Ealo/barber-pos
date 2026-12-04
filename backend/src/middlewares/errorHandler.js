const AppError = require('../utils/AppError');
const env = require('../config/env');

// Traduce errores conocidos de librerías/MySQL a errores de la aplicación.
const normalizeError = (err) => {
  if (err instanceof AppError) return err;

  // JSON mal formado en el body
  if (err.type === 'entity.parse.failed') {
    return AppError.badRequest('El cuerpo de la petición no es un JSON válido');
  }
  if (err.type === 'entity.too.large') {
    return new AppError('El cuerpo de la petición es demasiado grande', 413);
  }

  // Errores de MySQL más comunes
  switch (err.code) {
    case 'ER_DUP_ENTRY':
      return AppError.conflict('Ya existe un registro con esos datos');
    case 'ER_NO_REFERENCED_ROW_2':
      return AppError.badRequest('Se hace referencia a un registro que no existe');
    case 'ER_ROW_IS_REFERENCED_2':
      return AppError.conflict('No se puede eliminar: tiene registros relacionados');
    // Deadlock que sobrevivió a los reintentos de withTransaction, o espera de bloqueo agotada.
    // No es un bug del usuario ni del sistema: la operación completa se revirtió y se puede repetir.
    case 'ER_LOCK_DEADLOCK':
    case 'ER_LOCK_WAIT_TIMEOUT':
      return new AppError('El sistema está ocupado con otras operaciones. Intenta de nuevo en unos segundos', 503);
    default:
      return err;
  }
};

// Los 4 parámetros son obligatorios: así Express lo reconoce como manejador de errores.
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  const error = normalizeError(err);
  const statusCode = error.statusCode || 500;

  // Los errores 5xx son bugs o fallos de infraestructura: se registran completos.
  if (statusCode >= 500) {
    console.error('💥 Error interno:', err);
  }

  res.status(statusCode).json({
    success: false,
    // Nunca exponemos detalles internos al cliente.
    message: error.isOperational ? error.message : 'Error interno del servidor',
    ...(error.errors && { errors: error.errors }),
    ...(!env.isProduction && statusCode >= 500 && { stack: err.stack }),
  });
};

module.exports = errorHandler;