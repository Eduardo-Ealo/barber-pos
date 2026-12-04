import { useState } from 'react';
import { Alert, App, Button, Form, Input, Modal } from 'antd';
import { authApi } from '../api/auth.api';
import { getErrorMessage, toFormFieldErrors } from '../utils/errors';
import { confirmPasswordRule, passwordRules } from '../utils/passwordRules';
import { tokenStorage } from '../utils/storage';

function ChangePasswordForm({ onCancel, onDone }) {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const handleFinish = async (values) => {
    setSubmitting(true);
    setError(null);

    try {
      const res = await authApi.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });

      // Cambiar la contraseña cierra TODAS las sesiones, incluida esta. El servidor entrega un
      // token nuevo: si no lo guardamos, la siguiente acción nos sacaría al login.
      if (res.data?.token) tokenStorage.set(res.data.token);

      message.success('Contraseña actualizada. Si tenías la sesión abierta en otros dispositivos, se cerrarán');
      onDone();
    } catch (err) {
      const fieldErrors = toFormFieldErrors(err);
      if (fieldErrors.length > 0) form.setFields(fieldErrors);
      // Ej. "La contraseña actual es incorrecta": se muestra aquí y la sesión NO se cierra.
      setError(getErrorMessage(err, 'No se pudo cambiar la contraseña'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Form form={form} layout="vertical" requiredMark={false} onFinish={handleFinish}>
      {error && <Alert type="error" showIcon title={error} className="mb-4" />}

      <Form.Item
        name="currentPassword"
        label="Contraseña actual"
        rules={[{ required: true, message: 'Ingresa tu contraseña actual' }]}
      >
        <Input.Password autoComplete="current-password" />
      </Form.Item>

      <Form.Item
        name="newPassword"
        label="Contraseña nueva"
        dependencies={['currentPassword']}
        rules={[
          ...passwordRules,
          ({ getFieldValue }) => ({
            validator(_, value) {
              if (!value || value !== getFieldValue('currentPassword')) return Promise.resolve();
              return Promise.reject(new Error('Debe ser diferente a la actual'));
            },
          }),
        ]}
      >
        <Input.Password placeholder="Mínimo 8 caracteres, con letras y números" autoComplete="new-password" />
      </Form.Item>

      <Form.Item
        name="confirmPassword"
        label="Repite la contraseña nueva"
        dependencies={['newPassword']}
        rules={[{ required: true, message: 'Repite la contraseña nueva' }, confirmPasswordRule('newPassword')]}
      >
        <Input.Password autoComplete="new-password" />
      </Form.Item>

      <div className="flex justify-end gap-2">
        <Button onClick={onCancel} disabled={submitting}>
          Cancelar
        </Button>
        <Button type="primary" htmlType="submit" loading={submitting}>
          Cambiar contraseña
        </Button>
      </div>
    </Form>
  );
}

export default function ChangePasswordModal({ open, onClose }) {
  return (
    <Modal
      title="Cambiar mi contraseña"
      open={open}
      footer={null}
      destroyOnHidden
      maskClosable={false}
      onCancel={onClose}
    >
      {open && <ChangePasswordForm onCancel={onClose} onDone={onClose} />}
    </Modal>
  );
}