const AppError = require('../utils/AppError');
const { getPagination, buildMeta } = require('../utils/pagination');
const { addMinutes, addDays } = require('../utils/datetime');
const { withTransaction } = require('../config/db');
const walkinModel = require('../models/walkin.model');
const appointmentModel = require('../models/appointment.model');
const barberModel = require('../models/barber.model');
const { getShopNow } = require('./clock.service');

// Duración estimada cuando el cliente no pidió un servicio concreto.
const DEFAULT_WALKIN_MINUTES = 30;

const STATUS_LABELS = {
  waiting: 'en espera',
  in_service: 'en atención',
  done: 'atendido',
  cancelled: 'cancelado',
};

const notFound = () => AppError.notFound('Cliente de la cola no encontrado');

/**
 * Valida el barbero y el servicio que el cliente PIDIÓ (son preferencias, no reservas).
 * Todo con `conn`: dentro de una transacción NUNCA se usa el pool (ver "Buenas prácticas").
 */
const assertPreferences = async (barbershopId, { barberId, serviceId }, conn) => {
  let service = null;

  if (serviceId) {
    const [row] = await appointmentModel.findServicesForBooking(barbershopId, [serviceId], conn);
    if (!row || !row.is_active) {
      // Mismo mensaje si no existe, es de otra barbería o está desactivado.
      throw AppError.badRequest('El servicio no existe o está desactivado');
    }
    service = row;
  }

  if (barberId) {
    const barber = await walkinModel.findBarberInShop(barberId, barbershopId, conn);
    if (!barber || !barber.is_active) {
      throw AppError.badRequest('El barbero no existe o está desactivado');
    }
    if (service) {
      const performed = new Set(await barberModel.findServiceIds(barberId, conn));
      if (!performed.has(service.id)) {
        throw AppError.badRequest(`El barbero no realiza: ${service.name}`);
      }
    }
  }
};

// ---------------------------------------------------------------------
// Consultas
// ---------------------------------------------------------------------

const list = async (actor, query) => {
  const { barbershopId } = actor;
  const { page, limit, status, barberId, date } = query;
  const pagination = getPagination({ page, limit });

  const scope = {
    barbershopId,
    status,
    barberId,
    fromDateTime: date ? `${date} 00:00:00` : undefined,
    toDateTime: date ? `${addDays(date, 1)} 00:00:00` : undefined,
  };

  const [now, rows, total] = await Promise.all([
    getShopNow(barbershopId),
    walkinModel.findAll(scope, pagination),
    walkinModel.count(scope),
  ]);

  return {
    items: rows.map((row) => walkinModel.toPublicWalkin(row, now)),
    meta: buildMeta(pagination, total),
  };
};

const getById = async (actor, id) => {
  const row = await walkinModel.findByIdInShop(id, actor.barbershopId);
  if (!row) throw notFound(); // 404 también si existe en otra barbería
  return walkinModel.toPublicWalkin(row, await getShopNow(actor.barbershopId));
};

// ---------------------------------------------------------------------
// Escritura
// ---------------------------------------------------------------------

const create = async (actor, { clientId, customerName, barberId, serviceId, notes }) => {
  const { barbershopId } = actor;
  const now = await getShopNow(barbershopId);

  const id = await withTransaction(async (conn) => {
    if (clientId) {
      // Bloquear al cliente hace que dos registros simultáneos del MISMO cliente se
      // ejecuten uno detrás del otro, y el segundo vea al primero.
      const client = await walkinModel.lockClientInShop(clientId, barbershopId, conn);
      if (!client || !client.is_active) {
        throw AppError.badRequest('El cliente no existe o está desactivado');
      }

      const active = await walkinModel.findActiveByClient(clientId, barbershopId, conn);
      if (active) {
        throw AppError.conflict(
          active.status === 'waiting'
            ? 'Este cliente ya está en la cola de espera'
            : 'Este cliente ya está siendo atendido'
        );
      }
    }

    await assertPreferences(barbershopId, { barberId, serviceId }, conn);

    return walkinModel.create(
      {
        barbershopId,
        clientId,
        customerName: clientId ? null : customerName,
        barberId,
        serviceId,
        notes,
        arrivedAt: `${now}:00`, // la hora la pone la aplicación, en la zona de la barbería
      },
      conn
    );
  });

  return getById(actor, id);
};

const update = async (actor, id, changes) => {
  const { barbershopId } = actor;

  await withTransaction(async (conn) => {
    const entry = await walkinModel.lockByIdInShop(id, barbershopId, conn);
    if (!entry) throw notFound();

    if (entry.status !== 'waiting') {
      throw AppError.conflict('Solo se pueden editar clientes que están en espera');
    }

    // Se valida la COMBINACIÓN final (barbero + servicio) solo si cambia alguno de los dos.
    if (changes.barberId !== undefined || changes.serviceId !== undefined) {
      await assertPreferences(
        barbershopId,
        {
          barberId: changes.barberId !== undefined ? changes.barberId : entry.barber_id,
          serviceId: changes.serviceId !== undefined ? changes.serviceId : entry.service_id,
        },
        conn
      );
    }

    await walkinModel.update(id, changes, conn);
  });

  return getById(actor, id);
};

