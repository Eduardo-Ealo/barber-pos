const AppError = require('../utils/AppError');
const { ROLES } = require('../utils/roles');
const { BARBERS_SEE_PRICES } = require('../utils/policy');
const { getPagination, buildMeta } = require('../utils/pagination');
const { addMinutes, addDays, weekdayOf, timeToMinutes, minutesToTime } = require('../utils/datetime');
const { withTransaction } = require('../config/db');
const appointmentModel = require('../models/appointment.model');
const barberModel = require('../models/barber.model');
const walkinModel = require('../models/walkin.model');
const notificationService = require('./notification.service');
const { getShopNow } = require('./clock.service');

// Se permite registrar una cita que empezó hace hasta 15 minutos (quien acaba de llegar).
const BOOKING_GRACE_MINUTES = 15;
const DEFAULT_STEP = 15;

const STATUS_LABELS = {
  pending: 'pendiente',
  confirmed: 'confirmada',
  completed: 'completada',
  cancelled: 'cancelada',
  no_show: 'no asistió',
};

// Máquina de estados. Los estados finales no tienen salida, y por eso un cambio
// de estado NUNCA necesita volver a revisar cruces de horario.
const TRANSITIONS = {
  pending: ['confirmed', 'completed', 'cancelled', 'no_show'],
  confirmed: ['completed', 'cancelled', 'no_show'],
  completed: [],
  cancelled: [],
  no_show: [],
};

const RESCHEDULABLE = ['pending', 'confirmed'];

const notFound = () => AppError.notFound('Cita no encontrada');

const assertNotInPast = (startAt, now) => {
  if (startAt < addMinutes(now, -BOOKING_GRACE_MINUTES)) {
    throw AppError.badRequest('No puedes agendar una cita en una fecha u hora que ya pasó');
  }
};

const canSeePrices = (actor) => actor.role !== ROLES.BARBER || BARBERS_SEE_PRICES;

/** Agrega los servicios a una lista de citas con UNA consulta y arma la respuesta. */
const hydrate = async (actor, rows) => {
  if (rows.length === 0) return [];

  const today = (await getShopNow(actor.barbershopId)).slice(0, 10);
  const serviceRows = await appointmentModel.findServicesForAppointments(rows.map((row) => row.id));
  const grouped = new Map();
  for (const service of serviceRows) {
    if (!grouped.has(service.appointment_id)) grouped.set(service.appointment_id, []);
    grouped.get(service.appointment_id).push(service);
  }

  const showPrices = canSeePrices(actor);
  return rows.map((row) =>
    appointmentModel.toPublicAppointment(row, grouped.get(row.id) ?? [], { showPrices, today })
  );
};

/**
 * Valida y devuelve los servicios (en el orden pedido): deben ser de ESTA barbería,
 * estar activos y ser realizados por el barbero.
 * `conn` es opcional: dentro de una transacción se pasa; en consultas sueltas, no.
 */
const loadBookableServices = async ({ barbershopId, barberId, serviceIds }, conn) => {
  const rows = await appointmentModel.findServicesForBooking(barbershopId, serviceIds, conn);

  if (rows.length !== serviceIds.length || rows.some((row) => !row.is_active)) {
    // Mismo mensaje si no existe, es de otra barbería o está desactivado.
    throw AppError.badRequest('Uno o más servicios no existen o están desactivados');
  }

  const performed = new Set(await barberModel.findServiceIds(barberId, conn));
  const notPerformed = rows.filter((row) => !performed.has(row.id));
  if (notPerformed.length > 0) {
    throw AppError.badRequest(
      `El barbero no realiza: ${notPerformed.map((row) => row.name).join(', ')}`
    );
  }

  const byId = new Map(rows.map((row) => [row.id, row]));
  return serviceIds.map((id) => byId.get(id));
};

/**
 * Comprueba que [startAt, endAt) cabe en el horario del barbero, no se cruza con otra cita
 * y no choca con un cliente sin cita que el barbero esté atendiendo ahora.
 * Debe ejecutarse dentro de una transacción en la que YA se bloqueó al barbero.
 */
