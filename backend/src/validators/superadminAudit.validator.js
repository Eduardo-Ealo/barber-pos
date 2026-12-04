const { z } = require('zod');
const { paginationQuerySchema } = require('./common.validator');

const auditActions = [
  'plan.created',
  'plan.updated',
  'payment_evidence.enabled',
  'payment_evidence.disabled',
  'subscription.activated',
  'subscription.renewed',
  'subscription.plan_changed',
  'subscription.suspended',
  'payment_request.approved',
  'payment_request.rejected',
];

const platformAuditQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(120, 'La búsqueda no puede superar 120 caracteres').optional(),
  action: z.enum(auditActions).optional(),
});

module.exports = { platformAuditQuerySchema };
