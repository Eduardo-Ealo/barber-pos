const crypto = require('crypto');

// Enlaces que no conviene usar para una barbería (evitan confusiones con secciones del sistema).
const RESERVED_SLUGS = new Set([
  'admin', 'api', 'app', 'login', 'register', 'reservar', 'reserva', 'www',
  'soporte', 'ayuda', 'public', 'static', 'assets',
]);

// Minúsculas, números y guiones simples, sin guiones al inicio ni al final.
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** "Barbería El Corte #1" -> "barberia-el-corte-1" */
const slugify = (text) =>
  String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // quita tildes
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');

/**
 * Enlace nuevo para una barbería: parte del nombre y, si ya está tomado, añade -2, -3...
 * `exists(candidate)` debe devolver true si ese enlace ya lo usa otra barbería.
 */
const generateUniqueSlug = async (name, exists) => {
  let base = slugify(name);
  if (base.length < 3 || RESERVED_SLUGS.has(base)) base = base ? `${base}-barberia` : 'barberia';

  if (!(await exists(base))) return base;
  for (let n = 2; n <= 50; n += 1) {
    const candidate = `${base}-${n}`;
    if (!(await exists(candidate))) return candidate;
  }
  return `${base}-${crypto.randomBytes(3).toString('hex')}`;
};

module.exports = { RESERVED_SLUGS, SLUG_PATTERN, slugify, generateUniqueSlug };