import { useState } from 'react';
import { Alert, App, Button, Modal, Select, Typography } from 'antd';
import { walkinsApi } from '../../api/walkins.api';
import { getErrorMessage } from '../../utils/errors';

const { Text } = Typography;

function StartForm({ walkin, catalog, busyBarberIds, onCancel, onStarted }) {
  const { message, modal } = App.useApp();

  const candidates = walkin.service ? catalog.barbersForService(walkin.service.id) : catalog.barbers;
  const preferredId = walkin.barber?.id ?? null;
  const [barberId, setBarberId] = useState(
    preferredId && !busyBarberIds.includes(preferredId) ? preferredId : null
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const start = async (force) => {
    setSubmitting(true);
    setError(null);

    try {
      await walkinsApi.start(walkin.id, { barberId, ...(force ? { force: true } : {}) });
      message.success('Atención iniciada');
      onStarted();
    } catch (err) {
      if (err.response?.status === 409 && !force) {
        // Avisos "blandos" del servidor (turno saltado, otro barbero, cita próxima): se muestra
        // su mensaje tal cual y se deja decidir. Que un barbero ya esté atendiendo NO se puede
        // forzar, por eso esos barberos aparecen bloqueados en la lista.
        modal.confirm({
          title: 'El sistema avisa',
          content: getErrorMessage(err),
          okText: 'Atender igual',
          cancelText: 'Volver',
          onOk: () => start(true),
        });
      } else {
        setError(getErrorMessage(err, 'No se pudo iniciar la atención'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Text strong>{walkin.customerName}</Text>
        <br />
        <Text type="secondary">
          {walkin.service ? walkin.service.name : 'Sin servicio definido (se estiman 30 min)'}
          {walkin.barber ? ` · pidió a ${walkin.barber.name}` : ''}
        </Text>
      </div>

      {error && <Alert type="error" showIcon title={error} />}

      <div>
        <Text strong>Barbero que lo atenderá</Text>
        <Select
          placeholder="Elige el barbero"
          value={barberId ?? undefined}
          options={candidates.map((barber) => {
            const busy = busyBarberIds.includes(barber.id);
            return {
              value: barber.id,
              disabled: busy,
              label: `${barber.name}${busy ? ' (ocupado)' : ''}${barber.id === preferredId ? ' (el que pidió)' : ''}`,
            };
          })}
          notFoundContent="Ningún barbero realiza ese servicio"
          onChange={setBarberId}
          className="mt-1"
          style={{ width: '100%' }}
        />
      </div>

      <div className="flex justify-end gap-2">
        <Button onClick={onCancel} disabled={submitting}>
          Cancelar
        </Button>
        <Button type="primary" disabled={!barberId} loading={submitting} onClick={() => start(false)}>
          Iniciar atención
        </Button>
      </div>
    </div>
  );
}

export default function StartWalkinModal({ walkin, catalog, busyBarberIds, onCancel, onStarted }) {
  return (
    <Modal
      title="Iniciar atención"
      open={Boolean(walkin)}
      footer={null}
      destroyOnHidden
      maskClosable={false}
      onCancel={onCancel}
    >
      {walkin && catalog && (
        <StartForm
          walkin={walkin}
          catalog={catalog}
          busyBarberIds={busyBarberIds}
          onCancel={onCancel}
          onStarted={onStarted}
        />
      )}
    </Modal>
  );
}