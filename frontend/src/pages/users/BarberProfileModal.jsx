import { useState } from 'react';
import { Alert, App, Button, InputNumber, Modal, Typography } from 'antd';
import { usersApi } from '../../api/users.api';
import { getErrorMessage } from '../../utils/errors';

const { Text } = Typography;

function ProfileForm({ user, onCancel, onDone }) {
  const { message } = App.useApp();
  const [commission, setCommission] = useState(50);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async () => {
    setSubmitting(true);
    setError(null);

    try {
      await usersApi.addBarberProfile(user.id, { commissionPercent: commission });
      message.success('Ficha de barbero creada. Define sus servicios y su horario en Barberos');
      onDone();
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo crear la ficha de barbero'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <Alert
        type="info"
        showIcon
        title={`${user.name} seguirá siendo ${user.role === 'admin' ? 'administrador' : 'cajero'}, con los mismos permisos.`}
        description="Además podrá atender clientes: aparecerá como barbero en la agenda, la cola y el cobro, con su comisión. Es la forma de que el dueño atienda con su propia cuenta."
      />

      {error && <Alert type="error" showIcon title={error} />}

      <div>
        <Text strong>Comisión</Text>
        <InputNumber
          min={0}
          max={100}
          precision={2}
          step={5}
          suffix="%"
          value={commission}
          disabled={submitting}
          onChange={setCommission}
          className="mt-1"
          style={{ width: '100%' }}
        />
        <Text type="secondary" className="text-xs">
          Si el dueño atiende, normalmente es 0 %: el dinero ya es suyo.
        </Text>
      </div>

      <div className="flex justify-end gap-2">
        <Button onClick={onCancel} disabled={submitting}>
          Cancelar
        </Button>
        <Button type="primary" disabled={typeof commission !== 'number'} loading={submitting} onClick={handleSubmit}>
          Crear ficha de barbero
        </Button>
      </div>
    </div>
  );
}

export default function BarberProfileModal({ user, onCancel, onDone }) {
  return (
    <Modal
      title="Agregar ficha de barbero"
      open={Boolean(user)}
      footer={null}
      destroyOnHidden
      maskClosable={false}
      onCancel={onCancel}
    >
      {user && <ProfileForm user={user} onCancel={onCancel} onDone={onDone} />}
    </Modal>
  );
}