import { uuid } from './uuid';

// weekday: 0 = domingo ... 6 = sábado (igual que el backend y que Date.getDay()).
// En pantalla la semana empieza el lunes.
export const WEEK_DAYS = [
  { weekday: 1, label: 'Lunes' },
  { weekday: 2, label: 'Martes' },
  { weekday: 3, label: 'Miércoles' },
  { weekday: 4, label: 'Jueves' },
  { weekday: 5, label: 'Viernes' },
  { weekday: 6, label: 'Sábado' },
  { weekday: 0, label: 'Domingo' },
];

export const MAX_BLOCKS_PER_DAY = 4; // igual que el backend
const TIME_RE = /^([01]\d|2[0-3]):[0-5][05]$/; // HH:mm en pasos de 5 minutos (hasta las 23:55)

// Las horas viajan como TEXTO 'HH:mm', nunca como Date: un horario laboral es "las 9 de la mañana"
// en la barbería, no un instante, y un Date metería la zona horaria del navegador.
export const timeToMinutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

export const minutesToTime = (total) =>
  `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;

const emptyDayMap = () => Object.fromEntries(WEEK_DAYS.map(({ weekday }) => [weekday, []]));

/** [{ weekday, startTime, endTime }] -> { 0: [{ id, start, end }], 1: [...], ... } */
export const toDayMap = (schedule) => {
  const map = emptyDayMap();
  schedule.forEach((block) =>
    map[block.weekday].push({ id: uuid(), start: block.startTime, end: block.endTime })
  );
  Object.values(map).forEach((blocks) => blocks.sort((a, b) => a.start.localeCompare(b.start)));
  return map;
};

/** Lo que se envía al servidor: ordenado por día y por hora. */
export const toPayload = (dayMap) =>
  Object.entries(dayMap)
    .flatMap(([weekday, blocks]) =>
      blocks.map((block) => ({ weekday: Number(weekday), startTime: block.start, endTime: block.end }))
    )
    .sort((a, b) => a.weekday - b.weekday || a.startTime.localeCompare(b.startTime));

/** Mismas reglas que el servidor, para avisar antes de enviar. Devuelve { [weekday]: [mensajes] }. */
export const validateDayMap = (dayMap) => {
  const errors = {};

  WEEK_DAYS.forEach(({ weekday }) => {
    const blocks = dayMap[weekday];
    const messages = [];

    if (blocks.length > MAX_BLOCKS_PER_DAY) messages.push(`Máximo ${MAX_BLOCKS_PER_DAY} horarios por día`);

    const wellFormed = blocks.filter((block) => TIME_RE.test(block.start) && TIME_RE.test(block.end));
    if (wellFormed.length !== blocks.length) messages.push('Hay una hora inválida');

    if (wellFormed.some((block) => block.end <= block.start)) {
      messages.push('La hora de fin debe ser posterior a la de inicio');
    }

    const ordered = wellFormed.filter((block) => block.end > block.start).sort((a, b) => a.start.localeCompare(b.start));
    for (let i = 1; i < ordered.length; i += 1) {
      if (ordered[i].start < ordered[i - 1].end) {
        messages.push('Hay horarios que se cruzan');
        break;
      }
    }

    if (messages.length > 0) errors[weekday] = messages;
  });

  return errors;
};

/** Bloque nuevo: 09:00-13:00 si el día está vacío; si no, una hora después del último fin. */
export const newBlockAfter = (blocks) => {
  if (blocks.length === 0) return { id: uuid(), start: '09:00', end: '13:00' };

  const lastEnd = Math.max(...blocks.map((block) => timeToMinutes(block.end)));
  const start = Math.min(lastEnd + 60, 22 * 60);
  const end = Math.min(start + 300, 23 * 60 + 55);
  return { id: uuid(), start: minutesToTime(start), end: minutesToTime(end) };
};

/** Copia los bloques de un día a otros días (reemplaza los que tuvieran). */
export const copyDayTo = (dayMap, fromWeekday, targets) => {
  const next = { ...dayMap };
  targets.forEach((weekday) => {
    if (weekday !== fromWeekday) next[weekday] = dayMap[fromWeekday].map((block) => ({ ...block, id: uuid() }));
  });
  return next;
};