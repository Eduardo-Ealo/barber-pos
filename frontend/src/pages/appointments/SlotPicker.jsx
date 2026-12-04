import { useEffect, useState } from 'react';
import { Alert, Button, DatePicker, Empty, Spin, TimePicker, Typography } from 'antd';
import dayjs from 'dayjs';
import { appointmentsApi } from '../../api/appointments.api';
import { getErrorMessage } from '../../utils/errors';
import { todayInShop } from '../../utils/dates';

const { Text } = Typography;

/**
 * Elige fecha y hora. Los horarios libres los calcula el SERVIDOR (horario del barbero, citas,
 * clientes en atención): aquí solo se muestran. Es una consulta, no una reserva: al guardar,
 * el servidor vuelve a validar todo.
 *
 * value = 'YYYY-MM-DD HH:mm' | null. refreshKey: súbelo para volver a consultar (ej. tras un 409).
 */
export default function SlotPicker({ barberId, serviceIds, date, onDateChange, value, onChange, refreshKey = 0 }) {
  const [state, setState] = useState({ loading: false, error: null, slots: [] });
  const ready = Boolean(barberId) && serviceIds.length > 0;
  const serviceKey = serviceIds.join(',');

  useEffect(() => {
    if (!ready) return undefined;

    let cancelled = false; // descarta respuestas de consultas anteriores
    setState((prev) => ({ ...prev, loading: true, error: null }));

    appointmentsApi
      .availability({ barberId, date, serviceIds: serviceKey })
      .then((res) => {
        if (!cancelled) setState({ loading: false, error: null, slots: res.data.slots });
      })
      .catch((err) => {
        if (!cancelled) {
          setState({ loading: false, error: getErrorMessage(err, 'No se pudo consultar la disponibilidad'), slots: [] });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [ready, barberId, serviceKey, date, refreshKey]);

  const slots = ready ? state.slots : [];
  const timeOf = (dateTime) => dateTime.slice(11, 16);

  let slotsContent;
  if (!ready) {
    slotsContent = <Text type="secondary">Elige los servicios y el barbero para ver los horarios libres.</Text>;
  } else if (state.loading) {
    slotsContent = (
      <div className="flex justify-center py-4">
        <Spin />
      </div>
    );
  } else if (state.error) {
    slotsContent = <Alert type="error" showIcon title={state.error} />;
  } else if (slots.length === 0) {
    slotsContent = (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description="No hay horarios libres ese día (el barbero no trabaja, ya pasó la hora o está completo)"
      />
    );
  } else {
    slotsContent = (
      <div className="flex max-h-48 flex-wrap gap-2 overflow-y-auto">
        {slots.map((slot) => (
          <Button
            key={slot.startAt}
            size="small"
            type={value === slot.startAt ? 'primary' : 'default'}
            onClick={() => onChange(slot.startAt)}
          >
            {timeOf(slot.startAt)}
          </Button>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <DatePicker
        allowClear={false}
        value={dayjs(date)}
        format="DD/MM/YYYY"
        disabledDate={(current) => current.format('YYYY-MM-DD') < todayInShop()}
        onChange={(picked) => picked && onDateChange(picked.format('YYYY-MM-DD'))}
        style={{ width: '100%' }}
      />

      {slotsContent}

      {/* Alternativa para horas que la lista no ofrece (ej. mover una cita 10 minutos más tarde).
          El servidor valida y explica si no se puede. */}
      <div className="flex items-center gap-2">
        <Text type="secondary">¿Otra hora?</Text>
        <TimePicker
          format="HH:mm"
          minuteStep={5}
          showNow={false}
          needConfirm={false}
          disabled={!ready}
          placeholder="HH:mm"
          value={value && value.slice(0, 10) === date ? dayjs(value) : null}
          onChange={(time) => onChange(time ? `${date} ${time.format('HH:mm')}` : null)}
        />
      </div>
    </div>
  );
}