import dayjs from 'dayjs';
import { shiftDay, todayInShop } from './dates';

export const MAX_RANGE_DAYS = 93; // igual que el backend

// Los dos extremos cuentan: del 1 al 3 son 3 días.
export const rangeDays = (from, to) => dayjs(to).diff(dayjs(from), 'day') + 1;

export const lastDaysRange = (days) => {
  const today = todayInShop();
  return { from: shiftDay(today, -(days - 1)), to: today };
};

export const monthToDateRange = () => {
  const today = todayInShop();
  return { from: `${today.slice(0, 8)}01`, to: today };
};

/** Atajos del selector de fechas. Siempre en la hora de la barbería, no en la del navegador. */
export const buildPresets = () => {
  const today = todayInShop();
  const yesterday = shiftDay(today, -1);
  const lastMonthStart = dayjs(today).subtract(1, 'month').startOf('month');

  return [
    { label: 'Hoy', value: [dayjs(today), dayjs(today)] },
    { label: 'Ayer', value: [dayjs(yesterday), dayjs(yesterday)] },
    { label: 'Últimos 7 días', value: [dayjs(shiftDay(today, -6)), dayjs(today)] },
    { label: 'Últimos 30 días', value: [dayjs(shiftDay(today, -29)), dayjs(today)] },
    { label: 'Este mes', value: [dayjs(`${today.slice(0, 8)}01`), dayjs(today)] },
    { label: 'Mes pasado', value: [lastMonthStart, lastMonthStart.endOf('month')] },
  ];
};