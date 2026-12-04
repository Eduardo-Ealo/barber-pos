const AppError = require('../utils/AppError');
const { ROLES } = require('../utils/roles');
const { MAX_DISCOUNT_PERCENT_FOR_CASHIERS } = require('../utils/policy');
const { toCents, fromCents, allocateProportionally } = require('../utils/money');
const { withTransaction } = require('../config/db');
const saleModel = require('../models/sale.model');
const paymentEvidenceModel = require('../models/paymentEvidence.model');
const registerModel = require('../models/cashRegister.model');
const appointmentModel = require('../models/appointment.model');
const walkinModel = require('../models/walkin.model');
const { getShopNow } = require('./clock.service');
const stockService = require('./stock.service');

// Tope por venta: cabe de sobra en DECIMAL(12,2) y evita errores 500 por montos absurdos.
const MAX_SALE_CENTS = toCents(99999999.99);

const APPOINTMENT_LABELS = {
  pending: 'pendiente',
  confirmed: 'confirmada',
  completed: 'completada',
  cancelled: 'cancelada',
  no_show: 'marcada como "no asistió"',
};

// ---------------------------------------------------------------------
// Consulta
// ---------------------------------------------------------------------

const getById = async (actor, id) => {
  const row = await saleModel.findByIdInShop(id, actor.barbershopId);
  if (!row) throw AppError.notFound('Venta no encontrada'); // 404 también si es de otra barbería

  const [items, payments] = await Promise.all([saleModel.findItems(id), saleModel.findPayments(id)]);
  return saleModel.toPublicSale(row, items, payments, { admin: actor.role === ROLES.ADMIN });
};

// ---------------------------------------------------------------------
// Pasos de la creación. Todos reciben `conn`: dentro de una transacción NUNCA se usa el pool.
// ---------------------------------------------------------------------

/** Bloquea y valida la cita o el cliente de la cola que se está cobrando (si hay). */
const resolveSource = async (conn, { barbershopId, input, today }) => {
  if (input.appointmentId) {
    const appointment = await appointmentModel.lockByIdInShop(input.appointmentId, barbershopId, conn);
    if (!appointment) throw AppError.badRequest('La cita no existe');

    if (!['pending', 'confirmed'].includes(appointment.status)) {
      throw AppError.conflict(
        `La cita está ${APPOINTMENT_LABELS[appointment.status]}: no se puede cobrar`
      );
    }
    if (appointment.start_at.slice(0, 10) > today) {
      throw AppError.conflict('La cita es de un día futuro: todavía no se puede cobrar');
    }
    return {
      appointment,
      walkin: null,
      clientId: appointment.client_id,
      defaultBarberId: appointment.barber_id,
    };
  }

  if (input.walkinId) {
    const walkin = await walkinModel.lockByIdInShop(input.walkinId, barbershopId, conn);
    if (!walkin) throw AppError.badRequest('El cliente de la cola no existe');

    if (walkin.status !== 'in_service') {
      throw AppError.conflict(
        'Solo se puede cobrar a un cliente que está en atención. Inicia su atención primero'
      );
    }
    return {
      appointment: null,
      walkin,
      clientId: walkin.client_id,
      defaultBarberId: walkin.barber_id, // aquí es el barbero que lo ATIENDE
    };
  }

  return { appointment: null, walkin: null, clientId: null, defaultBarberId: null };
};

const resolveClientId = async (conn, { barbershopId, input, source }) => {
  // Cita o cola con cliente registrado: ese es el cliente. No se permite contradecirlo.
  if (source.clientId) {
    if (input.clientId && input.clientId !== source.clientId) {
      throw AppError.badRequest('El cliente indicado no coincide con el de la cita o la cola');
    }
    return source.clientId;
  }

  if (!input.clientId) return null;

  const client = await appointmentModel.findClientForBooking(input.clientId, barbershopId, conn);
  if (!client || !client.is_active) {
    throw AppError.badRequest('El cliente no existe o está desactivado');
  }
  return client.id;
};

/**
 * Valida todo lo que se vende y arma las líneas (en centavos enteros).
 * Los productos se bloquean en orden de id ASCENDENTE: si dos ventas bloquearan los mismos
 * productos en orden distinto, podrían quedarse esperándose mutuamente (deadlock).
 */