const assertSlotFree = async (conn, { barberId, startAt, endAt, excludeId = null }) => {
  const date = startAt.slice(0, 10);
  if (endAt.slice(0, 10) !== date) {
    throw AppError.badRequest('La cita no puede terminar al día siguiente');
  }

  const blocks = await appointmentModel.findScheduleBlocks(barberId, weekdayOf(date), conn);
  const startTime = startAt.slice(11, 16);
  const endTime = endAt.slice(11, 16);

  const fits = blocks.some(
    (block) => startTime >= block.start_time.slice(0, 5) && endTime <= block.end_time.slice(0, 5)
  );
  if (!fits) {
    const hours = blocks
      .map((block) => `${block.start_time.slice(0, 5)}-${block.end_time.slice(0, 5)}`)
      .join(' y ');
    throw AppError.conflict(
      blocks.length === 0
        ? 'El barbero no trabaja ese día'
        : `La cita queda fuera del horario del barbero (ese día: ${hours})`
    );
  }

  const overlap = await appointmentModel.findOverlap(
    { barberId, startAt: `${startAt}:00`, endAt: `${endAt}:00`, excludeId },
    conn
  );
  if (overlap) {
    throw AppError.conflict(
      `El barbero ya tiene una cita de ${overlap.start_at.slice(11, 16)} a ${overlap.end_at.slice(11, 16)} que se cruza con ese horario`
    );
  }

  // Un walk-in en atención ocupa al barbero hasta su hora estimada de fin.
  const walkin = await walkinModel.findInServiceOverlap(
    { barberId, startAt: `${startAt}:00`, endAt: `${endAt}:00` },
    conn
  );
  if (walkin) {
    throw AppError.conflict(
      `El barbero está atendiendo a un cliente sin cita hasta las ${walkin.expected_end_at.slice(11, 16)}`
    );
  }
};

// ---------------------------------------------------------------------
// Consultas
// ---------------------------------------------------------------------

const list = async (actor, query) => {
  const { barbershopId } = actor;
  const { page, limit, date, from, to, barberId, clientId, status } = query;
  const pagination = getPagination({ page, limit });

  // Sin fechas, la agenda muestra HOY (en la hora de la barbería).
  let fromDate = date ?? from;
  let toDate = date ?? to;
  if (!fromDate) {
    fromDate = (await getShopNow(barbershopId)).slice(0, 10);
    toDate = fromDate;
  }

  const scope = {
    barbershopId,
    barberId,
    clientId,
    status,
    fromDateTime: `${fromDate} 00:00:00`,
    toDateTime: `${addDays(toDate, 1)} 00:00:00`,
  };

  // El barbero solo ve SU agenda, aunque pida otro barberId.
  if (actor.role === ROLES.BARBER) {
    if (!actor.barberId) throw AppError.forbidden();
    scope.barberId = actor.barberId;
  }

  const [rows, total] = await Promise.all([
    appointmentModel.findAll(scope, pagination),
    appointmentModel.count(scope),
  ]);

  return { items: await hydrate(actor, rows), meta: buildMeta(pagination, total) };
};

const getById = async (actor, id) => {
  const row = await appointmentModel.findByIdInShop(id, actor.barbershopId);

  // 404 también si existe pero es de otra barbería, o de otro barbero: no revelamos nada.
  if (!row || (actor.role === ROLES.BARBER && row.barber_id !== actor.barberId)) {
    throw notFound();
  }

  const [appointment] = await hydrate(actor, [row]);
  return appointment;
};

