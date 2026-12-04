import { useState } from 'react';
import { Alert, App, Button, Card, Form, Input, InputNumber, Spin, Switch, Typography } from 'antd';
import { CopyOutlined, ExportOutlined, WhatsAppOutlined } from '@ant-design/icons';
import { settingsApi } from '../../api/settings.api';
import { useApiData } from '../../hooks/useApiData';
import { getErrorMessage, toFormFieldErrors } from '../../utils/errors';

const { Title, Text } = Typography;

function LinkCard({ settings }) {
  const { message } = App.useApp();
  const url = settings.publicUrl;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(`Agenda tu cita en línea: ${url}`)}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      message.success('Enlace copiado');
    } catch {
      // clipboard solo funciona con https o localhost
      message.warning('No se pudo copiar automáticamente. Selecciona el enlace y cópialo');
    }
  };

  return (
    <Card title="Tu enlace para clientes">
      <div className="flex flex-col gap-3">
        <Input readOnly value={url} onFocus={(event) => event.target.select()} />

        <div className="flex flex-wrap gap-2">
          <Button icon={<CopyOutlined />} onClick={copy}>
            Copiar
          </Button>
          <Button icon={<ExportOutlined />} onClick={() => window.open(url, '_blank', 'noopener')}>
            Abrir
          </Button>
          <Button icon={<WhatsAppOutlined />} onClick={() => window.open(whatsappUrl, '_blank', 'noopener')}>
            Compartir por WhatsApp
          </Button>
        </div>

        <Text type="secondary" className="text-xs">
          Ponlo en la biografía de Instagram, en tu perfil de Google, en el estado de WhatsApp o en un letrero con
          código QR. {!settings.enabled && 'Mientras esté desactivado, quien lo abra verá que las reservas no están disponibles.'}
        </Text>
      </div>
    </Card>
  );
}

function SettingsForm({ settings, onSaved }) {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const slugValue = Form.useWatch('slug', form);

  const slugChanged = typeof slugValue === 'string' && slugValue.trim().toLowerCase() !== settings.slug;

  const handleFinish = async (values) => {
    const next = {
      slug: values.slug.trim().toLowerCase(),
      enabled: values.enabled,
      maxDaysAhead: values.maxDaysAhead,
      minLeadMinutes: values.minLeadMinutes,
    };

    // Solo se envía lo que cambió.
    const changes = {};
    if (next.slug !== settings.slug) changes.slug = next.slug;
    if (next.enabled !== settings.enabled) changes.enabled = next.enabled;
    if (next.maxDaysAhead !== settings.maxDaysAhead) changes.maxDaysAhead = next.maxDaysAhead;
    if (next.minLeadMinutes !== settings.minLeadMinutes) changes.minLeadMinutes = next.minLeadMinutes;

    if (Object.keys(changes).length === 0) {
      message.info('No hay cambios que guardar');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await settingsApi.updateBooking(changes);
      message.success('Configuración guardada');
      onSaved();
    } catch (err) {
      const fieldErrors = toFormFieldErrors(err);
      if (fieldErrors.length > 0) form.setFields(fieldErrors);
      // Un enlace repetido llega como 409.
      setError(getErrorMessage(err, 'No se pudo guardar la configuración'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card title="Configuración">
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        initialValues={{
          slug: settings.slug,
          enabled: settings.enabled,
          maxDaysAhead: settings.maxDaysAhead,
          minLeadMinutes: settings.minLeadMinutes,
        }}
        onFinish={handleFinish}
      >
        {error && <Alert type="error" showIcon title={error} className="mb-4" />}

        <Form.Item
          name="enabled"
          label="Reserva en línea"
          valuePropName="checked"
          extra="Cuando está activa, cualquier persona con el enlace puede pedir una cita. Quedan pendientes hasta que las confirmes en Agenda."
        >
          <Switch checkedChildren="Activa" unCheckedChildren="Desactivada" />
        </Form.Item>

        <Form.Item
          name="slug"
          label="Nombre del enlace"
          extra="Solo letras minúsculas, números y guiones."
          rules={[
            { required: true, whitespace: true, message: 'Ingresa el nombre del enlace' },
            { min: 3, message: 'Mínimo 3 caracteres' },
            { max: 50, message: 'Máximo 50 caracteres' },
            {
              pattern: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
              message: 'Usa solo minúsculas, números y guiones, sin tildes ni espacios (ej. barberia-el-corte)',
            },
          ]}
        >
          <Input placeholder="barberia-el-corte" autoComplete="off" />
        </Form.Item>

        {slugChanged && (
          <Alert
            type="warning"
            showIcon
            className="mb-4"
            title="Si cambias el nombre, el enlace anterior dejará de funcionar. Avisa a tus clientes y actualiza tus redes."
          />
        )}

        <div className="grid gap-x-4 sm:grid-cols-2">
          <Form.Item
            name="maxDaysAhead"
            label="Reservar hasta con"
            extra="Cuántos días hacia adelante se puede agendar."
            rules={[{ required: true, message: 'Ingresa los días' }]}
          >
            <InputNumber min={1} max={90} precision={0} suffix="días" style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item
            name="minLeadMinutes"
            label="Anticipación mínima"
            extra="No se ofrecen horarios más cercanos que esto."
            rules={[{ required: true, message: 'Ingresa los minutos' }]}
          >
            <InputNumber min={0} max={1440} step={15} precision={0} suffix="min" style={{ width: '100%' }} />
          </Form.Item>
        </div>

        <div className="flex justify-end">
          <Button type="primary" htmlType="submit" loading={submitting}>
            Guardar cambios
          </Button>
        </div>
      </Form>
    </Card>
  );
}

export default function OnlineBookingPage() {
  const settings = useApiData(() => settingsApi.getBooking(), [], {
    errorMessage: 'No se pudo cargar la configuración',
  });
  const data = settings.data;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Title level={3} className="mb-0">
          Reserva en línea
        </Title>
        <Text type="secondary">Deja que tus clientes agenden su cita desde el celular, a cualquier hora.</Text>
      </div>

      {settings.error && <Alert type="error" showIcon title={settings.error} />}

      {!data && !settings.error && (
        <div className="flex justify-center py-16">
          <Spin size="large" />
        </div>
      )}

      {data && (
        <>
          {data.bookableServicesCount === 0 && (
            <Alert
              type="warning"
              showIcon
              title="Hoy nadie podría reservar: no hay servicios disponibles."
              description="Para que aparezcan, un servicio debe estar activo y ser realizado por al menos un barbero activo que tenga horario (se configura en Barberos)."
            />
          )}
          {data.bookableServicesCount > 0 && (
            <Alert
              type="info"
              showIcon
              title={`${data.bookableServicesCount} servicio(s) disponibles para reservar en línea.`}
            />
          )}

          <LinkCard settings={data} />
          {/* `key` hace que el formulario nazca de nuevo con lo que quedó guardado en el servidor. */}
          <SettingsForm key={JSON.stringify(data)} settings={data} onSaved={settings.reload} />
        </>
      )}
    </div>
  );
}