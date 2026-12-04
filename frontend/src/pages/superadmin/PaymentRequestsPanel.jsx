import { useEffect, useState } from 'react';
import { Alert, App, Button, Card, Form, Input, Modal, Space, Table, Typography } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { superadminApi } from '../../api/superadmin.api';
import { getErrorMessage } from '../../utils/errors';

const { Text } = Typography;
const currency = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});
const PAGE_SIZE = 15;
const formatDate = (value) => (value ? String(value).slice(0, 10) : '—');

function RejectRequestModal({ request, onClose, onRejected }) {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);

  const submit = async ({ reason }) => {
    setSaving(true);
    try {
      await superadminApi.rejectPaymentRequest(request.id, reason.trim());
      message.success('Solicitud rechazada y barbería notificada');
      onRejected();
    } catch (error) {
      message.error(getErrorMessage(error, 'No se pudo rechazar la solicitud'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={`Rechazar solicitud · ${request.barbershop_name}`} open onCancel={onClose} footer={null}>
      <Form form={form} layout="vertical" onFinish={submit}>
        <Form.Item
          name="reason"
          label="Motivo"
          rules={[{ required: true, min: 3, max: 255, message: 'Escribe un motivo de 3 a 255 caracteres' }]}
        >
          <Input.TextArea maxLength={255} rows={3} />
        </Form.Item>
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancelar</Button>
          <Button danger type="primary" htmlType="submit" loading={saving}>Rechazar solicitud</Button>
        </div>
      </Form>
    </Modal>
  );
}

export default function PaymentRequestsPanel({ onReviewed }) {
  const { message, modal } = App.useApp();
  const [version, setVersion] = useState(0);
  const [page, setPage] = useState(1);
  const [rejecting, setRejecting] = useState(null);
  const [state, setState] = useState({ loading: true, error: null, items: [], total: 0 });

  useEffect(() => {
    let cancelled = false;
    superadminApi
      .paymentRequests({ page, limit: PAGE_SIZE, status: 'pending' })
      .then((response) => {
        if (!cancelled) {
          setState({
            loading: false,
            error: null,
            items: response.data,
            total: response.meta.total,
          });
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setState((current) => ({
            ...current,
            loading: false,
            error: getErrorMessage(error, 'No se pudieron cargar las solicitudes'),
          }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [page, version]);

  const refresh = () => {
    setPage(1);
    setVersion((current) => current + 1);
    onReviewed();
  };

  const approve = (request) => {
    modal.confirm({
      title: 'Aprobar pago y activar suscripción',
      content: `Confirma que verificaste en Nequi la referencia ${request.external_reference} por ${currency.format(
        Number(request.amount_cop)
      )}.`,
      okText: 'Aprobar y activar',
      cancelText: 'Cancelar',
      onOk: async () => {
        try {
          const response = await superadminApi.approvePaymentRequest(request.id);
          message.success(`Pago aprobado. Suscripción activa hasta ${formatDate(response.data.endsAt)}`);
          refresh();
        } catch (error) {
          message.error(getErrorMessage(error, 'No se pudo aprobar el pago'));
          throw error;
        }
      },
    });
  };

  const columns = [
    {
      title: 'Barbería',
      dataIndex: 'barbershop_name',
      render: (name, row) => (
        <div>
          <Text strong>{name}</Text>
          <br />
          <Text type="secondary">{row.slug}</Text>
        </div>
      ),
    },
    {
      title: 'Plan / valor',
      dataIndex: 'plan_name_snapshot',
      render: (name, row) => (
        <div>
          <Text>{name} · {row.duration_months} mes(es)</Text>
          <br />
          <Text type="secondary">{currency.format(Number(row.amount_cop))}</Text>
        </div>
      ),
    },
    {
      title: 'Referencia',
      dataIndex: 'external_reference',
      render: (value, row) => (
        <div>
          <Text strong>{value}</Text>
          <br />
          <Text type="secondary">{row.notes || 'Sin nota'}</Text>
        </div>
      ),
    },
    { title: 'Fecha', dataIndex: 'submitted_at', render: formatDate, responsive: ['md'] },
    {
      title: '',
      align: 'right',
      render: (_, request) => (
        <Space>
          <Button type="primary" size="small" onClick={() => approve(request)}>Aprobar</Button>
          <Button danger size="small" onClick={() => setRejecting(request)}>Rechazar</Button>
        </Space>
      ),
    },
  ];

  return (
    <>
      <Card
        title={`Solicitudes pendientes (${state.total})`}
        extra={<Button icon={<ReloadOutlined />} onClick={() => setVersion((current) => current + 1)}>Actualizar</Button>}
      >
        {state.error && <Alert type="error" showIcon title={state.error} className="mb-3" />}
        <Alert
          type="warning"
          showIcon
          className="mb-4"
          title="Verifica cada pago directamente en Nequi antes de aprobarlo."
        />
        <Table
          rowKey="id"
          size="middle"
          loading={state.loading}
          columns={columns}
          dataSource={state.items}
          pagination={{ current: page, pageSize: PAGE_SIZE, total: state.total, onChange: setPage }}
          scroll={{ x: 760 }}
        />
      </Card>
      {rejecting && (
        <RejectRequestModal
          request={rejecting}
          onClose={() => setRejecting(null)}
          onRejected={() => {
            setRejecting(null);
            refresh();
          }}
        />
      )}
    </>
  );
}
