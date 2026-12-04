const { query, queryOne } = require('../config/db');

// La BD devuelve 'YYYY-MM-DD HH:mm:ss'; al cliente le damos 'YYYY-MM-DD HH:mm'.
const cut = (dateTime) => (dateTime ? dateTime.slice(0, 16) : null);

const toBaseRegister = (row) => ({
  id: row.id,
  status: row.status,
  openedAt: cut(row.opened_at),
  openedBy: { id: row.opened_by, name: row.opener_name },
  closedAt: cut(row.closed_at),
  closedBy: row.closed_by ? { id: row.closed_by, name: row.closer_name } : null,
  openingAmount: row.opening_amount, // DECIMAL llega como número (decimalNumbers: true en el pool)
  notes: row.notes,
  closingNotes: row.closing_notes,
});

// Fila liviana del historial (sin recalcular totales de ventas: evita una consulta por fila).
const toListItem = (row) => ({
  ...toBaseRegister(row),
  expectedAmount: row.expected_amount,
  countedAmount: row.counted_amount,
  difference: row.difference,
});

const SELECT_COLUMNS = `
  SELECT r.id, r.opened_by, r.closed_by, r.opening_amount, r.expected_amount, r.counted_amount,
         r.difference, r.status, r.notes, r.closing_notes, r.opened_at, r.closed_at,
         uo.name AS opener_name, uc.name AS closer_name
    FROM cash_registers r
    JOIN users uo ON uo.id = r.opened_by
    LEFT JOIN users uc ON uc.id = r.closed_by`;

/** Lectura simple de la caja abierta (open_flag = 1 usa el índice único). */
const findOpenByShop = (barbershopId, conn) =>
  queryOne(`${SELECT_COLUMNS} WHERE r.barbershop_id = ? AND r.open_flag = 1 LIMIT 1`, [barbershopId], conn);

/**
 * Bloquea la caja abierta hasta que termine la transacción. Es la base de todo lo que
 * cambia el dinero: movimientos, cierre y (en 5.8) ventas. Debe ser la PRIMERA consulta
 * de la transacción (ver "Buenas prácticas").
 */
const lockOpenByShop = (barbershopId, conn) =>
  queryOne(
    `SELECT id, opening_amount, opened_at
       FROM cash_registers
      WHERE barbershop_id = ? AND open_flag = 1
      FOR UPDATE`,
    [barbershopId],
    conn
  );

/** Siempre filtra por barbería: un id de otra barbería simplemente "no existe". */
const findByIdInShop = (id, barbershopId) =>
  queryOne(`${SELECT_COLUMNS} WHERE r.id = ? AND r.barbershop_id = ? LIMIT 1`, [id, barbershopId]);

/** WHERE dinámico: fragmentos fijos escritos aquí; los valores van como parámetros. */
const buildFilters = ({ barbershopId, status, openedBy, fromDateTime, toDateTime }) => {
  const where = ['r.barbershop_id = ?'];
  const params = [barbershopId];

  if (status) {
    where.push('r.status = ?');
    params.push(status);
  }
  if (openedBy) {
    where.push('r.opened_by = ?');
    params.push(openedBy);
  }
  if (fromDateTime) {
    where.push('r.opened_at >= ? AND r.opened_at < ?');
    params.push(fromDateTime, toDateTime);
  }

  return { whereSql: where.join(' AND '), params };
};

const findAll = (filters, { limit, offset }) => {
  const { whereSql, params } = buildFilters(filters);
  // LIMIT/OFFSET como texto: con números JS, MySQL 8.0.22+ rechaza el statement preparado.
  return query(
    `${SELECT_COLUMNS}
      WHERE ${whereSql}
      ORDER BY r.opened_at DESC, r.id DESC
      LIMIT ? OFFSET ?`,
    [...params, String(limit), String(offset)]
  );
};

const count = async (filters) => {
  const { whereSql, params } = buildFilters(filters);
  const row = await queryOne(`SELECT COUNT(*) AS total FROM cash_registers r WHERE ${whereSql}`, params);
  return row.total;
};

