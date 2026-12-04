const { z } = require('zod');
const { idParamSchema, positiveInt } = require('./common.validator');

const listNotificationsQuerySchema = z.object({
  limit: positiveInt('limit debe ser un entero positivo')
    .refine((value) => value <= 50, 'El límite máximo es 50')
    .optional(),
});

module.exports = { idParamSchema, listNotificationsQuerySchema };
