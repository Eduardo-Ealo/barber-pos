import { useEffect, useState } from 'react';
import { Alert, Button, DatePicker, Empty, Spin, Typography } from 'antd';
import { LeftOutlined, RightOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { publicApi } from '../../api/public.api';
import { formatDayLong, shiftDay } from '../../utils/dates';
import { getErrorMessage } from '../../utils/errors';

const { Text } = Typography;

const PERIODS = [
  { key: 'morning', label: 'Mañana', test: (hour) => hour < 12 },
  { key: 'afternoon', label: 'Tarde', test: (hour) => hour >= 12 && hour < 18 },
  { key: 'evening', label: 'Noche', test: (hour) => hour >= 18 },
];

/** Las fechas límite (today / maxDate) vienen del SERVIDOR, en la hora de la barbería. */
export default function DateTimeStep({
  slug,
  shop,
  services,
  barber,
  date,
  onDate,
  startAt,
  onPick,
  notice,
  refreshKey,
  onBack,
  onNext,
}) {
  const [state, setState] = useState({ loading: true, error: null, slots: [] });
  const serviceKey = services.map((service) => service.id).join(',');
  const barberId = barber?.id;

  useEffect(() => {
    let cancelled = false; // descarta respuestas de consultas anteriores si cambió la fecha o el barbero

    setState((prev) => ({ ...prev, loading: true, error: null }));
    publicApi
      .availability(slug, { serviceIds: services.map((service) => service.id), date, barberId })
      .then((res) => {
        if (!cancelled) setState({ loading: false, error: null, slots: res.data.slots });
      })
      .catch((err) => {
        if (!cancelled) {
          setState({ loading: false, error: getErrorMessage(err, 'No se pudieron cargar los horarios'), slots: [] });
        }
      });

    return () => {
      cancelled = true;
    };
    // `services` se deriva de la selección; solo se vuelve a pedir si cambian los servicios.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, serviceKey, barberId, date, refreshKey]);

  const hourOf = (dateTime) => Number(dateTime.slice(11, 13));
  const groups = PERIODS.map((period) => ({
    ...period,
    slots: state.slots.filter((slot) => period.test(hourOf(slot.startAt))),
  })).filter((group) => group.slots.length > 0);

  return (
    <div className="flex flex-col gap-4">
      {notice && <Alert type="warning" showIcon title={notice} />}

      <div className="flex items-center gap-2">
        <Button
          icon={<LeftOutlined />}
          aria-label="Día anterior"
          disabled={date <= shop.today}
          onClick={() => onDate(shiftDay(date, -1))}
        />
        <DatePicker
          allowClear={false}
          inputReadOnly // en el celular no abre el teclado
          value={dayjs(date)}
          format="DD/MM/YYYY"
          disabledDate={(current) => {
            const day = current.format('YYYY-MM-DD');
            return day < shop.today || day > shop.maxDate;
          }}
          onChange={(picked) => picked && onDate(picked.format('YYYY-MM-DD'))}
          style={{ flex: 1 }}
        />
        <Button
          icon={<RightOutlined />}
          aria-label="Día siguiente"
          disabled={date >= shop.maxDate}
          onClick={() => onDate(shiftDay(date, 1))}
        />
      </div>

      <Text strong>{formatDayLong(date)}</Text>

      {state.loading ? (
        <div className="flex justify-center py-8">
          <Spin />
        </div>
      ) : state.error ? (
        <Alert type="error" showIcon title={state.error} />
      ) : groups.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="No hay horarios libres ese día. Prueba con otro día."
        />
      ) : (
        <div className="flex flex-col gap-4">
          {groups.map((group) => (
            <div key={group.key}>
              <Text type="secondary" className="mb-2 block text-xs uppercase tracking-wide">
                {group.label}
              </Text>
              <div className="flex flex-wrap gap-2">
                {group.slots.map((slot) => (
                  <Button
                    key={slot.startAt}
                    type={startAt === slot.startAt ? 'primary' : 'default'}
                    onClick={() => onPick(slot.startAt)}
                  >
                    {slot.startAt.slice(11, 16)}
                  </Button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex justify-between gap-2 border-t border-gray-200 pt-3">
        <Button onClick={onBack}>Volver</Button>
        <Button type="primary" size="large" disabled={!startAt} onClick={onNext}>
          Continuar
        </Button>
      </div>
    </div>
  );
}