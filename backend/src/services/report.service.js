const AppError = require('../utils/AppError');
const { ROLES } = require('../utils/roles');
const { BARBERS_SEE_PRICES } = require('../utils/policy');
const { toCents, fromCents } = require('../utils/money');
const { addDays } = require('../utils/datetime');
const { getPagination, buildMeta } = require('../utils/pagination');
const { withTransaction } = require('../config/db');
const reportModel = require('../models/report.model');
const { getShopNow } = require('./clock.service');

const DEFAULT_RANGE_DAYS = 7;
const DEFAULT_TOP = 10;

/**
 * Un reporte suele necesitar VARIAS consultas. Si cada una usara una conexión distinta, una
 * venta confirmada entre dos de ellas haría que los totales no cuadren entre sí. Dentro de una
 * transacción, MySQL (REPEATABLE READ) congela una "foto" de la base en la primera lectura y
 * todas las consultas siguientes la comparten. Es de solo lectura: no bloquea a nadie.
 */
const snapshot = (fn) => withTransaction(fn);

// Los cálculos de dinero se hacen en centavos enteros.
const cents = (value) => toCents(value ?? 0);
const money = (value) => fromCents(cents(value));
const percent = (part, whole) => (whole > 0 ? Math.round((part * 10000) / whole) / 100 : 0);

/** Sin fechas: los últimos 7 días, contando hoy (en la hora de la barbería). */
const resolveRange = async (barbershopId, { from, to }) => {
  if (from) return { from, to };
  const today = (await getShopNow(barbershopId)).slice(0, 10);
  return { from: addDays(today, -(DEFAULT_RANGE_DAYS - 1)), to: today };
};

const buildScope = (barbershopId, range, extra = {}) => ({
  barbershopId,
  ...extra,
  fromDateTime: `${range.from} 00:00:00`,
  toDateTime: `${addDays(range.to, 1)} 00:00:00`,
});

// ---------------------------------------------------------------------
// Ventas por día
// ---------------------------------------------------------------------

const salesByDay = async (actor, query) => {
  const { barbershopId } = actor;
  const range = await resolveRange(barbershopId, query);
  const scope = buildScope(barbershopId, range);

  const { dayRows, itemRows, voided } = await snapshot(async (conn) => {
    const days = await reportModel.salesByDay(scope, conn);
    const items = await reportModel.itemsNetByDay(scope, conn);
    const voidedRow = await reportModel.voidedSummary(scope, conn);
    return { dayRows: days, itemRows: items, voided: voidedRow };
  });

  // Un registro por cada día del rango, incluso los días sin ventas (una gráfica no debe "saltarse" días).
  const days = new Map();
  for (let date = range.from; date <= range.to; date = addDays(date, 1)) {
    days.set(date, { date, salesCount: 0, services: 0, products: 0, discount: 0, tips: 0, total: 0 });
  }
  for (const row of dayRows) {
    const day = days.get(row.sale_day);
    if (!day) continue;
    day.salesCount = row.sales_count;
    day.discount = cents(row.discount);
    day.tips = cents(row.tips);
    day.total = cents(row.total);
  }
  for (const row of itemRows) {
    const day = days.get(row.sale_day);
    if (!day) continue;
    day[row.item_type === 'service' ? 'services' : 'products'] = cents(row.net);
  }

  const list = [...days.values()];
  const sum = (key) => list.reduce((acc, day) => acc + day[key], 0);
  const salesCount = sum('salesCount');
  const netCents = sum('services') + sum('products');

  return {
    items: list.map((day) => ({
      date: day.date,
      salesCount: day.salesCount,
      servicesRevenue: fromCents(day.services),
      productsRevenue: fromCents(day.products),
      discountTotal: fromCents(day.discount),
      tipsTotal: fromCents(day.tips),
      total: fromCents(day.total),
    })),
    meta: {
      ...range,
      summary: {
        salesCount,
        servicesRevenue: fromCents(sum('services')),
        productsRevenue: fromCents(sum('products')),
        discountTotal: fromCents(sum('discount')),
        tipsTotal: fromCents(sum('tips')),
        total: fromCents(sum('total')),
        // Ticket promedio SIN propina: lo que se vendió, no lo que dejaron de más.
        averageTicket: salesCount > 0 ? fromCents(Math.round(netCents / salesCount)) : 0,
        voided: { count: voided.voided_count, total: money(voided.voided_total) },
      },
    },
  };
};

// ---------------------------------------------------------------------
// Servicios más vendidos
// ---------------------------------------------------------------------

const topServices = async (actor, query) => {
  const { barbershopId } = actor;
  const range = await resolveRange(barbershopId, query);
  const scope = buildScope(barbershopId, range, { barberId: query.barberId });

  const { rows, totals } = await snapshot(async (conn) => {
    const top = await reportModel.topServices(scope, query.limit ?? DEFAULT_TOP, conn);
    const all = await reportModel.servicesTotals(scope, conn);
    return { rows: top, totals: all };
  });

  const totalRevenue = cents(totals.revenue);

  return {
    items: rows.map((row) => ({
      serviceId: row.service_id,
      name: row.name,
      categoryName: row.category_name ?? null,
      quantity: Number(row.quantity),
      salesCount: row.sales_count,
      revenue: money(row.revenue),
      revenueSharePercent: percent(cents(row.revenue), totalRevenue), // sobre TODOS los servicios
    })),
    meta: {
      ...range,
      summary: { quantity: Number(totals.quantity), revenue: fromCents(totalRevenue) },
    },
  };
};

// ---------------------------------------------------------------------
// Productos más vendidos (con ganancia)
// ---------------------------------------------------------------------

