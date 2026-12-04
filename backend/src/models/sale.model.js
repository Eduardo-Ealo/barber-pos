const { query, queryOne } = require('../config/db');
const { toCents, fromCents } = require('../utils/money');

// La BD devuelve 'YYYY-MM-DD HH:mm:ss'; al cliente le damos 'YYYY-MM-DD HH:mm'.
const cut = (dateTime) => (dateTime ? dateTime.slice(0, 16) : null);

/**
 * Costos y comisiones solo las ve el administrador ({ admin: true }).
 * El filtrado se hace AQUÍ, en el servidor: un dato oculto con CSS igual viajó por la red.
 */
const toPublicSale = (row, itemRows, paymentRows, { admin }) => {
  const items = itemRows.map((i) => {
    const item = {
      id: i.id,
      type: i.item_type,
      serviceId: i.service_id,
      productId: i.product_id,
      description: i.description,
      barber: i.barber_id ? { id: i.barber_id, name: i.barber_name } : null,
      quantity: i.quantity,
      unitPrice: i.unit_price,
      lineTotal: i.line_total,
      discountAmount: i.discount_amount,
      netTotal: fromCents(toCents(i.line_total) - toCents(i.discount_amount)),
    };

    if (admin) {
      item.unitCost = i.unit_cost;
      item.commissionPercent = i.commission_percent;
      item.commissionAmount = i.commission_amount;
    }
    return item;
  });

  const sale = {
    id: row.id,
    status: row.status,
    createdAt: cut(row.created_at),
    cashRegisterId: row.cash_register_id,
    appointmentId: row.appointment_id,
    walkinId: row.walkin_id,
    cashier: { id: row.cashier_id, name: row.cashier_name },
    client: row.client_id
      ? { id: row.client_id, name: row.client_name, phone: row.client_phone }
      : null,
    customerName: row.client_name ?? row.walkin_customer_name ?? null,
    subtotal: row.subtotal,
    discountAmount: row.discount_amount,
    tipAmount: row.tip_amount,
    tipBarber: row.tip_barber_id ? { id: row.tip_barber_id, name: row.tip_barber_name } : null,
    totalAmount: row.total_amount,
    voidReason: row.void_reason,
    voidedAt: cut(row.voided_at),
    voidedBy: row.voided_by ? { id: row.voided_by, name: row.voider_name } : null,
    items,
    payments: paymentRows.map((p) => ({
      method: p.method,
      amount: p.amount,
      reference: p.reference,
      ...(admin && p.evidence_url ? { evidenceUrl: p.evidence_url } : {}),
    })),
  };

  if (admin) {
    sale.commissionTotal = fromCents(
      itemRows.reduce((sum, i) => sum + toCents(i.commission_amount), 0)
    );
  }
  return sale;
};

// ---------------------------------------------------------------------
// Lectura
// ---------------------------------------------------------------------

/** Siempre filtra por barbería: un id de otra barbería simplemente "no existe". */
const findByIdInShop = (id, barbershopId) =>
  queryOne(
    `SELECT s.id, s.status, s.cash_register_id, s.cashier_id, s.client_id, s.appointment_id,
            s.walkin_id, s.tip_barber_id, s.subtotal, s.discount_amount, s.tip_amount,
            s.total_amount, s.void_reason, s.voided_at, s.created_at, s.voided_by,
            u.name AS cashier_name,
            uv.name AS voider_name,
            c.name AS client_name, c.phone AS client_phone,
            tb.name AS tip_barber_name,
            w.customer_name AS walkin_customer_name
       FROM sales s
       JOIN users u ON u.id = s.cashier_id
       LEFT JOIN users uv ON uv.id = s.voided_by
       LEFT JOIN clients c ON c.id = s.client_id
       LEFT JOIN barbers tb ON tb.id = s.tip_barber_id
       LEFT JOIN walkin_queue w ON w.id = s.walkin_id
      WHERE s.id = ? AND s.barbershop_id = ?
      LIMIT 1`,
    [id, barbershopId]
  );

const findItems = (saleId) =>
  query(
    `SELECT si.id, si.item_type, si.service_id, si.product_id, si.barber_id, si.description,
            si.quantity, si.unit_price, si.line_total, si.discount_amount, si.unit_cost,
            si.commission_percent, si.commission_amount,
            b.name AS barber_name
       FROM sale_items si
       LEFT JOIN barbers b ON b.id = si.barber_id
      WHERE si.sale_id = ?
      ORDER BY si.id ASC`,
    [saleId]
  );