/** Horarios de inicio libres de un barbero para unos servicios en una fecha. */
const getAvailability = async (actor, { barberId, date, serviceIds, step = DEFAULT_STEP }) => {
  const { barbershopId } = actor;

  const barber = await barberModel.findByIdInShop(barberId, barbershopId);
  if (!barber) throw AppError.notFound('Barbero no encontrado');
  if (!barber.is_active) throw AppError.badRequest('El barbero está desactivado');

  const services = await loadBookableServices({ barbershopId, barberId, serviceIds });
  const durationMinutes = services.reduce((sum, service) => sum + service.duration_minutes, 0);

  const dayStart = `${date} 00:00:00`;
  const nextDayStart = `${addDays(date, 1)} 00:00:00`;

  const blocks = await appointmentModel.findScheduleBlocks(barberId, weekdayOf(date));
  const busy = await appointmentModel.findBusySlots(barberId, dayStart, nextDayStart);
  const appointmentRanges = busy.map((slot) => ({
    start: timeToMinutes(slot.start_at.slice(11, 16)),
    end: timeToMinutes(slot.end_at.slice(11, 16)),
  }));

  // Los clientes sin cita que se están atendiendo también ocupan horario.
  const walkinBusy = await walkinModel.findBusyInService(barberId, dayStart, nextDayStart);
  const walkinRanges = walkinBusy.map((walkin) => ({
    start: walkin.started_at.slice(0, 10) < date ? 0 : timeToMinutes(walkin.started_at.slice(11, 16)),
    end:
      walkin.expected_end_at.slice(0, 10) > date
        ? 1440
        : timeToMinutes(walkin.expected_end_at.slice(11, 16)),
  }));

  const busyRanges = [...appointmentRanges, ...walkinRanges];

  const now = await getShopNow(barbershopId);
  const slots = [];

  for (const block of blocks) {
    const blockEnd = timeToMinutes(block.end_time.slice(0, 5));

    for (
      let start = timeToMinutes(block.start_time.slice(0, 5));
      start + durationMinutes <= blockEnd;
      start += step
    ) {
      const end = start + durationMinutes;
      const startAt = `${date} ${minutesToTime(start)}`;

      if (startAt < now) continue; // ya pasó
      if (busyRanges.some((range) => range.start < end && range.end > start)) continue; // ocupado

      slots.push({ startAt, endAt: `${date} ${minutesToTime(end)}` });
    }
  }

  // Es una consulta, NO una reserva: al crear la cita se vuelve a validar todo.
  return { barberId, date, durationMinutes, step, slots };
};

// ---------------------------------------------------------------------
// Escritura
// ---------------------------------------------------------------------

/**
 * Crea la cita DENTRO de una transacción que abre quien llama (así la reserva pública puede
 * crear al cliente y la cita juntos). `resolveClientId(conn)` devuelve el id del cliente y se
 * ejecuta DESPUÉS de bloquear al barbero.
 *
 * ⚠️ El bloqueo del barbero DEBE ser la primera consulta de la transacción: mientras lo tengamos,
 * nadie más puede agendar ni iniciar un walk-in con este barbero, y todo lo que leamos después ve
 * lo que otras peticiones confirmaron antes de soltarlo (ver 5.6a).
 */
const createInTransaction = async (
  conn,
  actor,
  { barberId, startAt, serviceIds, notes, resolveClientId }
) => {
  const { barbershopId } = actor;

  const barber = await barberModel.lockByIdInShop(barberId, barbershopId, conn);
  if (!barber || !barber.is_active) {
    throw AppError.badRequest('El barbero no existe o está desactivado');
  }

  const clientId = await resolveClientId(conn);
  const client = await appointmentModel.findClientForBooking(clientId, barbershopId, conn);
  if (!client || !client.is_active) {
    throw AppError.badRequest('El cliente no existe o está desactivado');
  }

  const services = await loadBookableServices({ barbershopId, barberId, serviceIds }, conn);
  const totalMinutes = services.reduce((sum, service) => sum + service.duration_minutes, 0);
  const endAt = addMinutes(startAt, totalMinutes);

  await assertSlotFree(conn, { barberId, startAt, endAt });

  const id = await appointmentModel.create(
    {
      barbershopId,
      clientId,
      barberId,
      startAt: `${startAt}:00`,
      endAt: `${endAt}:00`,
      notes,
      createdBy: actor.id ?? null, // null = reserva en línea (sin usuario)
    },
    conn
  );
  await appointmentModel.insertServices(id, services, conn);

  return { id, barberId, barberName: barber.name, startAt, endAt, services };
};

const create = async (actor, { clientId, barberId, startAt, serviceIds, notes }) => {
  const { barbershopId } = actor;
  assertNotInPast(startAt, await getShopNow(barbershopId));

  const { id } = await withTransaction((conn) =>
    createInTransaction(conn, actor, {
      barberId,
      startAt,
      serviceIds,
      notes,
      resolveClientId: async () => clientId,
    })
  );

  return getById(actor, id);
};

