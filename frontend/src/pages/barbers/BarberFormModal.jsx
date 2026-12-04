import { useState } from 'react';
import { Alert, App, Button, Form, Input, InputNumber, Modal, Select } from 'antd';
import { barbersApi } from '../../api/barbers.api';
import { useActiveServices } from '../../hooks/useActiveServices';
import { getErrorMessage, toFormFieldErrors } from '../../utils/errors';
import { formatPhone } from '../../utils/format';

const digitsOf = (value) => String(value ?? '').replace(/\D/g, '');

function BarberForm({ barber, services, servicesLoading, onCancel, onSaved }) {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const isEdit = Boolean(barber);

  const handleFinish = async (values) => {
    const next = {
      name: values.name.trim(),
      phone: values.phone?.trim() || null,
      commissionPercent: values.commissionPercent,
    };

    setSubmitting(true);
    setError(null);

    try {
      if (isEdit) {
        // Solo se envía lo que cambió ("null" borra el teléfono).
        const changes = {};
        if (next.name !== barber.name) changes.name = next.name;
        if (digitsOf(next.phone) !== (barber.phone ?? '')) changes.phone = next.phone;
        if (next.commissionPercent !== barber.commissionPercent) changes.commissionPercent = next.commissionPercent;

        if (Object.keys(changes).length === 0) {
          onCancel(); // nada que guardar
          return;
        }
        await barbersApi.update(barber.id, changes);
        message.success('Barbero actualizado');
      } else {
        const payload = { name: next.name, commissionPercent: next.commissionPercent };
        if (next.phone) payload.phone = next.phone;
        if (values.serviceIds?.length) payload.serviceIds = values.serviceIds;
        await barbersApi.create(payload);
        message.success('Barbero creado. Define su horario en su ficha para poder agendarle citas');
      }
      onSaved();
    } catch (err) {
      const fieldErrors = toFormFieldErrors(err);
      if (fieldErrors.length > 0) form.setFields(fieldErrors);
      setError(getErrorMessage(err, 'No se pudo guardar el barbero'));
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
        name: barber?.name,
        phone: barber?.phone ? formatPhone(barber.phone) : undefined,
        commissionPercent: barber?.commissionPercent ?? 50,
        serviceIds: [],
      }}
      onFinish={handleFinish}
    >
      {!isEdit && (
        <Alert
          type="info"
          showIcon
          className="mb-4"
          title="Este barbero no tendrá usuario de acceso."
          description="Para que un barbero entre al sistema con su correo y contraseña, créalo desde el módulo Usuarios."
        />
      )}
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
        <Input placeholder="Nombre del barbero" autoComplete="off" />
      </Form.Item>

      <div className="grid gap-x-4 sm:grid-cols-2">
        <Form.Item
          name="phone"
          label="Teléfono (opcional)"
          rules={[
            {
              validator: (_, value) => {
                const digits = digitsOf(value);
                return digits.length === 0 || (digits.length >= 7 && digits.length <= 15)
                  ? Promise.resolve()
                  : Promise.reject(new Error('Teléfono inválido (de 7 a 15 dígitos)'));
              },
            },
          ]}
        >
          <Input placeholder="300 123 4567" inputMode="tel" autoComplete="off" />
        </Form.Item>

        <Form.Item
          name="commissionPercent"
          label="Comisión"
          extra="Sobre el valor de sus servicios, después del descuento. No aplica a productos ni propinas."
          rules={[{ required: true, message: 'Ingresa la comisión (puede ser 0)' }]}
        >
          <InputNumber min={0} max={100} precision={2} step={5} suffix="%" style={{ width: '100%' }} />
        </Form.Item>
      </div>

      {!isEdit && (
        <Form.Item name="serviceIds" label="Servicios que realiza (opcional)" extra="También puedes definirlos después, en su ficha.">
          <Select
            mode="multiple"
            showSearch
            optionFilterProp="label"
            maxCount={100}
            loading={servicesLoading}
            placeholder="Elige los servicios"
            options={services.map((service) => ({
              value: service.id,
              label: service.categoryName ? `${service.name} · ${service.categoryName}` : service.name,
            }))}
          />
        </Form.Item>
      )}

      <div className="flex justify-end gap-2">
        <Button onClick={onCancel} disabled={submitting}>
          Cancelar
        </Button>
        <Button type="primary" htmlType="submit" loading={submitting}>
          {isEdit ? 'Guardar cambios' : 'Crear barbero'}
        </Button>
      </div>
    </Form>
  );
}

// barber = null -> crear. barber = {...} -> editar. El formulario nace limpio cada vez que se abre.
export default function BarberFormModal({ open, barber, onCancel, onSaved }) {
  const { services, loading } = useActiveServices(open && !barber);

  return (
    <Modal
      title={barber ? 'Editar barbero' : 'Nuevo barbero'}
      open={open}
      footer={null}
      destroyOnHidden
      maskClosable={false}
      onCancel={onCancel}
    >
      {open && (
        <BarberForm
          barber={barber}
          services={services}
          servicesLoading={loading}
          onCancel={onCancel}
          onSaved={onSaved}
        />
      )}
    </Modal>
  );
}