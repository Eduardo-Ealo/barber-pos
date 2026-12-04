// Única fuente de verdad de los roles. Deben coincidir con el ENUM de users.role.
const ROLES = Object.freeze({
  ADMIN: 'admin',
  CASHIER: 'cashier',
  BARBER: 'barber',
  SUPERADMIN: 'superadmin',
});

module.exports = { ROLES };