import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Alert, Button, Card, Form, Input, Typography } from 'antd';
import { LockOutlined, MailOutlined } from '@ant-design/icons';
import AuthShell from '../components/AuthShell';
import { useAuth } from '../hooks/useAuth';
import { getErrorMessage } from '../utils/errors';

const { Title, Text } = Typography;

export default function LoginPage() {
  const { login } = useAuth();
  const location = useLocation();
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  const handleFinish = async ({ email, password }) => {
    setSubmitting(true);
    setErrorMessage(null);

    try {
      await login({ email: email.trim(), password });
      // No navegamos aquí: PublicOnlyRoute detecta la sesión y redirige donde corresponda.
    } catch (error) {
      setErrorMessage(getErrorMessage(error, 'No se pudo iniciar sesión'));
      form.setFieldValue('password', '');
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Haz que cada día cuente."
      description="Accede a tu espacio de trabajo y mantén tu barbería en marcha, desde cualquier lugar."
    >
      <Card className="auth-card w-full">
        <div className="mb-6 text-center">
          <Title level={3} className="mb-1 mt-2">
            Bienvenido de nuevo
          </Title>
          <Text type="secondary">Inicia sesión para entrar a tu espacio de trabajo</Text>
        </div>

        {errorMessage && <Alert type="error" showIcon title={errorMessage} className="mb-4" />}
        {location.state?.passwordResetMessage && (
          <Alert
            type="success"
            showIcon
            title={location.state.passwordResetMessage}
            className="mb-4"
          />
        )}

        <Form form={form} layout="vertical" requiredMark={false} onFinish={handleFinish}>
          <Form.Item
            name="email"
            label="Correo electrónico"
            rules={[
              { required: true, whitespace: true, message: 'Ingresa tu correo' },
              { type: 'email', message: 'Correo inválido' },
            ]}
          >
            <Input
              prefix={<MailOutlined />}
              placeholder="tucorreo@ejemplo.com"
              autoComplete="username"
              size="large"
            />
          </Form.Item>

          <Form.Item
            name="password"
            label="Contraseña"
            rules={[{ required: true, message: 'Ingresa tu contraseña' }]}
          >
            <Input.Password
              prefix={<LockOutlined />}
              placeholder="Tu contraseña"
              autoComplete="current-password"
              size="large"
            />
          </Form.Item>

          <Button type="primary" htmlType="submit" size="large" block loading={submitting}>
            Entrar
          </Button>
        </Form>

        <div className="mt-4 text-center">
          <Link to="/forgot-password">¿Olvidaste tu contraseña?</Link>
        </div>

        <div className="mt-4 text-center">
          <Text type="secondary">¿Tu barbería aún no está registrada? </Text>
          <Link to="/register">Crea tu cuenta</Link>
        </div>
      </Card>
    </AuthShell>
  );
}