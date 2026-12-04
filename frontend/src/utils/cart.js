import { fromCents, toCents } from './money';

export const MAX_SERVICE_QTY = 10;
export const MAX_PRODUCT_QTY = 1000;

export const lineTotalCents = (line) => toCents(line.unitPrice) * line.quantity;

/** Totales en centavos. Son informativos: el servidor los recalcula al cobrar. */
export const cartTotals = ({ lines, discount, tip }) => {
  const subtotal = lines.reduce((sum, line) => sum + lineTotalCents(line), 0);
  const discountCents = Math.min(toCents(discount || 0), subtotal);
  const tipCents = toCents(tip || 0);
  return {
    subtotal,
    discount: discountCents,
    tip: tipCents,
    total: subtotal - discountCents + tipCents,
  };
};

/** Motivos por los que todavía no se puede cobrar (se muestran al cajero). */
export const getCartIssues = (cart) => {
  if (cart.lines.length === 0) return ['Agrega al menos un servicio o producto'];

  const issues = [];

  if (cart.lines.some((line) => line.type === 'service' && !line.barberId)) {
    issues.push('Elige el barbero de cada servicio');
  }
  cart.lines
    .filter((line) => line.type === 'product' && line.quantity > line.maxStock)
    .forEach((line) =>
      issues.push(
        line.maxStock > 0
          ? `Solo quedan ${line.maxStock} unidad(es) de "${line.name}"`
          : `"${line.name}" está agotado`
      )
    );

  const { total } = cartTotals(cart);
  if (total <= 0) issues.push('El total debe ser mayor a $ 0');
  else if (total % 100 !== 0) issues.push('El total tiene centavos: este cobro solo trabaja con pesos enteros');

  return issues;
};

/** Cuerpo de POST /sales (sin la llave de idempotencia). Solo ids y cantidades: nunca precios. */
export const buildSalePayload = (cart, payments) => {
  const totals = cartTotals(cart);

  const payload = {
    items: cart.lines.map((line) =>
      line.type === 'service'
        ? { type: 'service', serviceId: line.refId, barberId: line.barberId, quantity: line.quantity }
        : { type: 'product', productId: line.refId, quantity: line.quantity }
    ),
    payments: payments.map((payment) => ({
      method: payment.method,
      amount: payment.amount,
      ...(payment.reference ? { reference: payment.reference } : {}),
      ...(payment.evidenceUploadId ? { evidenceUploadId: payment.evidenceUploadId } : {}),
    })),
  };

  if (cart.client) payload.clientId = cart.client.id;
  if (cart.source?.type === 'appointment') payload.appointmentId = cart.source.id;
  if (cart.source?.type === 'walkin') payload.walkinId = cart.source.id;
  if (totals.discount > 0) payload.discountAmount = fromCents(totals.discount);
  if (totals.tip > 0) {
    payload.tipAmount = fromCents(totals.tip);
    // undefined = automático (el servidor decide); null = "sin barbero"; número = ese barbero.
    if (cart.tipBarberId !== undefined) payload.tipBarberId = cart.tipBarberId;
  }

  return payload;
};