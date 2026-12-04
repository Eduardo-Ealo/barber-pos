import { useState } from 'react';
import { Alert, App, Button, Form, Input, Modal } from 'antd';
import { getErrorMessage, toFormFieldErrors } from '../../utils/errors';

// `api` debe tener create(name) y rename(id, name): serviceCategoriesApi y productCategoriesApi lo cumplen.
function CategoryForm({ api, namePlaceholder, category, onCancel, onSaved }) {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const isEdit = Boolean(category);

  const handleFinish = async ({ name }) => {
    const trimmed = name.trim();
    if (isEdit && trimmed === category.name) {
      onCancel(); // nada que guardar
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      if (isEdit) await api.rename(category.id, trimmed);
      else await api.create(trimmed);
      message.success(isEdit ? 'Categoría renombrada' : 'Categoría creada');
      onSaved();
    } catch (err) {
      const fieldErrors = toFormFieldErrors(err);
      if (fieldErrors.length > 0) form.setFields(fieldErrors);
      // Un nombre repetido llega como 409 (y avisa si la categoría repetida está desactivada).
      setError(getErrorMessage(err, 'No se pudo guardar la categoría'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Form
      form={form}
      layout="vertical"
      requiredMark={false}
      initialValues={{ name: category?.name }}
      onFinish={handleFinish}
    >
      {error && <Alert type="error" showIcon title={error} className="mb-4" />}

      <Form.Item
        name="name"
        label="Nombre"
        rules={[
          { required: true, whitespace: true, message: 'Ingresa el nombre' },
          { min: 2, message: 'Mínimo 2 caracteres' },
          { max: 80, message: 'Máximo 80 caracteres' },
        ]}
      >
        <Input placeholder={namePlaceholder} autoComplete="off" />
      </Form.Item>

      <div className="flex justify-end gap-2">
        <Button onClick={onCancel} disabled={submitting}>
          Cancelar
        </Button>
        <Button type="primary" htmlType="submit" loading={submitting}>
          {isEdit ? 'Guardar' : 'Crear categoría'}
        </Button>
      </div>
    </Form>
  );
}

export default function CategoryFormModal({ open, api, namePlaceholder, category, onCancel, onSaved }) {
  return (
    <Modal
      title={category ? 'Renombrar categoría' : 'Nueva categoría'}
      open={open}
      footer={null}
      destroyOnHidden
      maskClosable={false}
      onCancel={onCancel}
    >
      {open && (
        <CategoryForm
          api={api}
          namePlaceholder={namePlaceholder}
          category={category}
          onCancel={onCancel}
          onSaved={onSaved}
        />
      )}
    </Modal>
  );
}