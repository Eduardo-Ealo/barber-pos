const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');
const { verifyToken } = require('../utils/token');
const userModel = require('../models/user.model');
const subscriptionModel = require('../models/subscription.model');

/**
 * 1. Lee "Authorization: Bearer <token>"
 * 2. Verifica la firma y la expiración
 * 3. Carga el usuario desde la BD (la BD manda, no el token)
 * 4. Comprueba que la versión de sesión del token sea la vigente
 * 5. Deja el resultado en req.user
 *
 * A partir de aquí, el barbershop_id para TODAS las consultas sale de
 * req.user.barbershopId, nunca del body ni de la URL.
 */
const authenticate = asyncHandler(async (req, res, next) => {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw AppError.unauthorized('Falta el token de autenticación');
  }

  const payload = verifyToken(token);
  const row = await userModel.findAuthContextById(Number(payload.sub));

  if (
    !row ||
    !row.is_active ||
    (row.role === 'superadmin' ? row.barbershop_id !== null : !row.shop_active || row.barbershop_id === null)
  ) {
    throw AppError.unauthorized('Usuario inexistente o desactivado');
  }

  // Los tokens emitidos antes de la migración 005 no traen "tv": cuentan como versión 0.
  if (Number(payload.tv ?? 0) !== row.token_version) {
    throw AppError.unauthorized('Tu sesión ya no es válida. Inicia sesión de nuevo');
  }

  req.user = userModel.toAuthUser(row);

  const isSuperadminEndpoint =
    /^\/api\/v1\/(?:superadmin(?:\/|$)|auth\/(?:me|change-password|presence\/heartbeat)(?:\?|$))/.test(
      req.originalUrl
    );
  if (req.user.role === 'superadmin' && !isSuperadminEndpoint) {
    throw AppError.forbidden();
  }

  const isReadOnly = ['GET', 'HEAD', 'OPTIONS'].includes(req.method);
  const isPasswordChange = req.method === 'POST' && /\/auth\/change-password(?:\?|$)/.test(req.originalUrl);
  const isPaymentRequestSubmission =
    req.method === 'POST' && /^\/api\/v1\/billing\/payment-requests(?:\?|$)/.test(req.originalUrl);
  const isPresenceHeartbeat =
    req.method === 'POST' && /^\/api\/v1\/auth\/presence\/heartbeat(?:\?|$)/.test(req.originalUrl);
  if (
    req.user.role !== 'superadmin' &&
    !isReadOnly &&
    !isPasswordChange &&
    !isPaymentRequestSubmission &&
    !isPresenceHeartbeat &&
    !(await subscriptionModel.hasOperationalAccess(req.user.barbershopId))
  ) {
    throw new AppError(
      'La suscripción de la barbería no está activa. Puedes consultar la plataforma, pero no crear ni guardar cambios. Contacta al administrador de Barber POS para pagar o renovar el plan y espera a que active la suscripción',
      402
    );
  }

  next();
});

module.exports = authenticate;