const { z } = require('zod');

const announcementSchema = z.object({
  title: z.string().trim().min(3, 'El título debe tener al menos 3 caracteres').max(120),
  message: z.string().trim().min(3, 'El mensaje debe tener al menos 3 caracteres').max(255),
});

module.exports = { announcementSchema };