const topProducts = async (actor, query) => {
  const { barbershopId } = actor;
  const range = await resolveRange(barbershopId, query);
  const scope = buildScope(barbershopId, range);

  const { rows, totals } = await snapshot(async (conn) => {
    const top = await reportModel.topProducts(scope, query.limit ?? DEFAULT_TOP, conn);
    const all = await reportModel.productsTotals(scope, conn);
    return { rows: top, totals: all };
  });

  const present = (quantity, revenueRaw, costRaw, extra = {}) => {
    const revenue = cents(revenueRaw);
    const cost = cents(costRaw);
    const profit = revenue - cost; // negativo si se vendió por debajo del costo
    return {
      ...extra,
      quantity: Number(quantity),
      revenue: fromCents(revenue),
      cost: fromCents(cost),
      profit: fromCents(profit),
      marginPercent: revenue > 0 ? percent(profit, revenue) : null,
    };
  };

  return {
    items: rows.map((row) =>
      present(row.quantity, row.revenue, row.cost, {
        productId: row.product_id,
        name: row.name,
        currentStock: row.stock,
      })
    ),
    meta: { ...range, summary: present(totals.quantity, totals.revenue, totals.cost) },
  };
};

// ---------------------------------------------------------------------
// Barberos: rendimiento y comisiones
// ---------------------------------------------------------------------

const barbersPerformance = async (actor, query) => {
  const { barbershopId } = actor;
  const isBarber = actor.role === ROLES.BARBER;

  let { barberId } = query;
  if (isBarber) {
    if (!actor.barberId) throw AppError.forbidden();
    barberId = actor.barberId; // SOLO el suyo, aunque pida otro: se decide aquí, no en la URL
  }

  const range = await resolveRange(barbershopId, query);
  const scope = buildScope(barbershopId, range, { barberId });
  const showRevenue = !isBarber || BARBERS_SEE_PRICES;
  const includeUnassigned = !isBarber && !barberId;

  const data = await snapshot(async (conn) => {
    const barbers = await reportModel.findBarbers(barbershopId, barberId, conn);
    const items = await reportModel.itemsByBarber(scope, conn);
    const tips = await reportModel.tipsByBarber(scope, conn);
    const unassigned = includeUnassigned ? await reportModel.unassignedTips(scope, conn) : null;
    return { barbers, items, tips, unassigned };
  });

  if (barberId && data.barbers.length === 0) throw AppError.notFound('Barbero no encontrado');

  const itemsById = new Map(data.items.map((row) => [row.barber_id, row]));
  const tipsById = new Map(data.tips.map((row) => [row.barber_id, row]));

  const rows = data.barbers
    .map((barber) => {
      const item = itemsById.get(barber.id);
      const tip = tipsById.get(barber.id);
      return {
        barberId: barber.id,
        name: barber.name,
        isActive: Boolean(barber.is_active),
        commissionPercent: barber.commission_percent, // el vigente hoy, como referencia
        servicesCount: item ? Number(item.services_count) : 0,
        salesCount: item ? item.sales_count : 0,
        revenue: cents(item?.revenue),
        commission: cents(item?.commission), // suma de lo congelado en cada línea
        tipsCount: tip ? tip.tips_count : 0,
        tips: cents(tip?.tips),
      };
    })
    // Activos siempre; inactivos solo si tuvieron actividad (o si se pidió ese barbero).
    .filter((row) => barberId || row.isActive || row.servicesCount > 0 || row.tips > 0)
    .sort((a, b) => b.revenue - a.revenue || a.name.localeCompare(b.name));

  const meta = { ...range };

  if (!isBarber) {
    const sum = (key) => rows.reduce((acc, row) => acc + row[key], 0);
    meta.summary = {
      servicesCount: sum('servicesCount'),
      servicesRevenue: fromCents(sum('revenue')),
      commissionTotal: fromCents(sum('commission')),
      tipsAssignedTotal: fromCents(sum('tips')),
    };
    if (data.unassigned) {
      meta.summary.unassignedTips = {
        count: data.unassigned.tips_count,
        total: money(data.unassigned.tips),
      };
    }
  }

  return {
    items: rows.map((row) => ({
      barberId: row.barberId,
      name: row.name,
      isActive: row.isActive,
      commissionPercent: row.commissionPercent,
      servicesCount: row.servicesCount,
      salesCount: row.salesCount,
      ...(showRevenue && { servicesRevenue: fromCents(row.revenue) }),
      commissionTotal: fromCents(row.commission),
      tipsCount: row.tipsCount,
      tipsTotal: fromCents(row.tips),
      commissionAndTips: fromCents(row.commission + row.tips),
    })),
    meta,
  };
};

// ---------------------------------------------------------------------
// Poco stock
// ---------------------------------------------------------------------

const lowStock = async (actor, query) => {
  const { barbershopId } = actor;
  const pagination = getPagination(query);

  const [rows, total] = await Promise.all([
    reportModel.findLowStock(barbershopId, pagination),
    reportModel.countLowStock(barbershopId),
  ]);

  return {
    items: rows.map((row) => ({
      id: row.id,
      name: row.name,
      sku: row.sku,
      categoryName: row.category_name ?? null,
      stock: row.stock,
      minStock: row.min_stock,
      missing: row.min_stock - row.stock, // 0 = justo en el mínimo; 3 = faltan 3 para llegar a él
      price: row.price,
      cost: row.cost,
    })),
    meta: buildMeta(pagination, total),
  };
};

module.exports = { salesByDay, topServices, topProducts, barbersPerformance, lowStock };