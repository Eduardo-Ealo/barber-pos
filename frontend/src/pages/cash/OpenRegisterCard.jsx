import { useState } from 'react';
import { Button, Card, Form, Input, Typography } from 'antd';
import MoneyInput from '../../components/MoneyInput';

const { Title, Text } = Typography;

/** onOpen({ openingAmount, notes }) debe devolver true si abrió la caja. */
export default function OpenRegisterCard({ onOpen }) {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);

  const handleFinish = async (values) => {
    setSubmitting(true);
    try {
      await onOpen({
        openingAmount: values.openingAmount,
        notes: values.notes?.trim() || undefined, // el vacío no se envía
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="mx-auto w-full max-w-lg">
      <div className="mb-4 text-center">
        <Title level={4} className="mb-1">
          La caja está cerrada
        </Title>
        <Text type="secondary">Ábrela para poder cobrar y registrar movimientos.</Text>
      </div>

      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        initialValues={{ openingAmount: 0 }}
        onFinish={handleFinish}
      >
        <Form.Item
          name="openingAmount"
          label="Monto inicial (base)"
          extra="El efectivo con el que empieza la caja. Puede ser 0."
          rules={[{ required: true, message: 'Ingresa el monto inicial' }]}
        >
          <MoneyInput />
        </Form.Item>

        <Form.Item name="notes" label="Notas (opcional)" rules={[{ max: 255, message: 'Máximo 255 caracteres' }]}>
          <Input.TextArea rows={2} maxLength={255} placeholder="Ej. Base del día" />
        </Form.Item>

        <Button type="primary" htmlType="submit" size="large" block loading={submitting}>
          Abrir caja
        </Button>
      </Form>
    </Card>
  );
}