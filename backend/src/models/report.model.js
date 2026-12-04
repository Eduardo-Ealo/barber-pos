const { query, queryOne } = require('../config/db');

// Ventas completadas de la barbería dentro de [desde, hasta). Intervalo "semiabierto" a
// propósito: desde las 00:00 del primer día hasta ANTES de las 00:00 del día siguiente al último.
// Con BETWEEN '2026-11-10' AND '2026-11-10' se perdería todo el día 10 (las horas > 00:00).
const COMPLETED_IN_RANGE =
  "s.barbershop_id = ? AND s.status = 'completed' AND s.created_at >= ? AND s.created_at < ?";

const rangeParams = ({ barbershopId, fromDateTime, toDateTime }) => [
  barbershopId,
  fromDateTime,
  toDateTime,
];

// Todos los totales los calcula MySQL (SUM / GROUP BY): nunca se traen filas para sumarlas en JS.
// Todas aceptan `conn` (opcional) para correr dentro de una transacción de solo lectura.

// ---------------------------------------------------------------------
// Ventas por día
// ---------------------------------------------------------------------

const salesByDay = (scope, conn) =>
  query(
    `SELECT DATE(s.created_at) AS sale_day, COUNT(*) AS sales_count,
            COALESCE(SUM(s.discount_amount), 0) AS discount,
            COALESCE(SUM(s.tip_amount), 0) AS tips,
            COALESCE(SUM(s.total_amount), 0) AS total
       FROM sales s
      WHERE ${COMPLETED_IN_RANGE}
      GROUP BY sale_day`,
    rangeParams(scope),
    conn
  );

/** Ingreso NETO (después del descuento) por día y tipo de línea (service | product). */
const itemsNetByDay = (scope, conn) =>
  query(
    `SELECT DATE(s.created_at) AS sale_day, si.item_type,
            COALESCE(SUM(si.line_total - si.discount_amount), 0) AS net
       FROM sale_items si
       JOIN sales s ON s.id = si.sale_id
      WHERE ${COMPLETED_IN_RANGE}
      GROUP BY sale_day, si.item_type`,
    rangeParams(scope),
    conn
  );

const voidedSummary = (scope, conn) =>
  queryOne(
    `SELECT COUNT(*) AS voided_count, COALESCE(SUM(total_amount), 0) AS voided_total
       FROM sales
      WHERE barbershop_id = ? AND status = 'voided' AND created_at >= ? AND created_at < ?`,
    rangeParams(scope),
    conn
  );

// ---------------------------------------------------------------------
// Servicios más vendidos
// ---------------------------------------------------------------------

const barberFilter = (scope) =>
  scope.barberId
    ? { sql: ' AND si.barber_id = ?', params: [scope.barberId] }
    : { sql: '', params: [] };

const topServices = (scope, limit, conn) => {
  const barber = barberFilter(scope);
  // LIMIT como texto: con números JS, MySQL 8.0.22+ rechaza el statement preparado.
  return query(
    `SELECT sv.id AS service_id, sv.name, c.name AS category_name,
            SUM(si.quantity) AS quantity,
            COUNT(DISTINCT si.sale_id) AS sales_count,
            SUM(si.line_total - si.discount_amount) AS revenue
       FROM sale_items si
       JOIN sales s ON s.id = si.sale_id
       JOIN services sv ON sv.id = si.service_id
       LEFT JOIN service_categories c ON c.id = sv.category_id
      WHERE ${COMPLETED_IN_RANGE} AND si.item_type = 'service'${barber.sql}
      GROUP BY sv.id, sv.name, c.name
      ORDER BY quantity DESC, revenue DESC, sv.name ASC
      LIMIT ?`,
    [...rangeParams(scope), ...barber.params, String(limit)],
    conn
  );
};

/** Totales de TODOS los servicios del filtro (no solo del top): sirven para calcular el %. */
const servicesTotals = (scope, conn) => {
  const barber = barberFilter(scope);
  return queryOne(
    `SELECT COALESCE(SUM(si.quantity), 0) AS quantity,
            COALESCE(SUM(si.line_total - si.discount_amount), 0) AS revenue
       FROM sale_items si
       JOIN sales s ON s.id = si.sale_id
      WHERE ${COMPLETED_IN_RANGE} AND si.item_type = 'service'${barber.sql}`,
    [...rangeParams(scope), ...barber.params],
    conn
  );
};

// ---------------------------------------------------------------------
// Productos más vendidos (con el costo CONGELADO en cada línea de venta)
// ---------------------------------------------------------------------

