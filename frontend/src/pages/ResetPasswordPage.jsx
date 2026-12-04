import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Button, Card, Form, Input, Typography } from 'antd';
import { LockOutlined } from '@ant-design/icons';
import { authApi } from '../api/auth.api';
import AuthShell from '../components/AuthShell';
import { getErrorMessage } from '../utils/errors';

const { Title, Text } = Typography;

export default function ResetPasswordPage() {
  const [form] = Form.useForm();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  const handleFinish = async ({ password }) => {
    setSubmitting(true);
    setErrorMessage(null);
    try {
      await authApi.resetPassword({ token, newPassword: password });
      navigate('/login', {
        replace: true,
        state: { passwordResetMessage: 'Contraseña restablecida. Ya puedes iniciar sesión.' },
      });
    } catch (error) {
      setErrorMessage(getErrorMessage(error, 'No se pudo restablecer la contraseña'));
    } finally {
      setSubmitting(false);
    }
  };

  const hasValidTokenShape = /^[A-Za-z0-9_-]{40,64}$/.test(token);

  return (
    <AuthShell
      eyebrow="RECUPERACIÓN SEGURA"
      title="Crea una nueva contraseña."
      description="Elige una contraseña segura y vuelve a entrar a todas las herramientas de tu barbería."
    >
      <Card className="auth-card w-full">
        <div className="mb-6 text-center">
          <Title level={3}>Crear nueva contraseña</Title>
          <Text type="secondary">Elige una contraseña nueva para tu cuenta.</Text>
        </div>

        {!hasValidTokenShape ? (
          <Alert
            type="error"
            showIcon
            title="El enlace de recuperación no es válido. Solicita uno nuevo."
          />
        ) : (
          <>
            {errorMessage && <Alert type="error" showIcon title={errorMessage} className="mb-4" />}
            <Form form={form} layout="vertical" requiredMark={false} onFinish={handleFinish}>
              <Form.Item
                name="password"
                label="Nueva contraseña"
                rules={[
                  { required: true, message: 'Ingresa una contraseña' },
                  { min: 8, message: 'Debe tener mínimo 8 caracteres' },
                  {
                    validator: (_, value) => {
                      if (!value || (/[A-Za-z]/.test(value) && /\d/.test(value))) {
                        return Promise.resolve();
                      }
                      return Promise.reject(new Error('Debe incluir al menos una letra y un número'));
                    },
                  },
                ]}
              >
                <Input.Password
                  prefix={<LockOutlined />}
                  autoComplete="new-password"
                  size="large"
                />
              </Form.Item>
              <Form.Item
                name="confirmPassword"
                label="Confirma la contraseña"
                dependencies={['password']}
                rules={[
                  { required: true, message: 'Confirma la nueva contraseña' },
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      if (!value || getFieldValue('password') === value) return Promise.resolve();
                      return Promise.reject(new Error('Las contraseñas no coinciden'));
                    },
                  }),
                ]}
              >
                <Input.Password autoComplete="new-password" size="large" />
              </Form.Item>
              <Button type="primary" htmlType="submit" size="large" block loading={submitting}>
                Restablecer contraseña
              </Button>
            </Form>
          </>
        )}

        <div className="mt-4 text-center">
          <Link to="/forgot-password">Solicitar otro enlace</Link>
        </div>
      </Card>
    </AuthShell>
  );
}
