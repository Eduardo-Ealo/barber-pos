/**
 * Fechas "de pared": 'YYYY-MM-DD' y 'YYYY-MM-DD HH:mm' en la hora local de la barbería.
 * Se manejan como TEXTO y se calculan con Date en UTC solo como calculadora, para que
 * la zona horaria del servidor no pueda alterar nunca una cita.
 * El formato fijo permite comparar con < y > como si fueran cadenas.
 */

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DATETIME_RE = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})$/;

const toUtcDate = (date, time = '00:00') => new Date(`${date}T${time}:00Z`);

/** Fecha real del calendario (descarta 2026-02-31) y en un rango razonable. */
const isRealDate = (value) => {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
  const year = Number(value.slice(0, 4));
  if (year < 2000 || year > 2100) return false;
  const parsed = toUtcDate(value);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

/** Devuelve 'YYYY-MM-DD HH:mm' (minutos en pasos de 5) o null si es inválida. */
const parseLocalDateTime = (value) => {
  const match = DATETIME_RE.exec(String(value));
  if (!match) return null;

  const [, date, hours, minutes] = match;
  if (!isRealDate(date)) return null;
  if (Number(hours) > 23 || Number(minutes) > 59 || Number(minutes) % 5 !== 0) return null;

  return `${date} ${hours}:${minutes}`;
};

const addMinutes = (dateTime, minutes) => {
  const result = toUtcDate(dateTime.slice(0, 10), dateTime.slice(11, 16));
  result.setUTCMinutes(result.getUTCMinutes() + minutes);
  return result.toISOString().slice(0, 16).replace('T', ' ');
};

const addDays = (date, days) => addMinutes(`${date} 00:00`, days * 1440).slice(0, 10);

const daysBetween = (from, to) => Math.round((toUtcDate(to) - toUtcDate(from)) / 86400000);

/** 0 = domingo ... 6 = sábado (igual que barber_schedules.weekday). */
const weekdayOf = (date) => toUtcDate(date).getUTCDay();

const timeToMinutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

const minutesToTime = (total) =>
  `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;

/** "Ahora" en la zona horaria de la barbería, como 'YYYY-MM-DD HH:mm'. */
const nowInZone = (timeZone) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23', // evita que medianoche salga como "24"
  }).formatToParts(new Date());

  const get = (type) => parts.find((part) => part.type === type).value;
  return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}`;
};

module.exports = {
  isRealDate,
  parseLocalDateTime,
  addMinutes,
  addDays,
  daysBetween,
  weekdayOf,
  timeToMinutes,
  minutesToTime,
  nowInZone,
};