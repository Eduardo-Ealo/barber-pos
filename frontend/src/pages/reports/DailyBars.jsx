import { Empty, Tooltip, Typography } from 'antd';
import dayjs from 'dayjs';
import { formatDayLong } from '../../utils/dates';
import { formatMoney } from '../../utils/format';
import { toCents } from '../../utils/money';

const { Text } = Typography;

// El orden de apilado es de abajo hacia arriba.
const SEGMENTS = [
  { key: 'servicesRevenue', label: 'Servicios', className: 'bg-teal-600' },
  { key: 'productsRevenue', label: 'Productos', className: 'bg-amber-500' },
  { key: 'tipsTotal', label: 'Propinas', className: 'bg-sky-500' },
];

const dayLabel = (date, index, count) => {
  if (count <= 31) return dayjs(date).format('D');
  return index === 0 || date.endsWith('-01') ? dayjs(date).format('D MMM') : '';
};

/** Barras apiladas por día. `items` = la lista de /reports/sales-by-day. Solo CSS, sin librería. */
export default function DailyBars({ items, height = 192 }) {
  const totals = items.map((day) => toCents(day.total));
  const max = Math.max(1, ...totals);
  const minWidth = items.length * (items.length > 31 ? 12 : 26);

  if (totals.every((total) => total === 0)) {
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No hay ventas en este periodo" />;
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="overflow-x-auto pb-1">
        <div style={{ minWidth }}>
          <div className="flex items-end gap-1" style={{ height }}>
            {items.map((day, index) => {
              const total = totals[index];

              const tooltip = (
                <div className="text-xs">
                  <div className="font-semibold">{formatDayLong(day.date)}</div>
                  <div>{day.salesCount} venta(s)</div>
                  <div>Servicios: {formatMoney(day.servicesRevenue)}</div>
                  <div>Productos: {formatMoney(day.productsRevenue)}</div>
                  <div>Propinas: {formatMoney(day.tipsTotal)}</div>
                  <div className="font-semibold">Total: {formatMoney(day.total)}</div>
                </div>
              );

              return (
                <Tooltip key={day.date} title={tooltip}>
                  <div className="flex h-full min-w-0 flex-1 flex-col justify-end">
                    {/* Altura y proporciones son valores calculados, por eso van como estilo en línea. */}
                    <div
                      className="flex w-full flex-col-reverse overflow-hidden rounded-t"
                      style={{ height: `${(total * 100) / max}%` }}
                    >
                      {total > 0 &&
                        SEGMENTS.map((segment) => {
                          const value = toCents(day[segment.key]);
                          if (!value) return null;
                          return (
                            <div
                              key={segment.key}
                              className={segment.className}
                              style={{ height: `${(value * 100) / total}%` }}
                            />
                          );
                        })}
                    </div>
                    <div className="h-px w-full bg-gray-300" />
                  </div>
                </Tooltip>
              );
            })}
          </div>

          <div className="mt-1 flex gap-1">
            {items.map((day, index) => (
              <div key={day.date} className="min-w-0 flex-1 whitespace-nowrap text-center text-[10px] text-gray-500">
                {dayLabel(day.date, index, items.length)}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        {SEGMENTS.map((segment) => (
          <div key={segment.key} className="flex items-center gap-1">
            <span className={`inline-block h-3 w-3 rounded-sm ${segment.className}`} />
            <Text type="secondary" className="text-xs">
              {segment.label}
            </Text>
          </div>
        ))}
      </div>
    </div>
  );
}