const AppError = require('../utils/AppError');

/**
 * Valida req[source] contra un esquema zod.
 * - Si falla: 400 con la lista de campos inválidos.
 * - Si pasa: reemplaza los datos por la versión limpia (sin campos desconocidos),
 *   lo que evita que alguien "cuele" campos que no esperábamos.
 */
const validate =
  (schema, source = 'body') =>
  (req, res, next) => {
    // ?? {} : en Express 5 req.body es undefined si no se envió cuerpo.
    const result = schema.safeParse(req[source] ?? {});

    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      return next(AppError.badRequest('Datos inválidos', errors));
    }

    if (source === 'body') {
      req.body = result.data;
    } else {
      // req.query es de solo lectura en Express 5; defineProperty funciona en 4 y 5.
      Object.defineProperty(req, source, {
        value: result.data,
        writable: true,
        configurable: true,
        enumerable: true,
      });
    }
    next();
  };

module.exports = validate;