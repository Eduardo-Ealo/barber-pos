const jwt = require('jsonwebtoken');
const env = require('../config/env');
const AppError = require('./AppError');

/**
 * El token lleva solo el id del usuario ("sub") y su versión de sesión ("tv").
 * Rol y barbería se leen de la base de datos en cada petición, así un cambio de rol o una
 * desactivación aplican de inmediato. La versión permite además invalidar los tokens ya emitidos:
 * si el número del usuario en la base cambia, los tokens con el número anterior dejan de servir.
 */
const signToken = (userId, tokenVersion = 0) =>
  jwt.sign({ sub: String(userId), tv: tokenVersion }, env.jwt.secret, {
    algorithm: 'HS256',
    expiresIn: env.jwt.expiresIn,
  });

const verifyToken = (token) => {
  try {
    // Fijar el algoritmo evita ataques de "confusión de algoritmo".
    return jwt.verify(token, env.jwt.secret, { algorithms: ['HS256'] });
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw AppError.unauthorized('La sesión expiró, inicia sesión de nuevo');
    }
    throw AppError.unauthorized('Token inválido');
  }
};

module.exports = { signToken, verifyToken };