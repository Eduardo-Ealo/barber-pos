/**
 * Envuelve un controller async para que cualquier error llegue al errorHandler
 * sin necesidad de try/catch en cada función.
 */
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

module.exports = asyncHandler;