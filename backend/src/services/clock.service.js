const barbershopModel = require('../models/barbershop.model');
const { nowInZone } = require('../utils/datetime');

const DEFAULT_TIMEZONE = 'America/Bogota';

/**
 * "Ahora" en la zona horaria de la barbería, como 'YYYY-MM-DD HH:mm'.
 * IMPORTANTE: usa el pool, no una transacción. Llámala ANTES de abrir la transacción
 * (una transacción debe usar UNA sola conexión; ver "Buenas prácticas").
 */
const getShopNow = async (barbershopId) => {
  const timezone = (await barbershopModel.findTimezone(barbershopId)) || DEFAULT_TIMEZONE;
  return nowInZone(timezone);
};

module.exports = { getShopNow };