import { useState } from 'react';
import { Alert, App, Button, Form, Input, Modal } from 'antd';
import { usersApi } from '../../api/users.api';
import { getErrorMessage, toFormFieldErrors } from '../../utils/errors';
import { confirmPasswordRule, passwordRules } from '../../utils/passwordRules';

function ResetForm({ user, onCancel, onDone }) {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const handleFinish = async ({ newPassword }) => {
    setSubmitting(true);
    setError(null);

    try {
      await usersApi.resetPassword(user.id, newPassword);
      message.success('Contraseña restablecida');
      onDone();
    } catch (err) {
      const fieldErrors = toFormFieldErrors(err);
      if (fieldErrors.length > 0) form.setFields(fieldErrors);
      setError(getErrorMessage(err, 'No se pudo restablecer la contraseña'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Form form={form} layout="vertical" requiredMark={false} onFinish={handleFinish}>
      <Alert
        type="info"
        showIcon
        className="mb-4"
        title={`Nueva contraseña para ${user.name}`}
        description="Entrégasela por un canal seguro y pídele que la cambie desde el menú de su usuario. Si tiene la sesión abierta en algún dispositivo, se cerrará en su próxima acción y tendrá que entrar con la contraseña nueva."
      />
      {error && <Alert type="error" showIcon title={error} className="mb-4" />}

      <Form.Item name="newPassword" label="Contraseña nueva" rules={passwordRules}>
        <Input.Password placeholder="Mínimo 8 caracteres, con letras y números" autoComplete="new-password" />
      </Form.Item>

      <Form.Item
        name="confirmPassword"
        label="Repite la contraseña"
        dependencies={['newPassword']}
        rules={[{ required: true, message: 'Repite la contraseña' }, confirmPasswordRule('newPassword')]}
      >
        <Input.Password autoComplete="new-password" />
      </Form.Item>

      <div className="flex justify-end gap-2">
        <Button onClick={onCancel} disabled={submitting}>
          Cancelar
        </Button>
        <Button type="primary" htmlType="submit" loading={submitting}>
          Restablecer
        </Button>
      </div>
    </Form>
  );
}

export default function ResetPasswordModal({ user, onCancel, onDone }) {
  return (
    <Modal
      title="Restablecer contraseña"
      open={Boolean(user)}
      footer={null}
      destroyOnHidden
      maskClosable={false}
      onCancel={onCancel}
    >
      {user && <ResetForm user={user} onCancel={onCancel} onDone={onDone} />}
    </Modal>
  );
}