const buildLines = async (conn, { barbershopId, input, source }) => {
  const serviceItems = input.items.filter((item) => item.type === 'service');
  const productItems = input.items.filter((item) => item.type === 'product');

  // --- Servicios ---
  const serviceIds = [...new Set(serviceItems.map((item) => item.serviceId))];
  let servicesById = new Map();

  if (serviceIds.length > 0) {
    const rows = await appointmentModel.findServicesForBooking(barbershopId, serviceIds, conn);
    if (rows.length !== serviceIds.length || rows.some((row) => !row.is_active)) {
      // Mismo mensaje si no existe, es de otra barbería o está desactivado.
      throw AppError.badRequest('Uno o más servicios no existen o están desactivados');
    }
    servicesById = new Map(rows.map((row) => [row.id, row]));
  }

  // --- Barberos (de cada servicio y, si se indicó, el de la propina) ---
  const lineBarberIds = serviceItems.map((item) => item.barberId ?? source.defaultBarberId);
  if (lineBarberIds.some((id) => !id)) {
    throw AppError.badRequest('Indica el barbero de cada servicio (barberId)');
  }

  const barberIdsToLoad = new Set(lineBarberIds);
  if (typeof input.tipBarberId === 'number') barberIdsToLoad.add(input.tipBarberId);

  let barbersById = new Map();
  if (barberIdsToLoad.size > 0) {
    const rows = await saleModel.findBarbersByIds(barbershopId, [...barberIdsToLoad], conn);
    if (rows.length !== barberIdsToLoad.size || rows.some((row) => !row.is_active)) {
      throw AppError.badRequest('Uno o más barberos no existen o están desactivados');
    }
    barbersById = new Map(rows.map((row) => [row.id, row]));
  }

  // --- Cada barbero debe realizar el servicio que cobra ---
  if (serviceItems.length > 0) {
    const pairs = await saleModel.findBarberServicePairs([...new Set(lineBarberIds)], serviceIds, conn);
    const performed = new Set(pairs.map((pair) => `${pair.barber_id}:${pair.service_id}`));

    serviceItems.forEach((item, index) => {
      if (!performed.has(`${lineBarberIds[index]}:${item.serviceId}`)) {
        throw AppError.badRequest(
          `${barbersById.get(lineBarberIds[index]).name} no realiza: ${servicesById.get(item.serviceId).name}`
        );
      }
    });
  }

  // --- Productos: bloqueo en orden ascendente de id ---
  const productsById = new Map();
  const sortedProductIds = productItems.map((item) => item.productId).sort((a, b) => a - b);
  for (const productId of sortedProductIds) {
    const product = await saleModel.lockProductForSale(productId, barbershopId, conn);
    if (!product || !product.is_active) {
      throw AppError.badRequest('Uno o más productos no existen o están desactivados');
    }
    productsById.set(productId, product);
  }

  // --- Líneas, en el mismo orden en que llegaron ---
  let serviceIndex = 0;
  const lines = input.items.map((item) => {
    if (item.type === 'service') {
      const service = servicesById.get(item.serviceId);
      const barberId = lineBarberIds[serviceIndex];
      serviceIndex += 1;
      const barber = barbersById.get(barberId);
      const unitCents = toCents(service.price);

      return {
        itemType: 'service',
        serviceId: service.id,
        productId: null,
        barberId,
        description: service.name,
        quantity: item.quantity,
        unitCents,
        costCents: 0,
        lineCents: unitCents * item.quantity,
        commissionBp: Math.round(barber.commission_percent * 100), // puntos básicos: 40.5 % = 4050
      };
    }

    const product = productsById.get(item.productId);
    const unitCents = toCents(product.price);

    return {
      itemType: 'product',
      serviceId: null,
      productId: product.id,
      barberId: null,
      description: product.name,
      quantity: item.quantity,
      unitCents,
      costCents: toCents(product.cost),
      lineCents: unitCents * item.quantity,
      commissionBp: 0, // los productos no pagan comisión
    };
  });

  return { lines, productsById };
};

