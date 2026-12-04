/**
 * Dinero en CENTAVOS ENTEROS para toda suma o resta. Sumar decimales con coma flotante
 * da errores de redondeo (0.1 + 0.2 !== 0.3); con enteros no pasa.
 * En la BD y en la API el dinero sigue siendo DECIMAL(12,2); se convierte solo para calcular.
 */
const toCents = (amount) => Math.round(Number(amount) * 100);
const fromCents = (cents) => cents / 100;

// Mismos valores que el ENUM payments.method.
const PAYMENT_METHODS = ['cash', 'card', 'transfer', 'nequi', 'daviplata', 'other'];

/**
 * Reparte `totalCents` entre varias líneas en proporción a `weights`, SIN perder ni
 * inventar centavos: el resultado siempre suma exactamente `totalCents`.
 * Método del "resto mayor": cada línea recibe la parte entera de su proporción y los
 * centavos sobrantes van a las líneas con mayor fracción (si empatan, la primera).
 * Se usa BigInt porque total × peso puede superar el rango seguro de Number.
 */
const allocateProportionally = (totalCents, weights) => {
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0);
  if (totalCents === 0 || weightSum === 0) return weights.map(() => 0);

  const total = BigInt(totalCents);
  const sum = BigInt(weightSum);

  const shares = weights.map((weight) => {
    const product = total * BigInt(weight);
    return { base: product / sum, remainder: product % sum };
  });

  const allocated = shares.reduce((acc, share) => acc + share.base, 0n);
  const leftover = Number(total - allocated);

  const order = shares
    .map((share, index) => ({ index, remainder: share.remainder }))
    .sort((a, b) =>
      a.remainder === b.remainder ? a.index - b.index : a.remainder > b.remainder ? -1 : 1
    );

  const result = shares.map((share) => Number(share.base));
  for (let k = 0; k < leftover; k += 1) result[order[k].index] += 1;
  return result;
};

module.exports = { toCents, fromCents, PAYMENT_METHODS, allocateProportionally };