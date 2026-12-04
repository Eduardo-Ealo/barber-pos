import dayjs from 'dayjs';

// Zona horaria de la barbería. Debe coincidir con barbershops.timezone (por defecto America/Bogota).
// El backend trabaja con "hora de pared" en esa zona; calcular "hoy" con el reloj del navegador
// movería el día si el dispositivo estuviera en otra zona. Cuando exista la pantalla de
// configuración de la barbería, este valor vendrá de la API.
export const SHOP_TIMEZONE = 'America/Bogota';

const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: SHOP_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23', // evita que la medianoche salga como "24"
});

/** "Ahora" en la hora de la barbería, como 'YYYY-MM-DD HH:mm'. */
export const nowInShop = () => {
  const parts = formatter.formatToParts(new Date());
  const get = (type) => parts.find((part) => part.type === type).value;
  return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}`;
};

export const todayInShop = () => nowInShop().slice(0, 10);

// Las fechas viajan como TEXTO ('YYYY-MM-DD'): nunca con new Date('...'), que las interpretaría
// en la zona del navegador.
export const shiftDay = (date, days) => dayjs(date).add(days, 'day').format('YYYY-MM-DD');

export const formatDayLong = (date) => {
  const text = dayjs(date).format('dddd D [de] MMMM');
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export const minutesSince = (from, now) => Math.max(0, dayjs(now).diff(dayjs(from), 'minute'));

export const formatDuration = (minutes) => {
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return rest === 0 ? `${minutes / 60} h` : `${Math.floor(minutes / 60)} h ${String(rest).padStart(2, '0')} min`;
};