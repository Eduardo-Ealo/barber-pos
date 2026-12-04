const AppError = require('../utils/AppError');
const env = require('../config/env');
const barbershopModel = require('../models/barbershop.model');
const publicModel = require('../models/publicBooking.model');

const toPublicSettings = (shop, bookableServicesCount) => ({
  slug: shop.slug,
  enabled: Boolean(shop.booking_enabled),
  maxDaysAhead: shop.booking_max_days_ahead,
  minLeadMinutes: shop.booking_min_lead_minutes,
  publicUrl: `${env.publicAppUrl}/reservar/${shop.slug}`,
  // Servicios que un cliente podría reservar hoy: activos y realizados por un barbero activo con horario.
  bookableServicesCount,
});

const getBooking = async (barbershopId) => {
  const shop = await barbershopModel.findBookingSettings(barbershopId);
  const bookable = await publicModel.findBookableServices(barbershopId);
  return toPublicSettings(shop, bookable.length);
};

const updateBooking = async (barbershopId, changes) => {
  if (changes.slug !== undefined && (await barbershopModel.slugExists(changes.slug, barbershopId))) {
    throw AppError.conflict('Ese enlace ya lo usa otra barbería. Elige otro');
  }

  try {
    await barbershopModel.updateBookingSettings(barbershopId, changes);
  } catch (err) {
    // Dos cambios simultáneos al mismo enlace: el índice único de la BD es la última barrera.
    if (err.code === 'ER_DUP_ENTRY') throw AppError.conflict('Ese enlace ya lo usa otra barbería. Elige otro');
    throw err;
  }

  return getBooking(barbershopId);
};

module.exports = { getBooking, updateBooking };