// open_flag es una columna generada: NO se inserta. status queda en 'open' por defecto.
const create = async ({ barbershopId, openedBy, openingAmount, notes, openedAt }) => {
  const result = await query(
    `INSERT INTO cash_registers (barbershop_id, opened_by, opening_amount, notes, opened_at)
     VALUES (?, ?, ?, ?, ?)`,
    [barbershopId, openedBy, openingAmount, notes ?? null, openedAt]
  );
  return result.insertId;
};

const close = (id, { closedBy, closedAt, expectedAmount, countedAmount, difference, closingNotes }, conn) =>
  query(
    `UPDATE cash_registers
        SET status = 'closed', closed_by = ?, closed_at = ?, expected_amount = ?,
            counted_amount = ?, difference = ?, closing_notes = ?
      WHERE id = ?`,
    [closedBy, closedAt, expectedAmount, countedAmount, difference, closingNotes ?? null, id],
    conn
  );

// ---------------------------------------------------------------------
// Totales (todo se calcula desde las ventas y movimientos reales)
// ---------------------------------------------------------------------

const sumSales = (registerId, conn) =>
  queryOne(
    `SELECT COUNT(*) AS sales_count,
            COALESCE(SUM(total_amount), 0) AS total,
            COALESCE(SUM(tip_amount), 0) AS tips
       FROM sales
      WHERE cash_register_id = ? AND status = 'completed'`,
    [registerId],
    conn
  );

const sumPaymentsByMethod = (registerId, conn) =>
  query(
    `SELECT p.method, COALESCE(SUM(p.amount), 0) AS total
       FROM payments p
       JOIN sales s ON s.id = p.sale_id
      WHERE s.cash_register_id = ? AND s.status = 'completed'
      GROUP BY p.method`,
    [registerId],
    conn
  );

const sumMovements = (registerId, conn) =>
  query(
    `SELECT type, COUNT(*) AS movements_count, COALESCE(SUM(amount), 0) AS total
       FROM cash_movements
      WHERE cash_register_id = ?
      GROUP BY type`,
    [registerId],
    conn
  );

const sumServicesByBarber = (registerId, conn) =>
  query(
    `SELECT si.barber_id, COALESCE(b.name, 'Sin barbero') AS barber_name,
            si.description, SUM(si.quantity) AS quantity,
            COALESCE(SUM(si.line_total - si.discount_amount), 0) AS total,
            COALESCE(SUM(si.commission_amount), 0) AS commission_total
       FROM sales s
       JOIN sale_items si ON si.sale_id = s.id
       LEFT JOIN barbers b ON b.id = si.barber_id
      WHERE s.cash_register_id = ? AND s.status = 'completed'
        AND si.item_type = 'service'
      GROUP BY si.barber_id, b.name, si.description
      ORDER BY barber_name ASC, si.description ASC`,
    [registerId],
    conn
  );

// ---------------------------------------------------------------------
// Cola de walk-ins al cerrar (consultas aquí para no reescribir walkin.model.js).
// ---------------------------------------------------------------------

/** Clientes sin cita que se están atendiendo y llegaron desde `since` (hoy). */
const countServingWalkinsSince = async (barbershopId, since, conn) => {
  const row = await queryOne(
    `SELECT COUNT(*) AS total
       FROM walkin_queue
      WHERE barbershop_id = ? AND status = 'in_service' AND arrived_at >= ?`,
    [barbershopId, since],
    conn
  );
  return row.total;
};

/** Cancela la cola activa de días anteriores. Devuelve cuántas entradas canceló. */
const cancelStaleWalkins = async (barbershopId, before, finishedAt, conn) => {
  const result = await query(
    `UPDATE walkin_queue
        SET status = 'cancelled', finished_at = ?
      WHERE barbershop_id = ? AND status IN ('waiting', 'in_service') AND arrived_at < ?`,
    [finishedAt, barbershopId, before],
    conn
  );
  return result.affectedRows;
};

module.exports = {
  toBaseRegister,
  toListItem,
  findOpenByShop,
  lockOpenByShop,
  findByIdInShop,
  findAll,
  count,
  create,
  close,
  sumSales,
  sumPaymentsByMethod,
  sumMovements,
  sumServicesByBarber,
  countServingWalkinsSince,
  cancelStaleWalkins,
};