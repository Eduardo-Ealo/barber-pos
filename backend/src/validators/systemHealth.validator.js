const { z } = require('zod');

const systemHealthHistoryQuerySchema = z.object({
  range: z.enum(['24h', '7d', '30d']).default('24h'),
});

module.exports = { systemHealthHistoryQuerySchema };
