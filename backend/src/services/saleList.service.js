const { toCents, fromCents, PAYMENT_METHODS } = require('../utils/money');
const { ROLES } = require('../utils/roles');
const { getPagination, buildMeta } = require('../utils/pagination');
const { addDays } = require('../utils/datetime');
const listModel = require('../models/saleList.model');
const { getShopNow } = require('./clock.service');

const money = (value) => fromCents(toCents(value ?? 0));

/** Totales de TODO el filtro (no de la página). Solo para el administrador. */
const buildSummary = async (scope) => {
  const [statusRows, methodRows, commission] = await Promise.all([
    listModel.sumByStatus(scope),
    listModel.sumPaymentsByMethod(scope),
    listModel.sumCommissions(scope),
  ]);

  const byStatus = Object.fromEntries(statusRows.map((row) => [row.status, row]));
  const completed = byStatus.completed;
  const voided = byStatus.voided;

  const paymentsByMethod = Object.fromEntries(PAYMENT_METHODS.map((method) => [method, 0]));
  for (const row of methodRows) paymentsByMethod[row.method] = money(row.total);

  return {
    completed: {
      count: completed ? completed.sales_count : 0,
      subtotal: money(completed?.subtotal),
      discount: money(completed?.discount),
      tips: money(completed?.tips),
      total: money(completed?.total),
    },
    voided: {
      count: voided ? voided.sales_count : 0,
      total: money(voided?.total),
    },
    paymentsByMethod, // solo ventas completadas
    commissionTotal: money(commission), // con barberId: solo las de ese barbero
  };
};

const list = async (actor, query) => {
  const { barbershopId } = actor;
  const { page, limit, date, from, to, ...filters } = query;
  const pagination = getPagination({ page, limit });

  // Sin fechas, se muestra HOY (en la hora de la barbería).
  let fromDate = date ?? from;
  let toDate = date ?? to;
  if (!fromDate) {
    fromDate = (await getShopNow(barbershopId)).slice(0, 10);
    toDate = fromDate;
  }

  const scope = {
    barbershopId,
    ...filters,
    fromDateTime: `${fromDate} 00:00:00`,
    toDateTime: `${addDays(toDate, 1)} 00:00:00`,
  };

  const [rows, total] = await Promise.all([
    listModel.findAll(scope, pagination),
    listModel.count(scope),
  ]);

  const meta = { ...buildMeta(pagination, total), from: fromDate, to: toDate };

  // El resumen del periodo solo lo ve el administrador (ver "Buenas prácticas").
  if (actor.role === ROLES.ADMIN) {
    meta.summary = await buildSummary(scope);
  }

  return { items: rows.map(listModel.toListItem), meta };
};

module.exports = { list };