import { useState } from 'react';
import { Alert, App, Button, Input, Modal, Select, Typography } from 'antd';
import { UserAddOutlined } from '@ant-design/icons';
import { appointmentsApi } from '../../api/appointments.api';
import ClientSelect from '../../components/ClientSelect';
import QuickClientModal from '../../components/QuickClientModal';
import { getErrorMessage } from '../../utils/errors';
import { formatMoney } from '../../utils/format';
import { formatDayLong } from '../../utils/dates';
import { fromCents, toCents } from '../../utils/money';
import SlotPicker from './SlotPicker';

const { Text } = Typography;
const MAX_SERVICES = 5; // igual que el backend

function BookingForm({ catalog, defaultDate, defaultBarberId, onCancel, onCreated }) {
  const { message } = App.useApp();

  const [client, setClient] = useState(null);
  const [serviceIds, setServiceIds] = useState([]);
  const [barberId, setBarberId] = useState(defaultBarberId ?? null);
  const [date, setDate] = useState(defaultDate);
  const [startAt, setStartAt] = useState(null);
  const [notes, setNotes] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [quickClientOpen, setQuickClientOpen] = useState(false);

  // Solo los barberos que realizan TODOS los servicios elegidos.
  const eligibleBarbers = catalog.barbers.filter((barber) =>
    serviceIds.every((serviceId) => catalog.performs(serviceId, barber.id))
  );

  const chosen = serviceIds.map((id) => catalog.servicesById.get(id)).filter(Boolean);
  const totalMinutes = chosen.reduce((sum, service) => sum + service.durationMinutes, 0);
  const totalCents = chosen.reduce((sum, service) => sum + toCents(service.price), 0);

  const canSubmit = Boolean(client && serviceIds.length > 0 && barberId && startAt);

  // Cada cambio que afecta los horarios borra la hora elegida: ya no es válida.
  const handleServices = (ids) => {
    setServiceIds(ids);
    if (barberId && !ids.every((id) => catalog.performs(id, barberId))) setBarberId(null);
    setStartAt(null);
    setError(null);
  };
  const handleBarber = (id) => {
    setBarberId(id ?? null);
    setStartAt(null);
    setError(null);
  };
  const handleDate = (value) => {
    setDate(value);
    setStartAt(null);
    setError(null);
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setError(null);

    try {
      await appointmentsApi.create({
        clientId: client.id,
        barberId,
        startAt,
        serviceIds,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      message.success('Cita agendada');
      onCreated(startAt);
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo agendar la cita'));
      if (err.response?.status === 409) {
        // El horario ya no está libre (otra persona lo tomó): se vuelve a consultar y se conserva el resto.
        setStartAt(null);
        setRefreshKey((key) => key + 1);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {error && <Alert type="error" showIcon title={error} />}

      <div>
        <Text strong>Cliente</Text>
        <div className="mt-1 flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <ClientSelect value={client} onChange={setClient} />
          </div>
          <Button icon={<UserAddOutlined />} onClick={() => setQuickClientOpen(true)}>
            Nuevo
          </Button>
        </div>
      </div>

      <div>
        <Text strong>Servicios</Text>
        <Select
          mode="multiple"
          showSearch
          optionFilterProp="label"
          maxCount={MAX_SERVICES}
          placeholder="Elige uno o más servicios"
          value={serviceIds}
          options={catalog.services.map((service) => ({
            value: service.id,
            label: `${service.name} · ${service.durationMinutes} min`,
          }))}
          onChange={handleServices}
          className="mt-1"
          style={{ width: '100%' }}
        />
        {chosen.length > 0 && (
          <Text type="secondary" className="text-xs">
            Duración total: {totalMinutes} min · Total estimado: {formatMoney(fromCents(totalCents))}
          </Text>
        )}
      </div>

      <div>
        <Text strong>Barbero</Text>
        <Select
          allowClear
          placeholder={serviceIds.length === 0 ? 'Primero elige los servicios' : 'Elige el barbero'}
          disabled={serviceIds.length === 0}
          value={barberId ?? undefined}
          options={eligibleBarbers.map((barber) => ({ value: barber.id, label: barber.name }))}
          notFoundContent="Ningún barbero realiza todos esos servicios"
          onChange={handleBarber}
          className="mt-1"
          style={{ width: '100%' }}
        />
      </div>

      <div>
        <Text strong>Fecha y hora</Text>
        <div className="mt-1">
          <SlotPicker
            barberId={barberId}
            serviceIds={serviceIds}
            date={date}
            onDateChange={handleDate}
            value={startAt}
            onChange={setStartAt}
            refreshKey={refreshKey}
          />
        </div>
        {startAt && (
          <Alert
            type="success"
            showIcon
            className="mt-3"
            title={`${formatDayLong(startAt.slice(0, 10))}, ${startAt.slice(11, 16)}`}
          />
        )}
      </div>

      <div>
        <Text strong>Notas (opcional)</Text>
        <Input.TextArea
          rows={2}
          maxLength={255}
          showCount
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Ej. Degradado bajo, máquina 2"
          className="mt-1"
        />
      </div>

      <div className="flex justify-end gap-2">
        <Button onClick={onCancel} disabled={submitting}>
          Cancelar
        </Button>
        <Button type="primary" disabled={!canSubmit} loading={submitting} onClick={handleSubmit}>
          Agendar cita
        </Button>
      </div>

      <QuickClientModal
        open={quickClientOpen}
        onCancel={() => setQuickClientOpen(false)}
        onCreated={(created) => {
          setClient(created);
          setQuickClientOpen(false);
        }}
      />
    </div>
  );
}

// El formulario se monta al abrir y se destruye al cerrar: cada cita empieza limpia.
export default function AppointmentFormModal({ open, catalog, defaultDate, defaultBarberId, onCancel, onCreated }) {
  return (
    <Modal
      title="Nueva cita"
      open={open}
      footer={null}
      destroyOnHidden
      maskClosable={false}
      width={640}
      onCancel={onCancel}
    >
      {open && catalog && (
        <BookingForm
          catalog={catalog}
          defaultDate={defaultDate}
          defaultBarberId={defaultBarberId}
          onCancel={onCancel}
          onCreated={onCreated}
        />
      )}
    </Modal>
  );
}