const findPayments = (saleId) =>
  query(
    `SELECT p.method, p.amount, p.reference, evidence.secure_url AS evidence_url
       FROM payments p
       LEFT JOIN payment_evidence_uploads evidence ON evidence.payment_id = p.id
      WHERE p.sale_id = ?
      ORDER BY p.id ASC`,
    [saleId]
  );

/** Para reintentos: ¿ya existe una venta con esta llave en esta barbería? */
const findIdByKey = (barbershopId, key, conn) =>
  queryOne(
    'SELECT id FROM sales WHERE barbershop_id = ? AND idempotency_key = ? LIMIT 1',
    [barbershopId, key],
    conn
  );

// ---------------------------------------------------------------------
// Datos necesarios para cobrar
// ---------------------------------------------------------------------

/** Solo devuelve barberos de ESTA barbería (los ajenos no aparecen). */
const findBarbersByIds = (barbershopId, ids, conn) => {
  const placeholders = ids.map(() => '?').join(', '); // solo "?", nunca valores
  return query(
    `SELECT id, name, is_active, commission_percent
       FROM barbers
      WHERE barbershop_id = ? AND id IN (${placeholders})`,
    [barbershopId, ...ids],
    conn
  );
};

/** Pares (barbero, servicio) que SÍ se realizan, para validar de una sola vez. */
const findBarberServicePairs = (barberIds, serviceIds, conn) => {
  const barberPlaceholders = barberIds.map(() => '?').join(', ');
  const servicePlaceholders = serviceIds.map(() => '?').join(', ');
  return query(
    `SELECT barber_id, service_id
       FROM barber_services
      WHERE barber_id IN (${barberPlaceholders}) AND service_id IN (${servicePlaceholders})`,
    [...barberIds, ...serviceIds],
    conn
  );
};

/**
 * Bloquea el producto (FOR UPDATE) y trae precio y costo vigentes. La fila devuelta tiene la
 * forma que espera stockService.applyDelta (id, name, stock).
 */
const lockProductForSale = (id, barbershopId, conn) =>
  queryOne(
    `SELECT id, name, price, cost, stock, is_active
       FROM products
      WHERE id = ? AND barbershop_id = ?
      FOR UPDATE`,
    [id, barbershopId],
    conn
  );

// ---------------------------------------------------------------------
// Escritura (siempre dentro de la transacción del service)
// ---------------------------------------------------------------------

const create = async (sale, conn) => {
  const result = await query(
    `INSERT INTO sales
       (barbershop_id, cash_register_id, cashier_id, client_id, appointment_id, walkin_id,
        tip_barber_id, idempotency_key, subtotal, discount_amount, tip_amount, total_amount, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      sale.barbershopId,
      sale.cashRegisterId,
      sale.cashierId,
      sale.clientId ?? null,
      sale.appointmentId ?? null,
      sale.walkinId ?? null,
      sale.tipBarberId ?? null,
      sale.idempotencyKey ?? null,
      sale.subtotal,
      sale.discountAmount,
      sale.tipAmount,
      sale.totalAmount,
      sale.createdAt,
    ],
    conn
  );
  return result.insertId;
};

/** Cada línea guarda su propia copia de precio, costo, descuento y comisión. */
const insertItems = async (saleId, lines, conn) => {
  const row = `(${Array(13).fill('?').join(', ')})`;
  const placeholders = lines.map(() => row).join(', ');
  const params = lines.flatMap((l) => [
    saleId,
    l.itemType,
    l.serviceId,
    l.productId,
    l.barberId,
    l.description,
    l.quantity,
    fromCents(l.unitCents),
    fromCents(l.lineCents),
    fromCents(l.discountCents),
    fromCents(l.costCents),
    l.commissionPercent,
    fromCents(l.commissionCents),
  ]);

  await query(
    `INSERT INTO sale_items
       (sale_id, item_type, service_id, product_id, barber_id, description, quantity,
        unit_price, line_total, discount_amount, unit_cost, commission_percent, commission_amount)
     VALUES ${placeholders}`,
    params,
    conn
  );
};

const insertPayments = async (saleId, payments, createdAt, conn) => {
  const ids = [];
  for (const payment of payments) {
    const result = await query(
      `INSERT INTO payments (sale_id, method, amount, reference, created_at)
       VALUES (?, ?, ?, ?, ?)`,
      [saleId, payment.method, payment.amount, payment.reference ?? null, createdAt],
      conn
    );
    ids.push(result.insertId);
  }
  return ids;
};

module.exports = {
  toPublicSale,
  findByIdInShop,
  findItems,
  findPayments,
  findIdByKey,
  findBarbersByIds,
  findBarberServicePairs,
  lockProductForSale,
  create,
  insertItems,
  insertPayments,
};