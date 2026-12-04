const AppError = require('../utils/AppError');

// Se ejecuta cuando ninguna ruta coincidió.
const notFound = (req, res, next) => {
  next(AppError.notFound(`Ruta no encontrada: ${req.method} ${req.originalUrl}`));
};

module.exports = notFound;