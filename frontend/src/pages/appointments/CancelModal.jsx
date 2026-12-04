import { useState } from 'react';
import { Input, Modal, Typography } from 'antd';

const { Text } = Typography;

function CancelForm({ appointment, onConfirm, onClose }) {
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const trimmed = reason.trim();
  const invalid = trimmed.length > 0 && trimmed.length < 3; // el motivo es opcional, pero si se escribe, mínimo 3

  const handleOk = async () => {
    if (invalid) return;
    setSubmitting(true);
    try {
      await onConfirm(trimmed || undefined);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title="Cancelar cita"
      open
      okText="Cancelar la cita"
      cancelText="Volver"
      okButtonProps={{ danger: true, disabled: invalid }}
      confirmLoading={submitting}
      onOk={handleOk}
      onCancel={onClose}
    >
      <div className="flex flex-col gap-3">
        <Text>
          Se cancelará la cita de <strong>{appointment.client.name}</strong> de las{' '}
          {appointment.startAt.slice(11, 16)}. El horario quedará libre y la cancelación no se puede deshacer.
        </Text>
        <Input.TextArea
          rows={2}
          maxLength={255}
          showCount
          status={invalid ? 'error' : undefined}
          placeholder="Motivo (opcional). Ej. El cliente avisó que no puede venir"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
        {invalid && <Text type="danger">El motivo debe tener al menos 3 caracteres</Text>}
      </div>
    </Modal>
  );
}

// onConfirm(reason) debe devolver true si se canceló.
export default function CancelModal({ appointment, onConfirm, onClose }) {
  return appointment ? <CancelForm appointment={appointment} onConfirm={onConfirm} onClose={onClose} /> : null;
}