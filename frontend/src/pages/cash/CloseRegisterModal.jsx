import { useState } from 'react';
import { Alert, Form, Input, Modal, Typography } from 'antd';
import MoneyInput from '../../components/MoneyInput';
import { formatMoney } from '../../utils/format';

const { Text } = Typography;

/** onSubmit({ countedAmount, notes }) debe devolver true si cerró la caja. */
export default function CloseRegisterModal({ open, register, onCancel, onSubmit }) {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const counted = Form.useWatch('countedAmount', form);

  // undefined = cierre ciego: el servidor no envió el efectivo esperado.
  const expected = register?.expectedCash;
  const difference =
    expected !== undefined && typeof counted === 'number'
      ? Math.round((counted - expected) * 100) / 100
      : null;

  const handleOk = async () => {
    let values;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({ countedAmount: values.countedAmount, notes: values.notes?.trim() || undefined });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title="Cerrar caja"
      open={open}
      okText="Cerrar caja"
      cancelText="Cancelar"
      okButtonProps={{ danger: true }}
      confirmLoading={submitting}
      onOk={handleOk}
      onCancel={onCancel}
      afterClose={() => form.resetFields()}
      forceRender
    >
      <div className="flex flex-col gap-3">
        <Text>
          Cuenta el efectivo que hay <strong>físicamente</strong> en la caja (incluida la base inicial) y escríbelo aquí.
        </Text>

        {expected !== undefined && (
          <Text type="secondary">Esperado según el sistema: {formatMoney(expected)}</Text>
        )}

        <Form form={form} layout="vertical" requiredMark={false}>
          <Form.Item
            name="countedAmount"
            label="Efectivo contado"
            rules={[{ required: true, message: 'Ingresa el efectivo contado' }]}
          >
            <MoneyInput />
          </Form.Item>

          <Form.Item name="notes" label="Notas del cierre (opcional)" rules={[{ max: 255, message: 'Máximo 255 caracteres' }]}>
            <Input.TextArea rows={2} maxLength={255} showCount />
          </Form.Item>
        </Form>

        {difference !== null && (
          <Alert
            showIcon
            type={difference === 0 ? 'success' : difference < 0 ? 'error' : 'warning'}
            title={
              difference === 0
                ? 'La caja cuadra'
                : difference < 0
                  ? `Faltan ${formatMoney(-difference)}`
                  : `Sobran ${formatMoney(difference)}`
            }
          />
        )}

        <Alert type="warning" showIcon title="Esta acción no se puede deshacer." />
      </div>
    </Modal>
  );
}