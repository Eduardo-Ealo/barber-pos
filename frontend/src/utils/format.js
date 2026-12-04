import dayjs from 'dayjs';

// Pesos colombianos. Los montos se muestran con hasta 2 decimales, pero en pantalla casi
// siempre son enteros ($ 50.000).
const moneyFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export const formatMoney = (value) => moneyFormatter.format(Number(value ?? 0));

// El backend envía fechas 'YYYY-MM-DD HH:mm' en la hora de la barbería. Solo se formatean:
// no se convierten de zona horaria (la hora que ves es la de la barbería).
export const formatDateTime = (value) => (value ? dayjs(value).format('D MMM YYYY, HH:mm') : '—');

// Solo la fecha: 'YYYY-MM-DD' (o con hora) -> '12 nov 2026'.
export const formatDate = (value) => (value ? dayjs(value).format('D MMM YYYY') : '—');

// Teléfonos colombianos de 10 dígitos: 3001234567 -> 300 123 4567. Otros se muestran como llegan.
export const formatPhone = (value) => {
  const digits = String(value ?? '');
  return /^\d{10}$/.test(digits) ? `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}` : digits;
};

// Para buscar sin importar mayúsculas ni tildes: "jose" encuentra "José".
export const normalizeText = (value) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();