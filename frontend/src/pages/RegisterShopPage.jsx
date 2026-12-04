import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Card, Form, Input, Typography } from 'antd';
import AuthShell from '../components/AuthShell';
import { useAuth } from '../hooks/useAuth';
import { getErrorMessage, toFormFieldErrors } from '../utils/errors';

const { Title, Text } = Typography;

// Mismas reglas que el backend (auth.validator.js). El servidor las vuelve a validar siempre.
const passwordRules = [
  { required: true, message: 'Crea una contraseña' },
  { min: 8, message: 'Mínimo 8 caracteres' },
  { max: 72, message: 'Máximo 72 caracteres' },
  { pattern: /[A-Za-z]/, message: 'Debe incluir al menos una letra' },
  { pattern: /\d/, message: 'Debe incluir al menos un número' },
];

export default function RegisterShopPage() {
  const { registerShop } = useAuth();
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  const handleFinish = async (values) => {
    setSubmitting(true);
    setErrorMessage(null);

    // Los campos opcionales vacíos no se envían.
    const payload = {
      shopName: values.shopName.trim(),
      name: values.name.trim(),
      email: values.email.trim(),
      password: values.password,
    };
    const phone = values.shopPhone?.trim();
    const address = values.shopAddress?.trim();
    if (phone) payload.shopPhone = phone;
    if (address) payload.shopAddress = address;

    try {
      await registerShop(payload);
      // PublicOnlyRoute redirige al inicio en cuanto hay sesión.
    } catch (error) {
      const fieldErrors = toFormFieldErrors(error);
      if (fieldErrors.length > 0) form.setFields(fieldErrors); // marca cada campo con su error
      setErrorMessage(getErrorMessage(error, 'No se pudo crear la cuenta'));
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow="COMIENZA CON BARBER POS"
      title="Tu barbería, lista para crecer."
      description="Crea tu espacio de trabajo y organiza las ventas, las citas y el equipo desde el primer día."
    >
      <Card className="auth-card w-full">
        <div className="mb-6 text-center">
          <Title level={3} className="mb-1">
            Registra tu barbería
          </Title>
          <Text type="secondary">Crearemos la barbería y tu usuario administrador</Text>
        </div>

        {errorMessage && <Alert type="error" showIcon title={errorMessage} className="mb-4" />}

        <Form form={form} layout="vertical" requiredMark={false} onFinish={handleFinish}>
          <Form.Item
            name="shopName"
            label="Nombre de la barbería"
            rules={[
              { required: true, whitespace: true, message: 'Ingresa el nombre de la barbería' },
              { min: 2, message: 'Mínimo 2 caracteres' },
              { max: 120, message: 'Máximo 120 caracteres' },
            ]}
          >
            <Input placeholder="Barbería El Corte" />
          </Form.Item>

          <Form.Item name="shopPhone" label="Teléfono (opcional)" rules={[{ max: 30, message: 'Máximo 30 caracteres' }]}>
            <Input placeholder="300 123 4567" autoComplete="tel" />
          </Form.Item>

          <Form.Item name="shopAddress" label="Dirección (opcional)" rules={[{ max: 255, message: 'Máximo 255 caracteres' }]}>
            <Input placeholder="Calle 10 # 5-20, Cartagena" autoComplete="street-address" />
          </Form.Item>

          <Form.Item
            name="name"
            label="Tu nombre"
            rules={[
              { required: true, whitespace: true, message: 'Ingresa tu nombre' },
              { min: 2, message: 'Mínimo 2 caracteres' },
              { max: 120, message: 'Máximo 120 caracteres' },
            ]}
          >
            <Input placeholder="Carlos Pérez" autoComplete="name" />
          </Form.Item>

          <Form.Item
            name="email"
            label="Correo electrónico"
            rules={[
              { required: true, whitespace: true, message: 'Ingresa tu correo' },
              { type: 'email', message: 'Correo inválido' },
              { max: 150, message: 'Máximo 150 caracteres' },
            ]}
          >
            <Input placeholder="tucorreo@ejemplo.com" autoComplete="username" />
          </Form.Item>

          <Form.Item name="password" label="Contraseña" rules={passwordRules}>
            <Input.Password placeholder="Mínimo 8 caracteres, con letras y números" autoComplete="new-password" />
          </Form.Item>

          <Form.Item
            name="confirmPassword"
            label="Confirma la contraseña"
            dependencies={['password']}
            rules={[
              { required: true, message: 'Confirma tu contraseña' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('password') === value) return Promise.resolve();
                  return Promise.reject(new Error('Las contraseñas no coinciden'));
                },
              }),
            ]}
          >
            <Input.Password placeholder="Repite la contraseña" autoComplete="new-password" />
          </Form.Item>

          <Button type="primary" htmlType="submit" size="large" block loading={submitting}>
            Crear cuenta
          </Button>
        </Form>

        <div className="mt-4 text-center">
          <Text type="secondary">¿Ya tienes cuenta? </Text>
          <Link to="/login">Inicia sesión</Link>
        </div>
      </Card>
    </AuthShell>
  );
}