const { z } = require('zod');
const { paginationQuerySchema, positiveInt } = require('./common.validator');

const shopListQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(120).optional(),
});

const planIdParamSchema = z.object({ planId: positiveInt('ID de plan inválido') });
const shopIdParamSchema = z.object({ shopId: positiveInt('ID de barbería inválido') });

const planSchema = z.object({
  name: z.string().trim().min(2, 'El nombre del plan es obligatorio').max(80),
  description: z.string().trim().max(255).optional(),
  durationMonths: z.number().int().min(1).max(36),
  priceCop: z.number().int().min(1).max(1000000000),
  isActive: z.boolean().optional().default(true),
});

const activationSchema = z.object({
  planId: z.number().int().positive(),
  reference: z.string().trim().min(3).max(100),
  notes: z.string().trim().max(255).optional(),
});

const paymentRequestSchema = z.object({
  planId: z.number().int().positive(),
  reference: z.string().trim().min(3).max(100),
  notes: z.string().trim().max(255).optional(),
});

const paymentRequestIdParamSchema = z.object({
  requestId: positiveInt('ID de solicitud inválido'),
});

const paymentRequestListQuerySchema = paginationQuerySchema.extend({
  status: z.enum(['pending', 'approved', 'rejected']).optional().default('pending'),
});

const paymentRequestRejectionSchema = z.object({
  reason: z.string().trim().min(3).max(255),
});

const suspendSchema = z.object({
  reason: z.string().trim().min(3).max(255),
});

const paymentEvidenceSettingSchema = z.object({
  enabled: z.boolean(),
});

module.exports = {
  shopListQuerySchema,
  planIdParamSchema,
  shopIdParamSchema,
  planSchema,
  activationSchema,
  paymentRequestSchema,
  paymentRequestIdParamSchema,
  paymentRequestListQuerySchema,
  paymentRequestRejectionSchema,
  suspendSchema,
  paymentEvidenceSettingSchema,
};