const start = async (actor, id, { barberId, force = false }) => {
  const { barbershopId } = actor;
  const now = await getShopNow(barbershopId);

  await withTransaction(async (conn) => {
    // Orden de bloqueos (siempre el mismo): primero la entrada de la cola, luego el barbero.
    // La agenda (5.6a) solo bloquea al barbero, así que no se forman ciclos.
    const entry = await walkinModel.lockByIdInShop(id, barbershopId, conn);
    if (!entry) throw notFound();

    if (entry.status !== 'waiting') {
      throw AppError.conflict(`No se puede iniciar: el cliente está ${STATUS_LABELS[entry.status]}`);
    }

    const targetBarberId = barberId ?? entry.barber_id;
    if (!targetBarberId) {
      throw AppError.badRequest('Indica qué barbero atenderá (barberId)');
    }

    const barber = await barberModel.lockByIdInShop(targetBarberId, barbershopId, conn);
    if (!barber || !barber.is_active) {
      throw AppError.badRequest('El barbero no existe o está desactivado');
    }

    // ⚠️ Desde aquí hay lecturas normales. Como YA tenemos los dos bloqueos, ven todo lo que
    // otras peticiones confirmaron antes de soltarlos (mismo razonamiento que en 5.6a).
    let durationMinutes = DEFAULT_WALKIN_MINUTES;

    if (entry.service_id) {
      const [service] = await appointmentModel.findServicesForBooking(
        barbershopId,
        [entry.service_id],
        conn
      );
      if (!service || !service.is_active) {
        throw AppError.badRequest(
          'El servicio que pidió el cliente ya no está disponible. Edita la entrada y elige otro'
        );
      }

      const performed = new Set(await barberModel.findServiceIds(targetBarberId, conn));
      if (!performed.has(service.id)) {
        throw AppError.badRequest(`El barbero no realiza: ${service.name}`);
      }
      durationMinutes = service.duration_minutes;
    }

    // Regla dura (no se salta con force): un barbero atiende un solo cliente a la vez.
    if (await walkinModel.findServingByBarber(targetBarberId, conn)) {
      throw AppError.conflict('El barbero ya está atendiendo a un cliente. Termina esa atención primero');
    }

    const expectedEnd = addMinutes(now, durationMinutes);

    // Reglas blandas: se pueden saltar con force: true.
    if (!force) {
      if (entry.barber_id && entry.barber_id !== targetBarberId) {
        throw AppError.conflict(
          'El cliente pidió a otro barbero. Espera a ese barbero o envía force:true para asignarlo igual'
        );
      }

      const ahead = await walkinModel.findEarlierWaitingForBarber(
        { barbershopId, barberId: targetBarberId, entryId: id, arrivedAt: entry.arrived_at },
        conn
      );
      if (ahead) {
        throw AppError.conflict(
          `Hay un cliente esperando antes: ${ahead.name} llegó primero. Atiéndelo primero o envía force:true para saltar el turno`
        );
      }

      const appointment = await walkinModel.findAppointmentConflict(
        { barberId: targetBarberId, startAt: `${now}:00`, endAt: `${expectedEnd}:00` },
        conn
      );
      if (appointment) {
        throw AppError.conflict(
          `El barbero tiene una cita de ${appointment.start_at.slice(11, 16)} a ${appointment.end_at.slice(11, 16)} que se cruza con esta atención (estimada hasta las ${expectedEnd.slice(11, 16)}). Ajusta o cancela esa cita, o envía force:true para atender igual`
        );
      }
    }

    await walkinModel.markStarted(
      id,
      { barberId: targetBarberId, startedAt: `${now}:00`, expectedEndAt: `${expectedEnd}:00` },
      conn
    );
  });

  return getById(actor, id);
};

/** Cierra una entrada (terminar o cancelar). Liberar al barbero nunca crea conflictos. */
const close = async (actor, id, { from, to }) => {
  const { barbershopId } = actor;
  const now = await getShopNow(barbershopId);

  await withTransaction(async (conn) => {
    const entry = await walkinModel.lockByIdInShop(id, barbershopId, conn);
    if (!entry) throw notFound();

    if (!from.includes(entry.status)) {
      throw AppError.conflict(
        `No se puede pasar de "${STATUS_LABELS[entry.status]}" a "${STATUS_LABELS[to]}"`
      );
    }

    await walkinModel.close(id, to, `${now}:00`, conn);
  });

  return getById(actor, id);
};

const finish = (actor, id) => close(actor, id, { from: ['in_service'], to: 'done' });
const cancel = (actor, id) => close(actor, id, { from: ['waiting', 'in_service'], to: 'cancelled' });

module.exports = { list, getById, create, update, start, finish, cancel };