const { query, queryOne } = require('../config/db');

// La BD devuelve 'YYYY-MM-DD HH:mm:ss'; al cliente le damos 'YYYY-MM-DD HH:mm'.
const cut = (dateTime) => (dateTime ? dateTime.slice(0, 16) : null);

const toListItem = (row) => ({
  id: row.id,
  barbershop: { id: row.barbershop_id, name: row.barbershop_name },
  status: row.status,
  createdAt: cut(row.created_at),
  cashRegisterId: row.cash_register_id,
  cashier: { id: row.cashier_id, name: row.cashier_name },
  clientId: row.client_id,
  customerName: row.client_name ?? row.walkin_customer_name ?? null,
  itemsCount: row.items_count,
  subtotal: row.subtotal, // DECIMAL llega como número (decimalNumbers: true en el pool)
  discountAmount: row.discount_amount,
  tipAmount: row.tip_amount,
  totalAmount: row.total_amount,
  paymentMethods: row.methods ? row.methods.split(',') : [],
  voidReason: row.void_reason,
  voidedAt: cut(row.voided_at),
  voidedBy: row.voided_by ? { id: row.voided_by, name: row.voider_name } : null,
});

const SELECT_COLUMNS = `
  SELECT s.id, s.barbershop_id, bs.name AS barbershop_name,
         s.status, s.created_at, s.cash_register_id, s.cashier_id, s.client_id,
         s.subtotal, s.discount_amount, s.tip_amount, s.total_amount,
         s.void_reason, s.voided_at, s.voided_by,
         u.name AS cashier_name, c.name AS client_name,
         w.customer_name AS walkin_customer_name, uv.name AS voider_name,
         (SELECT COUNT(*) FROM sale_items si WHERE si.sale_id = s.id) AS items_count,
         (SELECT GROUP_CONCAT(DISTINCT p.method ORDER BY p.method SEPARATOR ',')
            FROM payments p WHERE p.sale_id = s.id) AS methods
    FROM sales s
    JOIN barbershops bs ON bs.id = s.barbershop_id
    JOIN users u ON u.id = s.cashier_id
    LEFT JOIN clients c ON c.id = s.client_id
    LEFT JOIN walkin_queue w ON w.id = s.walkin_id
    LEFT JOIN users uv ON uv.id = s.voided_by`;

/** WHERE dinámico: fragmentos fijos escritos aquí; los valores van como parámetros. */
const buildFilters = ({
  barbershopId,
  shopId,
  fromDateTime,
  toDateTime,
  status,
  clientId,
  cashierId,
  cashRegisterId,
  barberId,
  method,
  allBarbershops = false,
}) => {
  const where = [];
  const params = [];

  if (barbershopId !== undefined && barbershopId !== null) {
    where.push('s.barbershop_id = ?');
    params.push(barbershopId);
  } else if (shopId) {
    where.push('s.barbershop_id = ?');
    params.push(shopId);
  } else if (!allBarbershops) {
    throw new Error('La consulta de ventas requiere un ámbito de barbería');
  }

  where.push('s.created_at >= ?', 's.created_at < ?');
  params.push(fromDateTime, toDateTime);

  if (status) {
    where.push('s.status = ?');
    params.push(status);
  }
  if (clientId) {
    where.push('s.client_id = ?');
    params.push(clientId);
  }
  if (cashierId) {
    where.push('s.cashier_id = ?');
    params.push(cashierId);
  }
  if (cashRegisterId) {
    where.push('s.cash_register_id = ?');
    params.push(cashRegisterId);
  }
  if (barberId) {
    where.push('EXISTS (SELECT 1 FROM sale_items si WHERE si.sale_id = s.id AND si.barber_id = ?)');
    params.push(barberId);
  }
  if (method) {
    where.push('EXISTS (SELECT 1 FROM payments p WHERE p.sale_id = s.id AND p.method = ?)');
    params.push(method);
  }

  return { whereSql: where.join(' AND '), params };
};

const findAll = (filters, { limit, offset }) => {
  const { whereSql, params } = buildFilters(filters);
  // LIMIT/OFFSET como texto: con números JS, MySQL 8.0.22+ rechaza el statement preparado.
  return query(
    `${SELECT_COLUMNS}
      WHERE ${whereSql}
      ORDER BY s.created_at DESC, s.id DESC
      LIMIT ? OFFSET ?`,
    [...params, String(limit), String(offset)]
  );
};

const count = async (filters) => {
  const { whereSql, params } = buildFilters(filters);
  const row = await queryOne(`SELECT COUNT(*) AS total FROM sales s WHERE ${whereSql}`, params);
  return row.total;
};

const findAllForAudit = (filters, pagination) =>
  findAll({ ...filters, allBarbershops: true }, pagination);

const countForAudit = (filters) => count({ ...filters, allBarbershops: true });

// ---------------------------------------------------------------------
// Totales del periodo (sobre TODO el filtro, no solo la página)
// ---------------------------------------------------------------------

const sumByStatus = (filters) => {
  const { whereSql, params } = buildFilters(filters);
  return query(
    `SELECT s.status, COUNT(*) AS sales_count,
            COALESCE(SUM(s.subtotal), 0) AS subtotal,
            COALESCE(SUM(s.discount_amount), 0) AS discount,
            COALESCE(SUM(s.tip_amount), 0) AS tips,
            COALESCE(SUM(s.total_amount), 0) AS total
       FROM sales s
      WHERE ${whereSql}
      GROUP BY s.status`,
    params
  );
};

const sumPaymentsByMethod = (filters) => {
  const { whereSql, params } = buildFilters(filters);
  return query(
    `SELECT p.method, COALESCE(SUM(p.amount), 0) AS total
       FROM payments p
       JOIN sales s ON s.id = p.sale_id
      WHERE ${whereSql} AND s.status = 'completed'
      GROUP BY p.method`,
    params
  );
};

/** Con barberId, solo cuenta las líneas de ese barbero. */
const sumCommissions = async (filters) => {
  const { whereSql, params } = buildFilters(filters);
  const barberSql = filters.barberId ? ' AND si.barber_id = ?' : '';
  const row = await queryOne(
    `SELECT COALESCE(SUM(si.commission_amount), 0) AS total
       FROM sale_items si
       JOIN sales s ON s.id = si.sale_id
      WHERE ${whereSql} AND s.status = 'completed'${barberSql}`,
    filters.barberId ? [...params, filters.barberId] : params
  );
  return row.total;
};

module.exports = {
  toListItem,
  findAll,
  count,
  findAllForAudit,
  countForAudit,
  sumByStatus,
  sumPaymentsByMethod,
  sumCommissions,
};