const topProducts = (scope, limit, conn) =>
  query(
    `SELECT p.id AS product_id, p.name, p.stock,
            SUM(si.quantity) AS quantity,
            SUM(si.line_total - si.discount_amount) AS revenue,
            SUM(si.unit_cost * si.quantity) AS cost
       FROM sale_items si
       JOIN sales s ON s.id = si.sale_id
       JOIN products p ON p.id = si.product_id
      WHERE ${COMPLETED_IN_RANGE} AND si.item_type = 'product'
      GROUP BY p.id, p.name, p.stock
      ORDER BY quantity DESC, revenue DESC, p.name ASC
      LIMIT ?`,
    [...rangeParams(scope), String(limit)],
    conn
  );

const productsTotals = (scope, conn) =>
  queryOne(
    `SELECT COALESCE(SUM(si.quantity), 0) AS quantity,
            COALESCE(SUM(si.line_total - si.discount_amount), 0) AS revenue,
            COALESCE(SUM(si.unit_cost * si.quantity), 0) AS cost
       FROM sale_items si
       JOIN sales s ON s.id = si.sale_id
      WHERE ${COMPLETED_IN_RANGE} AND si.item_type = 'product'`,
    rangeParams(scope),
    conn
  );

// ---------------------------------------------------------------------
// Barberos
// ---------------------------------------------------------------------

const findBarbers = (barbershopId, barberId, conn) =>
  query(
    `SELECT id, name, is_active, commission_percent
       FROM barbers
      WHERE barbershop_id = ?${barberId ? ' AND id = ?' : ''}
      ORDER BY name ASC`,
    barberId ? [barbershopId, barberId] : [barbershopId],
    conn
  );

/** Servicios realizados por barbero: cantidad, ventas, ingreso neto y comisión (congelada). */
const itemsByBarber = (scope, conn) =>
  query(
    `SELECT si.barber_id,
            SUM(si.quantity) AS services_count,
            COUNT(DISTINCT si.sale_id) AS sales_count,
            SUM(si.line_total - si.discount_amount) AS revenue,
            SUM(si.commission_amount) AS commission
       FROM sale_items si
       JOIN sales s ON s.id = si.sale_id
      WHERE ${COMPLETED_IN_RANGE} AND si.item_type = 'service' AND si.barber_id IS NOT NULL${
        scope.barberId ? ' AND si.barber_id = ?' : ''
      }
      GROUP BY si.barber_id`,
    scope.barberId ? [...rangeParams(scope), scope.barberId] : rangeParams(scope),
    conn
  );

const tipsByBarber = (scope, conn) =>
  query(
    `SELECT s.tip_barber_id AS barber_id, COUNT(*) AS tips_count, SUM(s.tip_amount) AS tips
       FROM sales s
      WHERE ${COMPLETED_IN_RANGE} AND s.tip_amount > 0 AND s.tip_barber_id IS NOT NULL${
        scope.barberId ? ' AND s.tip_barber_id = ?' : ''
      }
      GROUP BY s.tip_barber_id`,
    scope.barberId ? [...rangeParams(scope), scope.barberId] : rangeParams(scope),
    conn
  );

/** Propinas de ventas con varios barberos: nadie las recibe en el sistema. */
const unassignedTips = (scope, conn) =>
  queryOne(
    `SELECT COUNT(*) AS tips_count, COALESCE(SUM(s.tip_amount), 0) AS tips
       FROM sales s
      WHERE ${COMPLETED_IN_RANGE} AND s.tip_amount > 0 AND s.tip_barber_id IS NULL`,
    rangeParams(scope),
    conn
  );

// ---------------------------------------------------------------------
// Poco stock
// ---------------------------------------------------------------------

const LOW_STOCK_WHERE = 'p.barbershop_id = ? AND p.is_active = 1 AND p.stock <= p.min_stock';

const findLowStock = (barbershopId, { limit, offset }) =>
  query(
    `SELECT p.id, p.name, p.sku, p.stock, p.min_stock, p.price, p.cost, c.name AS category_name
       FROM products p
       LEFT JOIN product_categories c ON c.id = p.category_id
      WHERE ${LOW_STOCK_WHERE}
      ORDER BY (p.stock - p.min_stock) ASC, p.name ASC
      LIMIT ? OFFSET ?`,
    [barbershopId, String(limit), String(offset)]
  );

const countLowStock = async (barbershopId) => {
  const row = await queryOne(`SELECT COUNT(*) AS total FROM products p WHERE ${LOW_STOCK_WHERE}`, [
    barbershopId,
  ]);
  return row.total;
};

module.exports = {
  salesByDay,
  itemsNetByDay,
  voidedSummary,
  topServices,
  servicesTotals,
  topProducts,
  productsTotals,
  findBarbers,
  itemsByBarber,
  tipsByBarber,
  unassignedTips,
  findLowStock,
  countLowStock,
};