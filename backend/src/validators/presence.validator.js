const { z } = require('zod');
const { paginationQuerySchema } = require('./common.validator');

const listOnlineUsersQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(100).optional(),
});

module.exports = { listOnlineUsersQuerySchema };
