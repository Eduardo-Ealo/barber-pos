const AppError = require('../utils/AppError');
const { addDays, addMinutes } = require('../utils/datetime');
const { toCents, fromCents } = require('../utils/money');
const { withTransaction } = require('../config/db');
const barbershopModel = require('../models/barbershop.model');
const appointmentModel = require('../models/appointment.model');
const publicModel = require('../models/publicBooking.model');
const appointmentService = require('./appointment.service');
const notificationService = require('./notification.service');
const subscriptionModel = require('../models/subscription.model');
const { getShopNow } = require('./clock.service');

const PUBLIC_SLOT_STEP = 30; // horarios cada 30 minutos: más fáciles de leer en un celular
const MAX_OPEN_APPOINTMENTS_PER_CLIENT = 3;
const MAX_ONLINE_BOOKINGS_PER_DAY = 100;
const ONLINE_NOTE_PREFIX = 'Reserva en línea';

// Mensajes GENÉRICOS a propósito: nunca dicen si un teléfono ya existe, cuántas citas tiene
// alguien ni a qué hora está ocupado otro cliente.
const SLOT_TAKEN_MESSAGE = 'Ese horario acaba de ocuparse. Elige otro, por favor';
const CANNOT_BOOK_MESSAGE = 'No pudimos registrar tu reserva por internet. Por favor llama a la barbería';

/** Una barbería inexistente, desactivada o sin reserva en línea responde IGUAL (404): no se revela cuál. */
const resolveShop = async (slug) => {
  const shop = await barbershopModel.findBySlug(slug);
  if (
    !shop ||
    !shop.is_active ||
    !shop.booking_enabled ||
    !(await subscriptionModel.hasOperationalAccess(shop.id))
  ) {
    throw AppError.notFound('Esta barbería no tiene reservas en línea disponibles');
  }
  return shop;
};

/** Ventana de reserva en la hora de la barbería. `earliest` ya incluye la anticipación mínima. */
const getWindow = async (shop) => {
  const now = await getShopNow(shop.id);
  const today = now.slice(0, 10);
  return {
    now,
    today,
    maxDate: addDays(today, shop.booking_max_days_ahead),
    earliest: addMinutes(now, shop.booking_min_lead_minutes),
  };
};

/** Los servicios deben existir en ESTA barbería y estar activos. Devuelve sus filas. */
const assertServicesBookable = async (shop, serviceIds) => {
  const rows = await appointmentModel.findServicesForBooking(shop.id, serviceIds);
  if (rows.length !== serviceIds.length || rows.some((row) => !row.is_active)) {
    throw AppError.badRequest('Uno o más servicios ya no están disponibles. Elige de nuevo');
  }
  return rows;
};

// ---------------------------------------------------------------------
// Consultas públicas (solo se expone lo mínimo necesario)
// ---------------------------------------------------------------------

const getInfo = async (slug) => {
  const shop = await resolveShop(slug);
  const { today, maxDate } = await getWindow(shop);

  return {
    name: shop.name,
    phone: shop.phone,
    address: shop.address,
    today,
    maxDate,
    maxDaysAhead: shop.booking_max_days_ahead,
    minLeadMinutes: shop.booking_min_lead_minutes,
  };
};

const getServices = async (slug) => {
  const shop = await resolveShop(slug);
  const rows = await publicModel.findBookableServices(shop.id);

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    durationMinutes: row.duration_minutes,
    price: row.price,
    categoryName: row.category_name ?? null,
  }));
};

const getBarbers = async (slug, serviceIds) => {
  const shop = await resolveShop(slug);
  await assertServicesBookable(shop, serviceIds);

  // Solo id y nombre: nada de teléfono, comisión ni correo.
  const barbers = await publicModel.findEligibleBarbers(shop.id, serviceIds);
  return barbers.map((barber) => ({ id: barber.id, name: barber.name }));
};

/**
 * Horarios libres. Sin `barberId` ("cualquiera disponible") se unen los de todos los barberos
 * elegibles. Es una consulta, NO una reserva: al reservar se vuelve a validar todo.
 */
const getAvailability = async (slug, { serviceIds, date, barberId }) => {
  const shop = await resolveShop(slug);
  const { today, maxDate, earliest } = await getWindow(shop);

  if (date < today || date > maxDate) {
    throw AppError.badRequest(`Elige una fecha entre hoy y ${maxDate}`);
  }

  const services = await assertServicesBookable(shop, serviceIds);
  const durationMinutes = services.reduce((sum, service) => sum + service.duration_minutes, 0);

  const barberIds = barberId
    ? [barberId]
    : (await publicModel.findEligibleBarbers(shop.id, serviceIds)).map((barber) => barber.id);

  const actor = { barbershopId: shop.id };
  const results = await Promise.all(
    barberIds.map((id) =>
      appointmentService.getAvailability(actor, { barberId: id, date, serviceIds, step: PUBLIC_SLOT_STEP })
    )
  );

  const byStart = new Map();
  results.forEach((result) =>
    result.slots.forEach((slot) => {
      // Se respeta la anticipación mínima: no se ofrecen horarios "para dentro de 5 minutos".
      if (slot.startAt >= earliest && !byStart.has(slot.startAt)) byStart.set(slot.startAt, slot);
    })
  );

  const slots = [...byStart.values()].sort((a, b) => a.startAt.localeCompare(b.startAt));
  return { date, durationMinutes, slots };
};

// ---------------------------------------------------------------------
// Reservar
// ---------------------------------------------------------------------

