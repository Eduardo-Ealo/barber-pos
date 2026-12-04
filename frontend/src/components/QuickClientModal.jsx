import { useState } from 'react';
import { Alert, App, Form, Input, Modal } from 'antd';
import { clientsApi } from '../api/clients.api';
import { getErrorMessage, toFormFieldErrors } from '../utils/errors';

/** Crea un cliente con lo mínimo (nombre y teléfono). onCreated(client) recibe el cliente creado. */
export default function QuickClientModal({ open, onCancel, onCreated }) {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const handleOk = async () => {
    let values;
    try {
      values = await form.validateFields();
    } catch {
      return; // antd ya marcó los campos con error
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await clientsApi.create({ name: values.name.trim(), phone: values.phone.trim() });
      message.success('Cliente creado');
      onCreated(res.data);
    } catch (err) {
      const fieldErrors = toFormFieldErrors(err);
      if (fieldErrors.length > 0) form.setFields(fieldErrors);
      // Un teléfono repetido llega como 409 con el nombre del cliente que ya lo tiene.
      setError(getErrorMessage(err, 'No se pudo crear el cliente'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title="Nuevo cliente"
      open={open}
      okText="Crear cliente"
      cancelText="Cancelar"
      confirmLoading={submitting}
      onOk={handleOk}
      onCancel={onCancel}
      afterClose={() => {
        form.resetFields();
        setError(null);
      }}
      forceRender
    >
      <Form form={form} layout="vertical" requiredMark={false}>
        {error && <Alert type="error" showIcon title={error} className="mb-4" />}

        <Form.Item
          name="name"
          label="Nombre"
          rules={[
            { required: true, whitespace: true, message: 'Ingresa el nombre' },
            { min: 2, message: 'Mínimo 2 caracteres' },
            { max: 120, message: 'Máximo 120 caracteres' },
          ]}
        >
          <Input placeholder="Nombre del cliente" autoComplete="off" />
        </Form.Item>

        <Form.Item
          name="phone"
          label="Teléfono"
          rules={[
            { required: true, whitespace: true, message: 'Ingresa el teléfono' },
            {
              validator: (_, value) => {
                const digits = String(value ?? '').replace(/\D/g, '');
                return digits.length >= 7 && digits.length <= 15
                  ? Promise.resolve()
                  : Promise.reject(new Error('Teléfono inválido (de 7 a 15 dígitos)'));
              },
            },
          ]}
        >
          <Input placeholder="300 123 4567" inputMode="tel" autoComplete="off" />
        </Form.Item>
      </Form>
    </Modal>
  );
}