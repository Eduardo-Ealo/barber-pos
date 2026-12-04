const AppError = require('../utils/AppError');
const { ROLES } = require('../utils/roles');
const { BLIND_CLOSE_FOR_CASHIERS } = require('../utils/policy');
const { toCents, fromCents, PAYMENT_METHODS } = require('../utils/money');
const { getPagination, buildMeta } = require('../utils/pagination');
const { addDays } = require('../utils/datetime');
const { withTransaction } = require('../config/db');
const registerModel = require('../models/cashRegister.model');
const movementModel = require('../models/cashMovement.model');
const { getShopNow } = require('./clock.service');

const notFound = () => AppError.notFound('Caja no encontrada');
const noOpenRegister = () => AppError.conflict('No hay una caja abierta. Ábrela primero');

// ---------------------------------------------------------------------
// Cálculo del resumen (todo en centavos enteros)
// ---------------------------------------------------------------------

/**
 * Efectivo esperado = monto inicial + pagos en efectivo (ventas completadas)
 *                     + ingresos − egresos.
 * `conn` es opcional: al cerrar y al registrar egresos se pasa la de la transacción.
 */
const summarize = async (registerId, openingAmount, conn) => {
  const sales = await registerModel.sumSales(registerId, conn);
  const paymentRows = await registerModel.sumPaymentsByMethod(registerId, conn);
  const movementRows = await registerModel.sumMovements(registerId, conn);
  const serviceRows = await registerModel.sumServicesByBarber(registerId, conn);

  const payments = Object.fromEntries(PAYMENT_METHODS.map((method) => [method, 0]));
  for (const row of paymentRows) payments[row.method] = toCents(row.total);

  let income = 0;
  let expense = 0;
  let movementsCount = 0;
  for (const row of movementRows) {
    if (row.type === 'income') income = toCents(row.total);
    else expense = toCents(row.total);
    movementsCount += row.movements_count;
  }

  const barberWork = new Map();
  for (const row of serviceRows) {
    const key = row.barber_id ?? 'unassigned';
    if (!barberWork.has(key)) {
      barberWork.set(key, {
        barberId: row.barber_id,
        barberName: row.barber_name,
        serviceCount: 0,
        serviceTotalCents: 0,
        commissionTotalCents: 0,
        services: [],
      });
    }

    const barber = barberWork.get(key);
    const quantity = Number(row.quantity);
    const totalCents = toCents(row.total);
    const commissionCents = toCents(row.commission_total);
    barber.serviceCount += quantity;
    barber.serviceTotalCents += totalCents;
    barber.commissionTotalCents += commissionCents;
    barber.services.push({
      name: row.description,
      quantity,
      total: fromCents(totalCents),
      commission: fromCents(commissionCents),
    });
  }

  return {
    salesCount: sales.sales_count,
    salesTotal: toCents(sales.total),
    tipsTotal: toCents(sales.tips),
    payments,
    income,
    expense,
    movementsCount,
    barberWork: [...barberWork.values()].map(
      ({ serviceTotalCents, commissionTotalCents, ...barber }) => ({
        ...barber,
        serviceTotal: fromCents(serviceTotalCents),
        commissionTotal: fromCents(commissionTotalCents),
      })
    ),
    expectedCash: toCents(openingAmount) + payments.cash + income - expense,
  };
};

const toPublicSummary = (summary) => ({
  salesCount: summary.salesCount,
  salesTotal: fromCents(summary.salesTotal),
  tipsTotal: fromCents(summary.tipsTotal), // ya incluida en los pagos
  paymentsByMethod: Object.fromEntries(
    Object.entries(summary.payments).map(([method, cents]) => [method, fromCents(cents)])
  ),
  incomeTotal: fromCents(summary.income),
  expenseTotal: fromCents(summary.expense),
  movementsCount: summary.movementsCount,
  barberWork: summary.barberWork,
  expectedCash: fromCents(summary.expectedCash),
});

/** Caja completa: datos + resumen. En una caja cerrada manda lo guardado al cerrar. */
const buildView = async (row) => {
  const summary = toPublicSummary(await summarize(row.id, row.opening_amount));
  const view = {
    ...registerModel.toBaseRegister(row),
    ...summary,
    countedAmount: null,
    difference: null,
  };

  if (row.status === 'closed') {
    view.expectedCash = row.expected_amount;
    view.countedAmount = row.counted_amount;
    view.difference = row.difference;
  }
  return view;
};

const hideCommissions = (view) => ({
  ...view,
  barberWork: view.barberWork.map(({ commissionTotal, ...barber }) => ({
    ...barber,
    services: barber.services.map(({ commission, ...service }) => service),
  })),
});

/** El cierre ciego oculta efectivo esperado; las comisiones siguen siendo solo del admin. */
const present = (actor, view) => {
  if (actor.role !== ROLES.ADMIN) view = hideCommissions(view);
  const blind = actor.role !== ROLES.ADMIN && BLIND_CLOSE_FOR_CASHIERS && view.status === 'open';
  if (!blind) return view;

  return {
    id: view.id,
    status: view.status,
    openedAt: view.openedAt,
    openedBy: view.openedBy,
    openingAmount: view.openingAmount,
    notes: view.notes,
    salesCount: view.salesCount,
    movementsCount: view.movementsCount,
    barberWork: view.barberWork,
  };
};

// ---------------------------------------------------------------------
// Consultas
// ---------------------------------------------------------------------

const getCurrent = async (actor) => {
  const row = await registerModel.findOpenByShop(actor.barbershopId);
  if (!row) return null; // sin caja abierta no es un error: la pantalla ofrece "Abrir caja"
  return present(actor, await buildView(row));
};

