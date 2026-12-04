import { formatMoney } from './format';
import { toCents } from './money';

/** Arma los mapas de consulta rápida a partir de lo que devuelve la API. */
export const buildCatalog = ({ services, products, barbers, details }) => {
  // serviceId -> conjunto de barberos activos que lo realizan
  const performsMap = new Map();
  details.forEach((detail) => {
    detail.services.forEach((service) => {
      if (!service.isActive) return;
      if (!performsMap.has(service.id)) performsMap.set(service.id, new Set());
      performsMap.get(service.id).add(detail.id);
    });
  });

  return {
    services,
    products,
    barbers,
    servicesById: new Map(services.map((service) => [service.id, service])),
    productsById: new Map(products.map((product) => [product.id, product])),
    performs: (serviceId, barberId) => performsMap.get(serviceId)?.has(barberId) ?? false,
    barbersForService: (serviceId) =>
      barbers.filter((barber) => performsMap.get(serviceId)?.has(barber.id)),
  };
};

/**
 * Compara el carrito con el catálogo ACTUAL: actualiza nombres, precios y stock, y quita lo que
 * ya no existe. Devuelve las líneas nuevas y los avisos para el usuario. El servidor es quien
 * decide el precio al cobrar; esto solo evita que la pantalla muestre un total desactualizado.
 */
export const reconcileLines = (lines, catalog) => {
  const warnings = [];
  const next = [];

  for (const line of lines) {
    if (line.type === 'service') {
      const service = catalog.servicesById.get(line.refId);
      if (!service) {
        warnings.push(`"${line.name}" ya no está disponible y se quitó del carrito`);
        continue;
      }

      let barberId = line.barberId;
      if (barberId && !catalog.performs(service.id, barberId)) {
        barberId = null;
        warnings.push(`Elige de nuevo el barbero de "${service.name}": el anterior ya no lo realiza`);
      }
      if (toCents(service.price) !== toCents(line.unitPrice)) {
        warnings.push(`El precio de "${service.name}" cambió a ${formatMoney(service.price)}`);
      }
      next.push({ ...line, name: service.name, unitPrice: service.price, barberId });
    } else {
      const product = catalog.productsById.get(line.refId);
      if (!product) {
        warnings.push(`"${line.name}" ya no está disponible y se quitó del carrito`);
        continue;
      }
      if (toCents(product.price) !== toCents(line.unitPrice)) {
        warnings.push(`El precio de "${product.name}" cambió a ${formatMoney(product.price)}`);
      }
      next.push({ ...line, name: product.name, unitPrice: product.price, maxStock: product.stock });
    }
  }

  return { lines: next, warnings };
};