/**
 * Cliente de la reserva: el que ya tiene ese teléfono o uno nuevo. Se ejecuta DENTRO de la
 * transacción de la cita (después de bloquear al barbero): si la reserva falla, el cliente
 * nuevo también se revierte y no quedan clientes sueltos.
 */
const resolveClient = async (conn, shop, input, now) => {
  const consentAt = `${now}:00`;
  let client = await publicModel.lockClientByPhone(shop.id, input.phone, conn);

  if (!client) {
    try {
      const id = await publicModel.createClient(
        { barbershopId: shop.id, name: input.name, phone: input.phone, consentAt },
        conn
      );
      client = { id, is_active: 1 };
    } catch (err) {
      if (err.code !== 'ER_DUP_ENTRY') throw err;
      // Otra reserva creó a este mismo cliente un instante antes: se usa ese.
      client = await publicModel.lockClientByPhone(shop.id, input.phone, conn);
    }
  }
  // Si el cliente ya existía, se conserva su nombre: quien reserva no puede cambiar datos de una ficha.

  if (!client || !client.is_active) throw AppError.badRequest(CANNOT_BOOK_MESSAGE);

  const open = await publicModel.countOpenFutureAppointments(client.id, consentAt, conn);
  if (open >= MAX_OPEN_APPOINTMENTS_PER_CLIENT) throw AppError.badRequest(CANNOT_BOOK_MESSAGE);

  await publicModel.setConsentIfMissing(client.id, consentAt, conn);
  return client.id;
};

const book = async (slug, input) => {
  const shop = await resolveShop(slug);

  // Trampa para bots: se responde "bien" para que no sepan que fueron descubiertos, pero no se crea nada.
  if (input.fax) return { ignored: true };

  const { now, earliest, maxDate } = await getWindow(shop);

  if (input.startAt < earliest) {
    throw AppError.badRequest(
      `Reserva con al menos ${shop.booking_min_lead_minutes} minutos de anticipación. Elige otro horario`
    );
  }
  if (input.startAt.slice(0, 10) > maxDate) {
    throw AppError.badRequest(`Solo se puede reservar hasta ${shop.booking_max_days_ahead} días hacia adelante`);
  }

  await assertServicesBookable(shop, input.serviceIds);

  // Tope diario de reservas en línea de la barbería: frena una inundación de reservas falsas.
  const sinceMidnight = `${now.slice(0, 10)} 00:00:00`;
  if ((await publicModel.countOnlineBookingsSince(shop.id, sinceMidnight)) >= MAX_ONLINE_BOOKINGS_PER_DAY) {
    throw new AppError('Hoy se alcanzó el máximo de reservas en línea. Por favor llama a la barbería', 429);
  }

  // Barberos a intentar. "Cualquiera": primero el que tenga menos citas ese día.
  let candidateIds;
  if (input.barberId) {
    candidateIds = [input.barberId];
  } else {
    const eligible = await publicModel.findEligibleBarbers(shop.id, input.serviceIds);
    if (eligible.length === 0) throw AppError.conflict(SLOT_TAKEN_MESSAGE);

    const date = input.startAt.slice(0, 10);
    const load = await publicModel.countBarberLoad(
      eligible.map((barber) => barber.id),
      `${date} 00:00:00`,
      `${addDays(date, 1)} 00:00:00`
    );
    candidateIds = eligible
      .map((barber) => barber.id)
      .sort((a, b) => (load.get(a) ?? 0) - (load.get(b) ?? 0) || a - b);
  }

  const actor = { barbershopId: shop.id, id: null }; // sin usuario: created_by queda en NULL
  const notes = [ONLINE_NOTE_PREFIX, input.notes].filter(Boolean).join('. ');

  let booked = null;
  for (const barberId of candidateIds) {
    try {
      // Cada intento es UNA transacción: barbero -> cliente -> cita. Si falla, no queda nada a medias.
      booked = await withTransaction(async (conn) => {
        const appointment = await appointmentService.createInTransaction(conn, actor, {
          barberId,
          startAt: input.startAt,
          serviceIds: input.serviceIds,
          notes,
          resolveClientId: (txConn) => resolveClient(txConn, shop, input, now),
        });
        const row = await appointmentModel.findByIdInShop(appointment.id, shop.id, conn);
        await notificationService.createForShop(conn, {
          barbershopId: shop.id,
          type: 'booking_created',
          title: 'Nueva reserva en línea',
          message: `${row.client_name} · ${appointment.startAt.slice(11, 16)} con ${row.barber_name}`,
          appointmentId: appointment.id,
        });
        return appointment;
      });
      break;
    } catch (err) {
      // 409 = el hueco ya no está libre (otra persona lo tomó o no cabe en el horario). Con
      // "cualquiera" se prueba el siguiente barbero. NUNCA se muestra el mensaje original: diría
      // a qué hora tiene cita otro cliente.
      if (err.statusCode === 409) continue;
      throw err;
    }
  }

  if (!booked) throw AppError.conflict(SLOT_TAKEN_MESSAGE);

  const totalCents = booked.services.reduce((sum, service) => sum + toCents(service.price), 0);

  return {
    status: 'pending',
    startAt: booked.startAt,
    endAt: booked.endAt,
    barberName: booked.barberName,
    services: booked.services.map((service) => ({
      name: service.name,
      durationMinutes: service.duration_minutes,
      price: service.price,
    })),
    totalPrice: fromCents(totalCents),
    shop: { name: shop.name, phone: shop.phone, address: shop.address },
  };
};

module.exports = { getInfo, getServices, getBarbers, getAvailability, book };