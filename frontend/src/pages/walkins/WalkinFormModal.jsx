import { useState } from 'react';
import { Alert, App, Button, Input, Modal, Radio, Select, Typography } from 'antd';
import { UserAddOutlined } from '@ant-design/icons';
import { walkinsApi } from '../../api/walkins.api';
import ClientSelect from '../../components/ClientSelect';
import QuickClientModal from '../../components/QuickClientModal';
import { getErrorMessage } from '../../utils/errors';

const { Text } = Typography;

function WalkinForm({ walkin, catalog, onCancel, onSaved }) {
  const { message } = App.useApp();
  const isEdit = Boolean(walkin);

  const [mode, setMode] = useState('name'); // 'name' = solo un nombre, 'client' = cliente registrado
  const [client, setClient] = useState(null);
  const [customerName, setCustomerName] = useState('');
  const [barberId, setBarberId] = useState(walkin?.barber?.id ?? null);
  const [serviceId, setServiceId] = useState(walkin?.service?.id ?? null);
  const [notes, setNotes] = useState(walkin?.notes ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [quickClientOpen, setQuickClientOpen] = useState(false);

  // Barbero y servicio se filtran entre sí para no ofrecer combinaciones imposibles.
  const barberOptions = (serviceId ? catalog.barbersForService(serviceId) : catalog.barbers).map((barber) => ({
    value: barber.id,
    label: barber.name,
  }));
  const serviceOptions = catalog.services
    .filter((service) => !barberId || catalog.performs(service.id, barberId))
    .map((service) => ({ value: service.id, label: `${service.name} · ${service.durationMinutes} min` }));

  const handleBarber = (id) => {
    setBarberId(id ?? null);
    if (id && serviceId && !catalog.performs(serviceId, id)) setServiceId(null);
  };
  const handleService = (id) => {
    setServiceId(id ?? null);
    if (id && barberId && !catalog.performs(id, barberId)) setBarberId(null);
  };

  const nameOk = customerName.trim().length >= 2;
  const whoOk = isEdit || (mode === 'client' ? Boolean(client) : nameOk);

  const handleSubmit = async () => {
    setSubmitting(true);
    setError(null);

    try {
      if (isEdit) {
        // null borra la preferencia, el servicio o las notas.
        await walkinsApi.update(walkin.id, {
          barberId: barberId ?? null,
          serviceId: serviceId ?? null,
          notes: notes.trim() || null,
        });
        message.success('Cliente actualizado');
      } else {
        await walkinsApi.create({
          ...(mode === 'client' ? { clientId: client.id } : { customerName: customerName.trim() }),
          ...(barberId ? { barberId } : {}),
          ...(serviceId ? { serviceId } : {}),
          ...(notes.trim() ? { notes: notes.trim() } : {}),
        });
        message.success('Llegada registrada');
      }
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo guardar'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {error && <Alert type="error" showIcon title={error} />}

      {isEdit ? (
        <Text>
          Cliente: <strong>{walkin.customerName}</strong>
        </Text>
      ) : (
        <div className="flex flex-col gap-2">
          <Radio.Group
            optionType="button"
            value={mode}
            onChange={(event) => setMode(event.target.value)}
            options={[
              { value: 'name', label: 'Solo el nombre' },
              { value: 'client', label: 'Cliente registrado' },
            ]}
          />
          {mode === 'name' ? (
            <Input
              placeholder="Nombre del cliente"
              maxLength={120}
              value={customerName}
              onChange={(event) => setCustomerName(event.target.value)}
              autoComplete="off"
            />
          ) : (
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <ClientSelect value={client} onChange={setClient} />
              </div>
              <Button icon={<UserAddOutlined />} onClick={() => setQuickClientOpen(true)}>
                Nuevo
              </Button>
            </div>
          )}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Text strong>Barbero que pidió</Text>
          <Select
            allowClear
            placeholder="Cualquiera"
            value={barberId ?? undefined}
            options={barberOptions}
            onChange={handleBarber}
            className="mt-1"
            style={{ width: '100%' }}
          />
        </div>
        <div>
          <Text strong>Servicio</Text>
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="Sin definir (30 min)"
            value={serviceId ?? undefined}
            options={serviceOptions}
            onChange={handleService}
            className="mt-1"
            style={{ width: '100%' }}
          />
        </div>
      </div>

      <div>
        <Text strong>Notas (opcional)</Text>
        <Input.TextArea
          rows={2}
          maxLength={255}
          showCount
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          className="mt-1"
        />
      </div>

      <div className="flex justify-end gap-2">
        <Button onClick={onCancel} disabled={submitting}>
          Cancelar
        </Button>
        <Button type="primary" disabled={!whoOk} loading={submitting} onClick={handleSubmit}>
          {isEdit ? 'Guardar cambios' : 'Registrar llegada'}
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

// walkin = null -> registrar llegada. walkin = {...} -> editar uno que sigue en espera.
export default function WalkinFormModal({ open, walkin, catalog, onCancel, onSaved }) {
  return (
    <Modal
      title={walkin ? 'Editar cliente en espera' : 'Registrar llegada'}
      open={open}
      footer={null}
      destroyOnHidden
      maskClosable={false}
      onCancel={onCancel}
    >
      {open && catalog && <WalkinForm walkin={walkin} catalog={catalog} onCancel={onCancel} onSaved={onSaved} />}
    </Modal>
  );
}