const reschedule = async (actor, id, { startAt, barberId }) => {
  const { barbershopId } = actor;
  assertNotInPast(startAt, await getShopNow(barbershopId));

  await withTransaction(async (conn) => {
    // Orden de bloqueos (siempre el mismo, para evitar deadlocks): primero la cita,
    // luego el/los barberos de MENOR a MAYOR id.
    const appointment = await appointmentModel.lockByIdInShop(id, barbershopId, conn);
    if (!appointment) throw notFound();

    if (!RESCHEDULABLE.includes(appointment.status)) {
      throw AppError.conflict(
        `No se puede reprogramar una cita ${STATUS_LABELS[appointment.status]}`
      );
    }

    const targetBarberId = barberId ?? appointment.barber_id;
    const barberChanged = targetBarberId !== appointment.barber_id;

    let target = null;
    const toLock = [...new Set([appointment.barber_id, targetBarberId])].sort((a, b) => a - b);
    for (const barberToLock of toLock) {
      const locked = await barberModel.lockByIdInShop(barberToLock, barbershopId, conn);
      if (barberToLock === targetBarberId) target = locked;
    }
    if (!target || !target.is_active) {
      throw AppError.badRequest(
        barberChanged
          ? 'El barbero no existe o está desactivado'
          : 'El barbero de esta cita está desactivado: elige otro barbero'
      );
    }

    // La duración sale de los servicios copiados a la cita, no del catálogo actual.
    const serviceRows = await appointmentModel.findAppointmentServiceRows(id, conn);
    const totalMinutes = serviceRows.reduce((sum, row) => sum + row.duration_minutes, 0);

    if (barberChanged) {
      const performed = new Set(await barberModel.findServiceIds(targetBarberId, conn));
      if (serviceRows.some((row) => !performed.has(row.service_id))) {
        throw AppError.badRequest('El nuevo barbero no realiza todos los servicios de esta cita');
      }
    }

    const endAt = addMinutes(startAt, totalMinutes);
    if (
      !barberChanged &&
      appointment.start_at.slice(0, 16) === startAt &&
      appointment.end_at.slice(0, 16) === endAt
    ) {
      throw AppError.badRequest('La cita ya está en ese horario');
    }

    await assertSlotFree(conn, { barberId: targetBarberId, startAt, endAt, excludeId: id });
    await appointmentModel.updateSlot(
      id,
      { barberId: targetBarberId, startAt: `${startAt}:00`, endAt: `${endAt}:00` },
      conn
    );
    const updated = await appointmentModel.findByIdInShop(id, barbershopId, conn);
    await notificationService.createForShop(conn, {
      barbershopId,
      excludeUserId: actor.id,
      type: 'appointment_rescheduled',
      title: 'Cita reprogramada',
      message: `Cita #${id} de ${updated.client_name.slice(0, 60)} reprogramada para ${updated.start_at.slice(0, 16)} con ${updated.barber_name.slice(0, 60)}`,
      appointmentId: id,
    });
  });

  return getById(actor, id);
};

const setStatus = async (actor, id, { status, reason }) => {
  const { barbershopId } = actor;
  const now = await getShopNow(barbershopId);

  await withTransaction(async (conn) => {
    const appointment = await appointmentModel.lockByIdInShop(id, barbershopId, conn);
    if (!appointment) throw notFound();

    if (!TRANSITIONS[appointment.status].includes(status)) {
      throw AppError.conflict(
        `No se puede pasar una cita de "${STATUS_LABELS[appointment.status]}" a "${STATUS_LABELS[status]}"`
      );
    }

    if ((status === 'completed' || status === 'no_show') && appointment.start_at.slice(0, 16) > now) {
      throw AppError.conflict(
        `No puedes marcar como "${STATUS_LABELS[status]}" una cita que todavía no ha empezado`
      );
    }

    await appointmentModel.updateStatus(id, status, status === 'cancelled' ? reason ?? null : null, conn);
    if (status === 'cancelled') {
      const cancelled = await appointmentModel.findByIdInShop(id, barbershopId, conn);
      await notificationService.createForShop(conn, {
        barbershopId,
        excludeUserId: actor.id,
        type: 'appointment_cancelled',
        title: 'Cita cancelada',
        message: `Cita #${id} de ${cancelled.client_name.slice(0, 80)} cancelada para ${cancelled.start_at.slice(0, 16)}`,
        appointmentId: id,
      });
    }
  });

  return getById(actor, id);
};

module.exports = {
  list,
  getById,
  getAvailability,
  create,
  createInTransaction,
  reschedule,
  setStatus,
};