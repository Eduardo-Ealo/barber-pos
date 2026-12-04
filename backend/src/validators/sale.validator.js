const { z } = require('zod');
const { PAYMENT_METHODS } = require('../utils/money');

const MAX_AMOUNT = 99999999.99;
const MAX_ITEMS = 30;
const MAX_PAYMENTS = 6;

const idField = (label) => z.number().int(`${label} inválido`).positive(`${label} inválido`);

const moneyField = (label, min) =>
  z
    .number({ message: `${label} debe ser un número` })
    .min(min, min === 0 ? `${label} no puede ser negativo` : `${label} debe ser mayor a 0`)
    .max(MAX_AMOUNT, `${label} es demasiado alto`)
    .multipleOf(0.01, `${label} admite máximo 2 decimales`);

const quantityField = (max) =>
  z
    .number({ message: 'La cantidad debe ser un número' })
    .int('La cantidad debe ser un número entero')
    .min(1, 'La cantidad mínima es 1')
    .max(max, `La cantidad máxima es ${max}`)
    .default(1);

const serviceItemSchema = z.object({
  type: z.literal('service'),
  serviceId: idField('Servicio'),
  barberId: idField('Barbero').optional(), // opcional solo si se cobra una cita o un cliente de la cola
  quantity: quantityField(10),
});

const productItemSchema = z.object({
  type: z.literal('product'),
  productId: idField('Producto'),
  quantity: quantityField(1000),
});

const itemSchema = z.discriminatedUnion('type', [serviceItemSchema, productItemSchema]);

const paymentSchema = z.object({
  method: z.enum(PAYMENT_METHODS, {
    message: `method inválido. Usa: ${PAYMENT_METHODS.join(', ')}`,
  }),
  amount: moneyField('El monto del pago', 0.01),
  reference: z
    .string()
    .trim()
    .max(100, 'Máximo 100 caracteres')
    .transform((value) => (value === '' ? null : value))
    .nullable()
    .optional(),
  evidenceUploadId: idField('Captura de pago').optional(),
});

const UUID_RE = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

const createSaleSchema = z
  .object({
    items: z
      .array(itemSchema)
      .min(1, 'Agrega al menos un servicio o producto')
      .max(MAX_ITEMS, `Máximo ${MAX_ITEMS} líneas por venta`),
    clientId: idField('Cliente').optional(),
    appointmentId: idField('Cita').optional(),
    walkinId: idField('Cliente de la cola').optional(),
    discountAmount: moneyField('El descuento', 0).optional(),
    tipAmount: moneyField('La propina', 0).optional(),
    tipBarberId: idField('Barbero').nullable().optional(),
    payments: z
      .array(paymentSchema)
      .min(1, 'Indica al menos un pago')
      .max(MAX_PAYMENTS, `Máximo ${MAX_PAYMENTS} pagos por venta`),
    // La pantalla genera un UUID al abrir el cobro y lo reenvía igual si reintenta.
    idempotencyKey: z
      .string()
      .trim()
      .regex(UUID_RE, 'idempotencyKey debe ser un UUID')
      .transform((value) => value.toLowerCase())
      .optional(),
  })
  .superRefine((sale, ctx) => {
    if (sale.appointmentId !== undefined && sale.walkinId !== undefined) {
      ctx.addIssue({
        code: 'custom',
        message: 'Cobra una cita o un cliente de la cola, no ambos',
        path: ['walkinId'],
      });
    }

    const productIds = sale.items.filter((i) => i.type === 'product').map((i) => i.productId);
    if (new Set(productIds).size !== productIds.length) {
      ctx.addIssue({
        code: 'custom',
        message: 'Hay productos repetidos: suma las cantidades en una sola línea',
        path: ['items'],
      });
    }

    const evidenceIds = sale.payments
      .map((payment) => payment.evidenceUploadId)
      .filter((id) => id !== undefined);
    if (new Set(evidenceIds).size !== evidenceIds.length) {
      ctx.addIssue({
        code: 'custom',
        message: 'No puedes adjuntar la misma captura a más de un pago',
        path: ['payments'],
      });
    }
  });

module.exports = { createSaleSchema };