/** Todos los cálculos de dinero, en centavos enteros. */
const computeTotals = ({ actor, input, lines }) => {
  const subtotalCents = lines.reduce((sum, line) => sum + line.lineCents, 0);
  const discountCents = toCents(input.discountAmount ?? 0);
  const tipCents = toCents(input.tipAmount ?? 0);

  if (subtotalCents > MAX_SALE_CENTS) {
    throw AppError.badRequest('La venta supera el monto máximo permitido');
  }
  if (discountCents > subtotalCents) {
    throw AppError.badRequest('El descuento no puede ser mayor al subtotal');
  }
  // Comparación en enteros: descuento / subtotal > porcentaje máximo.
  if (
    actor.role !== ROLES.ADMIN &&
    discountCents * 100 > subtotalCents * MAX_DISCOUNT_PERCENT_FOR_CASHIERS
  ) {
    throw AppError.forbidden(
      `Los descuentos de más del ${MAX_DISCOUNT_PERCENT_FOR_CASHIERS} % del subtotal requieren un administrador`
    );
  }

  const totalCents = subtotalCents - discountCents + tipCents;
  if (totalCents <= 0) {
    throw AppError.badRequest(
      'El total de la venta debe ser mayor a 0. Para una cortesía, marca la cita como completada sin cobrar'
    );
  }
  if (totalCents > MAX_SALE_CENTS) {
    throw AppError.badRequest('La venta supera el monto máximo permitido');
  }

  const paidCents = input.payments.reduce((sum, payment) => sum + toCents(payment.amount), 0);
  if (paidCents !== totalCents) {
    throw AppError.badRequest(
      `Los pagos suman ${fromCents(paidCents)} y el total es ${fromCents(totalCents)}. Deben ser iguales`
    );
  }

  // El descuento se reparte entre TODAS las líneas, proporcional a su valor, sin perder centavos.
  const lineDiscounts = allocateProportionally(discountCents, lines.map((line) => line.lineCents));

  const finalLines = lines.map((line, index) => {
    const discountLineCents = lineDiscounts[index];
    const netCents = line.lineCents - discountLineCents;
    // Comisión = % × neto del servicio, redondeada al centavo (mitad hacia arriba, en enteros).
    const commissionCents =
      line.itemType === 'service' ? Math.floor((netCents * line.commissionBp + 5000) / 10000) : 0;

    return {
      ...line,
      discountCents: discountLineCents,
      commissionPercent: line.commissionBp / 100,
      commissionCents,
    };
  });

  return { subtotalCents, discountCents, tipCents, totalCents, lines: finalLines };
};

/** A quién va la propina (ver reglas en la descripción del módulo). */
const resolveTipBarberId = ({ input, tipCents, lines }) => {
  if (tipCents === 0) {
    if (typeof input.tipBarberId === 'number') {
      throw AppError.badRequest('Indicaste un barbero para la propina, pero no hay propina');
    }
    return null;
  }

  if (input.tipBarberId !== undefined) return input.tipBarberId; // un id, o null = "sin barbero"

  const barberIds = [
    ...new Set(lines.filter((line) => line.itemType === 'service').map((line) => line.barberId)),
  ];
  return barberIds.length === 1 ? barberIds[0] : null;
};

// ---------------------------------------------------------------------
// Crear la venta
// ---------------------------------------------------------------------

