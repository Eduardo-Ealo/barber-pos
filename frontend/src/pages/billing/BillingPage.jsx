import { useEffect, useState } from 'react';
import { Alert, App, Button, Card, Form, Input, Select, Table, Tag, Typography } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { billingApi } from '../../api/billing.api';
import { getErrorMessage } from '../../utils/errors';

const { Title, Text } = Typography;
const currency = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});
const formatDate = (value) => (value ? String(value).slice(0, 10) : '—');
const SUBSCRIPTION_STATES = {
  active: 'Activa',
  grace: 'En periodo de gracia',
  expired: 'Vencida',
  unpaid: 'Pendiente de pago',
  suspended: 'Suspendida',
};
const REQUEST_STATES = {
  pending: { label: 'Pendiente', color: 'processing' },
  approved: { label: 'Aprobada', color: 'success' },
  rejected: { label: 'Rechazada', color: 'error' },
};

export default function BillingPage() {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({ loading: true, error: null, data: null });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    billingApi
      .current()
      .then((response) => {
        if (!cancelled) setState({ loading: false, error: null, data: response.data });
      })
      .catch((error) => {
        if (!cancelled) {
          setState((current) => ({
            ...current,
            loading: false,
            error: getErrorMessage(error, 'No se pudo cargar la información de suscripción'),
          }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [version]);

  const submitRequest = async (values) => {
    setSaving(true);
    try {
      await billingApi.submitPaymentRequest({
        planId: values.planId,
        reference: values.reference.trim(),
        notes: values.notes?.trim() || undefined,
      });
      message.success('Solicitud enviada. La revisaremos cuando confirmemos el pago en Nequi.');
      form.resetFields();
      setVersion((current) => current + 1);
    } catch (error) {
      message.error(getErrorMessage(error, 'No se pudo enviar la solicitud'));
    } finally {
      setSaving(false);
    }
  };

  const data = state.data;
  const pendingRequest = data?.paymentRequests?.some((request) => request.status === 'pending');
  const subscription = data?.subscription;
  const requestColumns = [
    { title: 'Plan', dataIndex: 'plan_name_snapshot' },
    { title: 'Referencia Nequi', dataIndex: 'external_reference' },
    { title: 'Valor', dataIndex: 'amount_cop', render: (value) => currency.format(Number(value)) },
    { title: 'Enviada', dataIndex: 'submitted_at', render: formatDate },
    {
      title: 'Estado',
      dataIndex: 'status',
      render: (value) => <Tag color={REQUEST_STATES[value]?.color}>{REQUEST_STATES[value]?.label ?? value}</Tag>,
    },
    {
      title: 'Detalle',
      dataIndex: 'rejection_reason',
      render: (value) => value || '—',
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Title level={3} className="mb-0">Suscripción</Title>
          <Text type="secondary">Consulta tu plan y registra el pago para solicitar una activación o renovación.</Text>
        </div>
        <Button
          icon={<ReloadOutlined />}
          loading={state.loading}
          onClick={() => setVersion((current) => current + 1)}
        >
          Actualizar
        </Button>
      </div>

      {state.error && <Alert type="error" showIcon title={state.error} />}

      <Card loading={state.loading} title="Estado actual">
        {subscription ? (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Text><strong>Plan:</strong> {subscription.plan_name}</Text>
            <Text><strong>Estado:</strong> {SUBSCRIPTION_STATES[subscription.subscription_state] ?? subscription.subscription_state}</Text>
            <Text><strong>Vence:</strong> {formatDate(subscription.ends_at)}</Text>
            {subscription.subscription_state === 'grace' && (
              <Text type="warning"><strong>Gracia hasta:</strong> {formatDate(subscription.grace_until)}</Text>
            )}
          </div>
        ) : (
          <Text type="secondary">Aún no tienes una suscripción activada.</Text>
        )}
      </Card>

      <Card title="Registrar pago por Nequi">
        <div className="mb-4 flex flex-col gap-3">
          <Alert
            type="info"
            showIcon
            title="La activación es manual"
            description="Paga el valor exacto del plan y registra la referencia de Nequi. El acceso se activa después de que el Superadmin verifique el pago."
          />
          {data?.nequiPaymentPhone ? (
            <Text><strong>Número Nequi:</strong> {data.nequiPaymentPhone}</Text>
          ) : (
            <Alert
              type="warning"
              showIcon
              title="El número de Nequi aún no está configurado"
              description="Contacta al administrador para obtener los datos de pago antes de transferir."
            />
          )}
        </div>
        {pendingRequest && (
          <Alert
            className="mb-4"
            type="warning"
            showIcon
            title="Tienes una solicitud pendiente"
            description="Espera la revisión antes de enviar otra referencia."
          />
        )}
        <Form form={form} layout="vertical" onFinish={submitRequest}>
          <Form.Item
            name="planId"
            label="Plan"
            rules={[{ required: true, message: 'Selecciona un plan' }]}
          >
            <Select
              placeholder="Selecciona el plan que pagaste"
              options={(data?.plans ?? []).map((plan) => ({
                value: plan.id,
                label: `${plan.name} · ${plan.duration_months} mes(es) · ${currency.format(Number(plan.price_cop))}`,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="reference"
            label="Referencia de la transacción"
            rules={[{ required: true, min: 3, max: 100, message: 'Ingresa una referencia válida' }]}
          >
            <Input maxLength={100} placeholder="Referencia que aparece en Nequi" />
          </Form.Item>
          <Form.Item name="notes" label="Nota (opcional)">
            <Input.TextArea maxLength={255} rows={2} placeholder="Información que ayude a identificar el pago" />
          </Form.Item>
          <Button
            type="primary"
            htmlType="submit"
            loading={saving}
            disabled={pendingRequest || !data?.plans?.length}
          >
            Enviar solicitud de pago
          </Button>
        </Form>
      </Card>

      <Card title="Solicitudes anteriores">
        <Table
          rowKey="id"
          size="middle"
          loading={state.loading}
          columns={requestColumns}
          dataSource={data?.paymentRequests ?? []}
          pagination={{ pageSize: 8 }}
          scroll={{ x: 760 }}
        />
      </Card>
    </div>
  );
}
