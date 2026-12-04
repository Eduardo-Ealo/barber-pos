import { useState } from 'react';
import { Alert, Form, Input, Modal } from 'antd';
import MoneyInput from '../../components/MoneyInput';

/** onSubmit({ type, amount, concept }) debe devolver true si se guardó. */
export default function MovementModal({ open, type, onCancel, onSubmit }) {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const isExpense = type === 'expense';

  const handleOk = async () => {
    let values;
    try {
      values = await form.validateFields();
    } catch {
      return; // antd ya marcó los campos con error
    }

    setSubmitting(true);
    try {
      await onSubmit({ type, amount: values.amount, concept: values.concept.trim() });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={isExpense ? 'Registrar egreso' : 'Registrar ingreso'}
      open={open}
      okText="Guardar"
      cancelText="Cancelar"
      okButtonProps={{ danger: isExpense }}
      confirmLoading={submitting}
      onOk={handleOk}
      onCancel={onCancel}
      afterClose={() => form.resetFields()}
      forceRender
    >
      <Form form={form} layout="vertical" requiredMark={false}>
        {isExpense && (
          <Alert
            type="info"
            showIcon
            className="mb-4"
            title="Retiros de efectivo"
            description="Aquí también se registran los pagos de comisiones o propinas a los barberos, y cualquier devolución de dinero."
          />
        )}

        <Form.Item
          name="amount"
          label="Monto"
          rules={[{ required: true, message: 'Ingresa el monto' }]}
        >
          <MoneyInput min={1} />
        </Form.Item>

        <Form.Item
          name="concept"
          label="Concepto"
          rules={[
            { required: true, whitespace: true, message: 'Indica el concepto' },
            { min: 3, message: 'Mínimo 3 caracteres' },
            { max: 150, message: 'Máximo 150 caracteres' },
          ]}
        >
          <Input placeholder={isExpense ? 'Ej. Pago de agua' : 'Ej. Aporte para cambio'} />
        </Form.Item>
      </Form>
    </Modal>
  );
}