const create = async (actor, input) => {
  const { barbershopId } = actor;

  // Reintento de una venta que ya se guardó: devolvemos la original, sin duplicar.
  if (input.idempotencyKey) {
    const existing = await saleModel.findIdByKey(barbershopId, input.idempotencyKey);
    if (existing) return { sale: await getById(actor, existing.id), replayed: true };
  }

  // ANTES de abrir la transacción (usa el pool): una transacción debe usar UNA sola conexión.
  const now = await getShopNow(barbershopId);
  const today = now.slice(0, 10);
  const createdAt = `${now}:00`; // la hora la pone la aplicación, en la zona de la barbería

  const { saleId, replayed } = await withTransaction(async (conn) => {
    // ⚠️ Orden de bloqueos (SIEMPRE el mismo en todo el sistema para evitar deadlocks):
    //    1) la caja   2) la cita o el cliente de la cola   3) los productos, por id ascendente.
    // La caja es la PRIMERA consulta: serializa todas las ventas de la barbería y las deja
    // en fila con los movimientos y el cierre de caja.
    const register = await registerModel.lockOpenByShop(barbershopId, conn);
    if (!register) throw AppError.conflict('No hay una caja abierta. Ábrela antes de cobrar');

    // Mismo reintento, pero ahora con la caja bloqueada: dos peticiones simultáneas con la
    // misma llave pasan la primera revisión; la segunda espera aquí y ve la venta de la primera.
    if (input.idempotencyKey) {
      const existing = await saleModel.findIdByKey(barbershopId, input.idempotencyKey, conn);
      if (existing) return { saleId: existing.id, replayed: true };
    }

    const source = await resolveSource(conn, { barbershopId, input, today });
    const clientId = await resolveClientId(conn, { barbershopId, input, source });
    const { lines, productsById } = await buildLines(conn, { barbershopId, input, source });
    const totals = computeTotals({ actor, input, lines });
    const tipBarberId = resolveTipBarberId({ input, tipCents: totals.tipCents, lines: totals.lines });
    const evidencePayments = input.payments
      .map((payment, index) => ({ index, evidenceUploadId: payment.evidenceUploadId }))
      .filter((payment) => payment.evidenceUploadId !== undefined);
    const evidenceUploads = [];

    if (evidencePayments.length > 0) {
      const shop = await paymentEvidenceModel.findShopConfig(barbershopId, conn);
      if (!shop?.payment_evidence_enabled) {
        throw AppError.forbidden('La captura de pagos no está habilitada para esta barbería');
      }
      for (const payment of evidencePayments) {
        const upload = await paymentEvidenceModel.findUsableUploadForUpdate(
          payment.evidenceUploadId,
          barbershopId,
          actor.id,
          conn
        );
        if (!upload) {
          throw AppError.badRequest('La captura de pago no existe o ya fue utilizada');
        }
        evidenceUploads.push({ index: payment.index, uploadId: upload.id });
      }
    }

    const newSaleId = await saleModel.create(
      {
        barbershopId,
        cashRegisterId: register.id,
        cashierId: actor.id,
        clientId,
        appointmentId: source.appointment ? source.appointment.id : null,
        walkinId: source.walkin ? source.walkin.id : null,
        tipBarberId,
        idempotencyKey: input.idempotencyKey ?? null,
        subtotal: fromCents(totals.subtotalCents),
        discountAmount: fromCents(totals.discountCents),
        tipAmount: fromCents(totals.tipCents),
        totalAmount: fromCents(totals.totalCents),
        createdAt,
      },
      conn
    );

    await saleModel.insertItems(newSaleId, totals.lines, conn);
    const paymentIds = await saleModel.insertPayments(newSaleId, input.payments, createdAt, conn);
    for (const evidence of evidenceUploads) {
      const result = await paymentEvidenceModel.attachToPayment(
        evidence.uploadId,
        paymentIds[evidence.index],
        conn
      );
      if (result.affectedRows !== 1) {
        throw AppError.conflict('La captura de pago ya fue utilizada en otra venta');
      }
    }

    // Stock: misma función que los ajustes manuales (5.5). Si algún producto no alcanza,
    // lanza 409 y la transacción revierte TODA la venta.
    const productLines = totals.lines
      .filter((line) => line.itemType === 'product')
      .sort((a, b) => a.productId - b.productId);

    for (const line of productLines) {
      await stockService.applyDelta(conn, {
        barbershopId,
        product: productsById.get(line.productId),
        delta: -line.quantity,
        type: 'sale',
        userId: actor.id,
        saleId: newSaleId,
      });
    }

    // Cobrar cierra la cita o la atención en la misma transacción: no se puede cobrar dos veces.
    if (source.appointment) {
      await appointmentModel.updateStatus(source.appointment.id, 'completed', null, conn);
    }
    if (source.walkin) {
      await walkinModel.close(source.walkin.id, 'done', createdAt, conn);
    }

    return { saleId: newSaleId, replayed: false };
  });

  return { sale: await getById(actor, saleId), replayed };
};

module.exports = { create, getById };