import { useState } from 'react';
import { Alert, App, Button, Input, Modal, Typography } from 'antd';
import { salesApi } from '../../api/sales.api';
import { useCash } from '../../hooks/useCash';
import { getErrorMessage } from '../../utils/errors';
import { formatMoney } from '../../utils/format';

const { Text } = Typography;

function VoidForm({ sale, onCancel, onDone, onSettled }) {
  const { message } = App.useApp();
  const cash = useCash();
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const trimmed = reason.trim();

  const handleSubmit = async () => {
    setSubmitting(true);
    setError(null);

    try {
      await salesApi.voidSale(sale.id, trimmed);
      message.success('Venta anulada');
      cash.refresh(); // cambió el efectivo esperado
      onDone();
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo anular la venta'));
      if (err.response?.status === 409) {
        // Ya estaba anulada, o su caja se cerró: se vuelve a consultar para que la pantalla refleje la realidad.
        cash.refresh();
        onSettled();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <Text>
        Vas a anular la venta <strong>#{sale.id}</strong> por <strong>{formatMoney(sale.totalAmount)}</strong>.
      </Text>

      <Alert
        type="warning"
        showIcon
        title="Qué pasa al anular"
        description={
          <ul className="m-0 list-disc pl-4">
            <li>Los productos vendidos vuelven al inventario.</li>
            <li>La venta deja de contar en la caja, las comisiones y los reportes.</li>
            <li>
              {sale.appointmentId
                ? 'La cita cobrada NO se reabre.'
                : sale.walkinId
                  ? 'La atención sin cita NO se reabre.'
                  : 'No cambia ninguna cita ni atención.'}{' '}
              Para volver a cobrar, crea una venta nueva desde Cobrar.
            </li>
            <li>Solo se puede anular mientras la caja de esta venta siga abierta.</li>
            <li>No se puede deshacer.</li>
          </ul>
        }
      />

      {error && <Alert type="error" showIcon title={error} />}

      <div>
        <Text strong>Motivo de la anulación</Text>
        <Input.TextArea
          rows={3}
          maxLength={255}
          showCount
          disabled={submitting}
          status={trimmed.length > 0 && trimmed.length < 3 ? 'error' : undefined}
          placeholder="Ej. Se cobró por error el servicio equivocado"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          className="mt-1"
        />
        {trimmed.length > 0 && trimmed.length < 3 && <Text type="danger">El motivo debe tener al menos 3 caracteres</Text>}
      </div>

      <div className="flex justify-end gap-2">
        <Button onClick={onCancel} disabled={submitting}>
          Volver
        </Button>
        <Button danger type="primary" disabled={trimmed.length < 3} loading={submitting} onClick={handleSubmit}>
          Anular venta
        </Button>
      </div>
    </div>
  );
}

// sale = null -> cerrado. onDone: se anuló. onSettled: el estado cambió en otro lado y hay que recargar.
export default function VoidSaleModal({ sale, onCancel, onDone, onSettled }) {
  return (
    <Modal
      title="Anular venta"
      open={Boolean(sale)}
      footer={null}
      destroyOnHidden
      maskClosable={false}
      onCancel={onCancel}
    >
      {sale && <VoidForm sale={sale} onCancel={onCancel} onDone={onDone} onSettled={onSettled} />}
    </Modal>
  );
}