const { z } = require('zod');
const { booleanQuery, paginationQuerySchema } = require('./common.validator');

const nameField = z
  .string()
  .trim()
  .min(2, 'El nombre es obligatorio (mínimo 2 caracteres)')
  .max(80, 'Máximo 80 caracteres');

const createCategorySchema = z.object({ name: nameField });
const updateCategorySchema = z.object({ name: nameField });
const updateStatusSchema = z.object({ isActive: z.boolean() });
const listCategoriesQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(80).optional(),
  isActive: booleanQuery.optional(),
});

module.exports = {
  createCategorySchema,
  updateCategorySchema,
  updateStatusSchema,
  listCategoriesQuerySchema,
};