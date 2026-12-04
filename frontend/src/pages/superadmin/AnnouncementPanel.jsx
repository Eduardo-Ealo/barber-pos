import { useState } from 'react';
import { Alert, App, Button, Card, Form, Input, Typography } from 'antd';
import { SendOutlined } from '@ant-design/icons';
import { superadminApi } from '../../api/superadmin.api';
import { getErrorMessage } from '../../utils/errors';

const { Text, Title } = Typography;

export default function AnnouncementPanel() {
  const { message, modal } = App.useApp();
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);

  const confirmSend = (values) => {
    modal.confirm({
      title: 'Enviar anuncio a los administradores',
      content: 'Se enviará ahora a los administradores activos de todas las barberías.',
      okText: 'Enviar anuncio',
      cancelText: 'Cancelar',
      onOk: async () => {
        setSubmitting(true);
        try {
          const response = await superadminApi.sendAnnouncement(values);
          const { recipientCount } = response.data;
          if (recipientCount === 0) {
            message.warning('No hay administradores activos. No se envió el anuncio.');
            return;
          }
          message.success(`Anuncio enviado a ${recipientCount} administrador(es)`);
          form.resetFields();
        } catch (error) {
          message.error(getErrorMessage(error, 'No se pudo enviar el anuncio'));
          throw error;
        } finally {
          setSubmitting(false);
        }
      },
    });
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <div>
        <Title level={3} className="mb-1">Anuncios a administradores</Title>
        <Text type="secondary">
          Envía avisos dentro de la plataforma a los administradores de las barberías.
        </Text>
      </div>

      <Alert
        type="info"
        showIcon
        title="Destinatarios"
        description="El anuncio aparecerá en la campana de notificaciones de todos los administradores activos."
      />

      <Card>
        <Form form={form} layout="vertical" onFinish={confirmSend}>
          <Form.Item
            name="title"
            label="Título"
            rules={[
              { required: true, message: 'Escribe un título' },
              { min: 3, message: 'Usa al menos 3 caracteres' },
              { max: 120, message: 'Máximo 120 caracteres' },
            ]}
          >
            <Input maxLength={120} showCount placeholder="Ej. Mantenimiento programado" />
          </Form.Item>

          <Form.Item
            name="message"
            label="Mensaje"
            rules={[
              { required: true, message: 'Escribe el mensaje' },
              { min: 3, message: 'Usa al menos 3 caracteres' },
              { max: 255, message: 'Máximo 255 caracteres' },
            ]}
          >
            <Input.TextArea
              rows={5}
              maxLength={255}
              showCount
              placeholder="Escribe el anuncio que verán los administradores..."
            />
          </Form.Item>

          <Button
            type="primary"
            icon={<SendOutlined />}
            loading={submitting}
            htmlType="submit"
          >
            Enviar anuncio
          </Button>
        </Form>
      </Card>
    </div>
  );
}
