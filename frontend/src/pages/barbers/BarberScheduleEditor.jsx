import { useMemo, useState } from 'react';
import { Alert, App, Button, Dropdown, Tag, TimePicker, Typography } from 'antd';
import { CopyOutlined, DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { barbersApi } from '../../api/barbers.api';
import { getErrorMessage } from '../../utils/errors';
import {
  MAX_BLOCKS_PER_DAY,
  WEEK_DAYS,
  copyDayTo,
  newBlockAfter,
  toDayMap,
  toPayload,
  validateDayMap,
} from '../../utils/schedule';

const { Text } = Typography;

const COPY_TARGETS = {
  weekdays: { label: 'Lunes a viernes', days: [1, 2, 3, 4, 5] },
  week: { label: 'Lunes a sábado', days: [1, 2, 3, 4, 5, 6] },
  all: { label: 'Todos los días', days: [0, 1, 2, 3, 4, 5, 6] },
};
const copyMenuItems = Object.entries(COPY_TARGETS).map(([key, { label }]) => ({ key, label }));

const toTime = (value) => dayjs(`2000-01-01 ${value}`); // solo para el selector: la hora viaja como texto

/**
 * Editor del horario semanal. Se monta con `key` ligada al horario guardado: cuando cambia (por
 * ejemplo, después de guardar), el editor nace de nuevo con lo que quedó en el servidor.
 */
export default function BarberScheduleEditor({ barber, onSaved }) {
  const { message } = App.useApp();
  const [initial] = useState(() => toDayMap(barber.schedule));
  const [dayMap, setDayMap] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const errors = useMemo(() => validateDayMap(dayMap), [dayMap]);
  const hasErrors = Object.keys(errors).length > 0;
  const dirty = JSON.stringify(toPayload(dayMap)) !== JSON.stringify(toPayload(initial));

  const updateDay = (weekday, blocks) => {
    setDayMap((current) => ({ ...current, [weekday]: blocks }));
    setError(null);
  };

  const updateBlock = (weekday, id, patch) =>
    updateDay(
      weekday,
      dayMap[weekday].map((block) => (block.id === id ? { ...block, ...patch } : block))
    );

  const handleCopy = (weekday, key) => {
    setDayMap((current) => copyDayTo(current, weekday, COPY_TARGETS[key].days));
    setError(null);
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);

    try {
      const res = await barbersApi.setSchedule(barber.id, toPayload(dayMap));
      message.success('Horario guardado');
      onSaved(res.data);
    } catch (err) {
      const details = err.response?.data?.errors?.map((item) => item.message) ?? [];
      const text = getErrorMessage(err, 'No se pudo guardar el horario');
      setError(details.length > 0 ? `${text}: ${details.join('. ')}` : text);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <Alert
        type="info"
        showIcon
        title="Un día sin horarios es día libre. Puedes poner turnos partidos (por ejemplo, 09:00–13:00 y 14:00–19:00)."
        description="Los cambios no afectan a las citas que ya están agendadas."
      />

      {error && <Alert type="error" showIcon title={error} />}

      {WEEK_DAYS.map(({ weekday, label }) => {
        const blocks = dayMap[weekday];
        const dayErrors = errors[weekday];

        return (
          <div key={weekday} className="rounded-lg border border-gray-200 p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Text strong>{label}</Text>
                {blocks.length === 0 && <Tag className="mr-0">Día libre</Tag>}
              </div>
              <div className="flex gap-1">
                <Dropdown
                  disabled={blocks.length === 0}
                  menu={{ items: copyMenuItems, onClick: ({ key }) => handleCopy(weekday, key) }}
                  trigger={['click']}
                >
                  <Button size="small" icon={<CopyOutlined />} disabled={blocks.length === 0}>
                    Copiar a…
                  </Button>
                </Dropdown>
                <Button
                  size="small"
                  icon={<PlusOutlined />}
                  disabled={blocks.length >= MAX_BLOCKS_PER_DAY}
                  onClick={() => updateDay(weekday, [...blocks, newBlockAfter(blocks)])}
                >
                  Agregar horario
                </Button>
              </div>
            </div>

            {blocks.map((block) => (
              <div key={block.id} className="mb-2 flex items-center gap-2">
                <TimePicker.RangePicker
                  format="HH:mm"
                  minuteStep={5}
                  needConfirm={false}
                  allowClear={false}
                  value={[toTime(block.start), toTime(block.end)]}
                  onChange={(values) => {
                    if (values && values[0] && values[1]) {
                      updateBlock(weekday, block.id, {
                        start: values[0].format('HH:mm'),
                        end: values[1].format('HH:mm'),
                      });
                    }
                  }}
                />
                <Button
                  type="text"
                  danger
                  icon={<DeleteOutlined />}
                  aria-label="Quitar horario"
                  onClick={() =>
                    updateDay(
                      weekday,
                      blocks.filter((item) => item.id !== block.id)
                    )
                  }
                />
              </div>
            ))}

            {dayErrors && (
              <Text type="danger" className="text-xs">
                {dayErrors.join(' · ')}
              </Text>
            )}
          </div>
        );
      })}

      <div className="flex justify-end gap-2">
        <Button
          disabled={!dirty || saving}
          onClick={() => {
            setDayMap(initial);
            setError(null);
          }}
        >
          Descartar cambios
        </Button>
        <Button type="primary" disabled={!dirty || hasErrors} loading={saving} onClick={handleSave}>
          Guardar horario
        </Button>
      </div>
    </div>
  );
}