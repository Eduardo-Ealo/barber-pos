// Decisiones de negocio configurables en un solo lugar.

// El barbero NO ve precios. Cambia a true si quieres lo contrario.
// (Pendiente: unificar con las constantes de client.service y service.service.)
const BARBERS_SEE_PRICES = false;

// Cierre de caja "ciego": mientras la caja está abierta, el cajero NO ve cuánto efectivo
// debería haber. Debe contar primero; al cerrar, el sistema le muestra la diferencia.
// El administrador siempre ve todo.
const BLIND_CLOSE_FOR_CASHIERS = true;

// Descuento máximo que puede dar un CAJERO, como % del subtotal de la venta.
// Más que eso exige un administrador. Pon 0 si solo el admin debe dar descuentos.
const MAX_DISCOUNT_PERCENT_FOR_CASHIERS = 10;

module.exports = {
  BARBERS_SEE_PRICES,
  BLIND_CLOSE_FOR_CASHIERS,
  MAX_DISCOUNT_PERCENT_FOR_CASHIERS,
};