const getById = async (actor, id) => {
  const row = await registerModel.findByIdInShop(id, actor.barbershopId);
  if (!row) throw notFound(); // 404 también si existe en otra barbería
  return present(actor, await buildView(row));
};

const list = async (actor, query) => {
  const { page, limit, status, openedBy, from, to } = query;
  const pagination = getPagination({ page, limit });

  const scope = {
    barbershopId: actor.barbershopId,
    status,
    openedBy,
    fromDateTime: from ? `${from} 00:00:00` : undefined,
    toDateTime: to ? `${addDays(to, 1)} 00:00:00` : undefined,
  };

  const [rows, total] = await Promise.all([
    registerModel.findAll(scope, pagination),
    registerModel.count(scope),
  ]);

  return { items: rows.map(registerModel.toListItem), meta: buildMeta(pagination, total) };
};

/** registerId undefined = la caja abierta actual. */
const listMovements = async (actor, { registerId, query }) => {
  const { barbershopId } = actor;
  const pagination = getPagination(query);

  let id = registerId;
  if (id === undefined) {
    const open = await registerModel.findOpenByShop(barbershopId);
    if (!open) return { items: [], meta: buildMeta(pagination, 0) };
    id = open.id;
  } else if (!(await registerModel.findByIdInShop(id, barbershopId))) {
    throw notFound();
  }

  const [rows, total] = await Promise.all([
    movementModel.findByRegister(id, barbershopId, pagination),
    movementModel.countByRegister(id, barbershopId),
  ]);

  return { items: rows.map(movementModel.toPublicMovement), meta: buildMeta(pagination, total) };
};

// ---------------------------------------------------------------------
// Escritura
// ---------------------------------------------------------------------

const open = async (actor, { openingAmount, notes }) => {
  const { barbershopId } = actor;
  const now = await getShopNow(barbershopId);

  const existing = await registerModel.findOpenByShop(barbershopId);
  if (existing) {
    throw AppError.conflict(
      `Ya hay una caja abierta desde ${existing.opened_at.slice(0, 16)} por ${existing.opener_name}`
    );
  }

  // Dos aperturas simultáneas pasan la revisión de arriba; el índice único
  // (barbershop_id, open_flag) de la BD deja pasar solo una y la otra cae aquí.
  let id;
  try {
    id = await registerModel.create({
      barbershopId,
      openedBy: actor.id,
      openingAmount,
      notes,
      openedAt: `${now}:00`, // la hora la pone la aplicación, en la zona de la barbería
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      throw AppError.conflict('Ya hay una caja abierta en esta barbería');
    }
    throw err;
  }

  return getById(actor, id);
};

const addMovement = async (actor, { type, amount, concept }) => {
  const { barbershopId } = actor;
  const now = await getShopNow(barbershopId); // ANTES de abrir la transacción (usa el pool)

  const id = await withTransaction(async (conn) => {
    // ⚠️ El bloqueo de la caja DEBE ser la primera consulta de la transacción: ver "Buenas
    // prácticas". Mientras lo tengamos, nadie más puede mover dinero ni cerrar esta caja.
    const register = await registerModel.lockOpenByShop(barbershopId, conn);
    if (!register) throw noOpenRegister();

    if (type === 'expense') {
      const summary = await summarize(register.id, register.opening_amount, conn);
      if (toCents(amount) > summary.expectedCash) {
        // Mensaje genérico a propósito: no revela cuánto efectivo hay (cierre ciego).
        throw AppError.conflict('No hay suficiente efectivo en caja para este egreso');
      }
    }

    return movementModel.create(
      {
        barbershopId,
        cashRegisterId: register.id,
        type,
        amount,
        concept,
        userId: actor.id,
        createdAt: `${now}:00`,
      },
      conn
    );
  });

  return movementModel.toPublicMovement(await movementModel.findByIdInShop(id, barbershopId));
};

const close = async (actor, { countedAmount, notes }) => {
  const { barbershopId } = actor;
  const now = await getShopNow(barbershopId); // ANTES de abrir la transacción (usa el pool)
  const todayStart = `${now.slice(0, 10)} 00:00:00`;

  const { registerId, cancelledStaleWalkins } = await withTransaction(async (conn) => {
    // ⚠️ Primera consulta: el bloqueo. Todo lo que lea después ve cada venta y movimiento
    // que otras peticiones confirmaron antes de soltar este mismo bloqueo.
    const register = await registerModel.lockOpenByShop(barbershopId, conn);
    if (!register) throw noOpenRegister();

    const serving = await registerModel.countServingWalkinsSince(barbershopId, todayStart, conn);
    if (serving > 0) {
      throw AppError.conflict(
        `Hay ${serving} cliente(s) en atención. Termínalos o cancélalos antes de cerrar la caja`
      );
    }

    // Se cancela DESPUÉS de las validaciones: si algo falla, la transacción revierte todo.
    const cancelled = await registerModel.cancelStaleWalkins(
      barbershopId,
      todayStart,
      `${now}:00`,
      conn
    );

    const summary = await summarize(register.id, register.opening_amount, conn);
    const countedCents = toCents(countedAmount);

    await registerModel.close(
      register.id,
      {
        closedBy: actor.id,
        closedAt: `${now}:00`,
        expectedAmount: fromCents(summary.expectedCash),
        countedAmount: fromCents(countedCents),
        difference: fromCents(countedCents - summary.expectedCash), // negativo = faltante
        closingNotes: notes,
      },
      conn
    );

    return { registerId: register.id, cancelledStaleWalkins: cancelled };
  });

  const row = await registerModel.findByIdInShop(registerId, barbershopId);
  return { ...present(actor, await buildView(row)), cancelledStaleWalkins };
};

module.exports = { getCurrent, getById, list, listMovements, open, addMovement, close };