// Dinero en CENTAVOS ENTEROS para toda suma o resta (0.1 + 0.2 !== 0.3 con decimales flotantes).
// La API sigue enviando y recibiendo pesos; esto solo se usa para calcular.
export const toCents = (amount) => Math.round(Number(amount) * 100);
export const fromCents = (cents) => cents / 100;