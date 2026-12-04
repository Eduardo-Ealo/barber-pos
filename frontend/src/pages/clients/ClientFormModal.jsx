import { useState } from 'react';
import { Alert, App, Button, DatePicker, Form, Input, Modal } from 'antd';
import dayjs from 'dayjs';
import { clientsApi } from '../../api/clients.api';
import { todayInShop } from '../../utils/dates';
import { getErrorMessage, toFormFieldErrors } from '../../utils/errors';
import { formatPhone } from '../../utils/format';

const digitsOf = (value) => String(value ?? '').replace(/\D/g, '');

function ClientForm({ client, onCancel, onSaved }) {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const isEdit = Boolean(client);

  const handleFinish = async (values) => {
    const next = {
      name: values.name.trim(),
      phone: values.phone.trim(),
      email: values.email?.trim().toLowerCase() || null,
      birthDate: values.birthDate ? values.birthDate.format('YYYY-MM-DD') : null,
    };

    setSubmitting(true);
    setError(null);

    try {
      if (isEdit) {
        // Solo se envía lo que cambió: menos conflictos, y "null" borra el valor.
        const changes = {};
        if (next.name !== client.name) changes.name = next.name;
        if (digitsOf(next.phone) !== client.phone) changes.phone = next.phone;
        if (next.email !== (client.email ?? null)) changes.email = next.email;
        if (next.birthDate !== (client.birthDate ?? null)) changes.birthDate = next.birthDate;

        if (Object.keys(changes).length === 0) {
          onCancel(); // nada que guardar
          return;
        }
        await clientsApi.update(client.id, changes);
        message.success('Cliente actualizado');
      } else {
        const payload = { name: next.name, phone: next.phone };
        if (next.email) payload.email = next.email;
        if (next.birthDate) payload.birthDate = next.birthDate;
        await clientsApi.create(payload);
        message.success('Cliente creado');
      }
      onSaved();
    } catch (err) {
      const fieldErrors = toFormFieldErrors(err);
      if (fieldErrors.length > 0) form.setFields(fieldErrors);
      // Un teléfono repetido llega como 409 con el nombre del cliente que ya lo tiene.
      setError(getErrorMessage(err, 'No se pudo guardar el cliente'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Form
      form={form}
      layout="vertical"
      requiredMark={false}
      initialValues={{
        name: client?.name,
        phone: client ? formatPhone(client.phone) : undefined,
        email: client?.email ?? undefined,
        birthDate: client?.birthDate ? dayjs(client.birthDate) : null,
      }}
      onFinish={handleFinish}
    >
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
              const digits = digitsOf(value);
              return digits.length >= 7 && digits.length <= 15
                ? Promise.resolve()
                : Promise.reject(new Error('Teléfono inválido (de 7 a 15 dígitos)'));
            },
          },
        ]}
      >
        <Input placeholder="300 123 4567" inputMode="tel" autoComplete="off" />
      </Form.Item>

      <Form.Item
        name="email"
        label="Correo (opcional)"
        rules={[
          { type: 'email', message: 'Correo inválido' },
          { max: 150, message: 'Máximo 150 caracteres' },
        ]}
      >
        <Input placeholder="cliente@ejemplo.com" autoComplete="off" />
      </Form.Item>

      <Form.Item name="birthDate" label="Cumpleaños (opcional)">
        <DatePicker
          format="DD/MM/YYYY"
          placeholder="DD/MM/AAAA"
          disabledDate={(current) => current.format('YYYY-MM-DD') > todayInShop()}
          style={{ width: '100%' }}
        />
      </Form.Item>

      <div className="flex justify-end gap-2">
        <Button onClick={onCancel} disabled={submitting}>
          Cancelar
        </Button>
        <Button type="primary" htmlType="submit" loading={submitting}>
          {isEdit ? 'Guardar cambios' : 'Crear cliente'}
        </Button>
      </div>
    </Form>
  );
}

// client = null -> crear. client = {...} -> editar. El formulario nace limpio cada vez que se abre.
export default function ClientFormModal({ open, client, onCancel, onSaved }) {
  return (
    <Modal
      title={client ? 'Editar cliente' : 'Nuevo cliente'}
      open={open}
      footer={null}
      destroyOnHidden
      maskClosable={false}
      onCancel={onCancel}
    >
      {open && <ClientForm client={client} onCancel={onCancel} onSaved={onSaved} />}
    </Modal>
  );
}