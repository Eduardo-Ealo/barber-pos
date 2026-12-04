import { useState } from 'react';
import { Alert, App, Button, Modal, Select, Typography } from 'antd';
import { appointmentsApi } from '../../api/appointments.api';
import { getErrorMessage } from '../../utils/errors';
import { formatDayLong, todayInShop } from '../../utils/dates';
import SlotPicker from './SlotPicker';

const { Text } = Typography;

function RescheduleForm({ appointment, catalog, onCancel, onDone }) {
  const { message } = App.useApp();

  // La duración sale de los servicios de la cita (el servidor usa la copia guardada al agendar).
  const serviceIds = appointment.services.map((service) => service.serviceId);
  const eligibleBarbers = catalog.barbers.filter((barber) =>
    serviceIds.every((serviceId) => catalog.performs(serviceId, barber.id))
  );

  const currentDate = appointment.startAt.slice(0, 10);
  const [barberId, setBarberId] = useState(
    eligibleBarbers.some((barber) => barber.id === appointment.barber.id) ? appointment.barber.id : null
  );
  const [date, setDate] = useState(currentDate < todayInShop() ? todayInShop() : currentDate);
  const [startAt, setStartAt] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async () => {
    setSubmitting(true);
    setError(null);

    try {
      await appointmentsApi.reschedule(appointment.id, { startAt, barberId });
      message.success('Cita reprogramada');
      onDone(startAt);
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo reprogramar la cita'));
      if (err.response?.status === 409) {
        setStartAt(null);
        setRefreshKey((key) => key + 1);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Text strong>{appointment.client.name}</Text>
        <br />
        <Text type="secondary">
          Actual: {formatDayLong(currentDate)}, {appointment.startAt.slice(11, 16)} con {appointment.barber.name} ·{' '}
          {appointment.services.map((service) => service.name).join(', ')} ({appointment.durationMinutes} min)
        </Text>
      </div>

      {error && <Alert type="error" showIcon title={error} />}

      <div>
        <Text strong>Barbero</Text>
        <Select
          placeholder="Elige el barbero"
          value={barberId ?? undefined}
          options={eligibleBarbers.map((barber) => ({ value: barber.id, label: barber.name }))}
          notFoundContent="Ningún barbero realiza todos los servicios de esta cita"
          onChange={(value) => {
            setBarberId(value);
            setStartAt(null);
            setError(null);
          }}
          className="mt-1"
          style={{ width: '100%' }}
        />
      </div>

      <div>
        <Text strong>Nueva fecha y hora</Text>
        <div className="mt-1">
          <SlotPicker
            barberId={barberId}
            serviceIds={serviceIds}
            date={date}
            onDateChange={(value) => {
              setDate(value);
              setStartAt(null);
              setError(null);
            }}
            value={startAt}
            onChange={setStartAt}
            refreshKey={refreshKey}
          />
        </div>
        <Text type="secondary" className="text-xs">
          La lista no muestra horarios que se crucen con la hora actual de esta misma cita: para moverla unos
          minutos, escribe la hora exacta en "¿Otra hora?".
        </Text>
      </div>

      <div className="flex justify-end gap-2">
        <Button onClick={onCancel} disabled={submitting}>
          Cancelar
        </Button>
        <Button type="primary" disabled={!barberId || !startAt} loading={submitting} onClick={handleSubmit}>
          Reprogramar
        </Button>
      </div>
    </div>
  );
}

export default function RescheduleModal({ appointment, catalog, onCancel, onDone }) {
  return (
    <Modal
      title="Reprogramar cita"
      open={Boolean(appointment)}
      footer={null}
      destroyOnHidden
      maskClosable={false}
      width={600}
      onCancel={onCancel}
    >
      {appointment && catalog && (
        <RescheduleForm appointment={appointment} catalog={catalog} onCancel={onCancel} onDone={onDone} />
      )}
    </Modal>
  );
}