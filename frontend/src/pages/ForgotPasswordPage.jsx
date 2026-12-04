import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Card, Form, Input, Typography } from 'antd';
import { MailOutlined } from '@ant-design/icons';
import { authApi } from '../api/auth.api';
import AuthShell from '../components/AuthShell';
import { getErrorMessage } from '../utils/errors';

const { Title, Text } = Typography;

export default function ForgotPasswordPage() {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  const handleFinish = async ({ email }) => {
    setSubmitting(true);
    setErrorMessage(null);
    try {
      await authApi.requestPasswordReset({ email: email.trim() });
      setSubmitted(true);
    } catch (error) {
      setErrorMessage(getErrorMessage(error, 'No se pudo solicitar la recuperación'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow="RECUPERACIÓN SEGURA"
      title="Volvamos a conectarte."
      description="Te enviaremos instrucciones para que recuperes el acceso a tu cuenta de forma segura."
    >
      <Card className="auth-card w-full">
        <div className="mb-6 text-center">
          <Title level={3}>Recuperar contraseña</Title>
          <Text type="secondary">Ingresa el correo asociado a tu cuenta.</Text>
        </div>

        {errorMessage && <Alert type="error" showIcon title={errorMessage} className="mb-4" />}
        {submitted ? (
          <Alert
            type="success"
            showIcon
            title="Si el correo está asociado a una cuenta activa, recibirás instrucciones para restablecer tu contraseña."
          />
        ) : (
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
                autoComplete="email"
                size="large"
              />
            </Form.Item>
            <Button type="primary" htmlType="submit" size="large" block loading={submitting}>
              Enviar instrucciones
            </Button>
          </Form>
        )}

        <div className="mt-4 text-center">
          <Link to="/login">Volver a iniciar sesión</Link>
        </div>
      </Card>
    </AuthShell>
  );
}
