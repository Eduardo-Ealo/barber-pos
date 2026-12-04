import { useState } from 'react';
import { Alert, App, Button, Form, Input, InputNumber, Modal, Select } from 'antd';
import { servicesApi } from '../../api/services.api';
import MoneyInput from '../../components/MoneyInput';
import { getErrorMessage, toFormFieldErrors } from '../../utils/errors';

function ServiceForm({ service, categories, onCancel, onSaved }) {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const isEdit = Boolean(service);

  // Solo categorías activas, más la actual del servicio (aunque esté desactivada) para no dejar el campo vacío.
  const categoryOptions = categories
    .filter((category) => category.isActive || category.id === service?.categoryId)
    .map((category) => ({
      value: category.id,
      label: category.isActive ? category.name : `${category.name} (desactivada)`,
    }));

  const handleFinish = async (values) => {
    const next = {
      name: values.name.trim(),
      description: values.description?.trim() || null,
      categoryId: values.categoryId ?? null,
      durationMinutes: values.durationMinutes,
      price: values.price,
    };

    setSubmitting(true);
    setError(null);

    try {
      if (isEdit) {
        // Solo se envía lo que cambió ("null" borra la descripción o la categoría).
        const changes = {};
        if (next.name !== service.name) changes.name = next.name;
        if (next.description !== (service.description ?? null)) changes.description = next.description;
        if (next.categoryId !== (service.categoryId ?? null)) changes.categoryId = next.categoryId;
        if (next.durationMinutes !== service.durationMinutes) changes.durationMinutes = next.durationMinutes;
        if (next.price !== service.price) changes.price = next.price;

        if (Object.keys(changes).length === 0) {
          onCancel(); // nada que guardar
          return;
        }
        await servicesApi.update(service.id, changes);
        message.success('Servicio actualizado');
      } else {
        const payload = { name: next.name, durationMinutes: next.durationMinutes, price: next.price };
        if (next.description) payload.description = next.description;
        if (next.categoryId) payload.categoryId = next.categoryId;
        await servicesApi.create(payload);
        message.success('Servicio creado');
      }
      onSaved();
    } catch (err) {
      const fieldErrors = toFormFieldErrors(err);
      if (fieldErrors.length > 0) form.setFields(fieldErrors);
      setError(getErrorMessage(err, 'No se pudo guardar el servicio'));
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
        name: service?.name,
        description: service?.description ?? undefined,
        categoryId: service?.categoryId ?? undefined,
        durationMinutes: service?.durationMinutes ?? 30,
        price: service?.price ?? null,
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
        <Input placeholder="Ej. Corte clásico" autoComplete="off" />
      </Form.Item>

      <Form.Item name="categoryId" label="Categoría (opcional)">
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder="Sin categoría"
          options={categoryOptions}
        />
      </Form.Item>

      <div className="grid gap-x-4 sm:grid-cols-2">
        <Form.Item
          name="durationMinutes"
          label="Duración"
          extra="De 5 en 5 minutos, hasta 8 horas."
          rules={[
            { required: true, message: 'Ingresa la duración' },
            {
              validator: (_, value) =>
                typeof value === 'number' && value >= 5 && value <= 480 && value % 5 === 0
                  ? Promise.resolve()
                  : Promise.reject(new Error('Entre 5 y 480 minutos, en múltiplos de 5')),
            },
          ]}
        >
          <InputNumber min={5} max={480} step={5} precision={0} suffix="min" style={{ width: '100%' }} />
        </Form.Item>

        <Form.Item
          name="price"
          label="Precio"
          extra="En pesos enteros."
          rules={[{ required: true, message: 'Ingresa el precio' }]}
        >
          <MoneyInput />
        </Form.Item>
      </div>

      <Form.Item name="description" label="Descripción (opcional)" rules={[{ max: 255, message: 'Máximo 255 caracteres' }]}>
        <Input.TextArea rows={2} maxLength={255} showCount />
      </Form.Item>

      <div className="flex justify-end gap-2">
        <Button onClick={onCancel} disabled={submitting}>
          Cancelar
        </Button>
        <Button type="primary" htmlType="submit" loading={submitting}>
          {isEdit ? 'Guardar cambios' : 'Crear servicio'}
        </Button>
      </div>
    </Form>
  );
}

// service = null -> crear. service = {...} -> editar.
export default function ServiceFormModal({ open, service, categories, onCancel, onSaved }) {
  return (
    <Modal
      title={service ? 'Editar servicio' : 'Nuevo servicio'}
      open={open}
      footer={null}
      destroyOnHidden
      maskClosable={false}
      onCancel={onCancel}
    >
      {open && <ServiceForm service={service} categories={categories} onCancel={onCancel} onSaved={onSaved} />}
    </Modal>
  );
}