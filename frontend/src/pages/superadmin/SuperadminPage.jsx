import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  App,
  Avatar,
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Col,
  Row,
  Select,
  Space,
  Statistic,
  Switch,
  Table,
  Tag,
  Tabs,
  Typography,
} from 'antd';
import {
  AppstoreOutlined,
  BarChartOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CreditCardOutlined,
  DollarCircleOutlined,
  ExclamationCircleOutlined,
  EditOutlined,
  EyeOutlined,
  HistoryOutlined,
  PauseCircleOutlined,
  PlusOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  SearchOutlined,
  ShopOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { superadminApi } from '../../api/superadmin.api';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { getErrorMessage } from '../../utils/errors';
import PaymentRequestsPanel from './PaymentRequestsPanel';
import SalesAuditPanel from './SalesAuditPanel';
import ShopSupportModal from './ShopSupportModal';

const { Title, Text } = Typography;
const PAGE_SIZE = 15;
const currency = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

const SUBSCRIPTION_STATES = {
  active: { label: 'Activa', color: 'success' },
  grace: { label: 'En gracia', color: 'warning' },
  expired: { label: 'Vencida', color: 'error' },
  unpaid: { label: 'Pendiente de pago', color: 'default' },
  suspended: { label: 'Suspendida', color: 'error' },
};

const formatDate = (value) => (value ? String(value).slice(0, 10) : '—');

function MetricCard({ title, value, hint, icon, tone, loading, formatter }) {
  return (
    <Card
      loading={loading}
      className="h-full rounded-2xl border-slate-200 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md"
      styles={{ body: { padding: 20 } }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Text type="secondary" className="text-sm">{title}</Text>
          <Statistic
            value={value}
            formatter={formatter}
            valueStyle={{ marginTop: 6, color: '#0f172a', fontSize: 28, fontWeight: 700, lineHeight: 1.15 }}
          />
          <Text type="secondary" className="mt-2 block truncate text-xs">{hint}</Text>
        </div>
        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg ${tone}`}>
          {icon}
        </div>
      </div>
    </Card>
  );
}

function StatusSummary({ label, value, icon, tone, dot }) {
  return (
    <div className="flex min-w-36 items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-3">
      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tone}`}>{icon}</div>
      <div className="min-w-0">
        <Text type="secondary" className="block truncate text-xs">{label}</Text>
        <div className="mt-0.5 flex items-center gap-2">
          <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
          <Text strong>{value}</Text>
        </div>
      </div>
    </div>
  );
}

function PlanEditorModal({ plan, onClose, onSaved }) {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    form.setFieldsValue(
      plan
        ? {
            name: plan.name,
            description: plan.description ?? '',
            durationMonths: plan.duration_months,
            priceCop: Number(plan.price_cop),
            isActive: Boolean(plan.is_active),
          }
        : { name: '', description: '', durationMonths: 1, priceCop: null, isActive: true }
    );
  }, [form, plan]);

  const handleFinish = async (values) => {
    setSaving(true);
    try {
      const payload = {
        name: values.name.trim(),
        description: values.description?.trim() || undefined,
        durationMonths: values.durationMonths,
        priceCop: values.priceCop,
        isActive: values.isActive,
      };
      if (plan) await superadminApi.updatePlan(plan.id, payload);
      else await superadminApi.createPlan(payload);
      message.success(plan ? 'Plan actualizado' : 'Plan creado');
      onSaved();
    } catch (error) {
      message.error(getErrorMessage(error, 'No se pudo guardar el plan'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={plan ? 'Editar plan' : 'Crear plan'}
      open
      onCancel={onClose}
      footer={null}
      destroyOnHidden
    >
      <Form form={form} layout="vertical" onFinish={handleFinish} className="pt-3">
        <Form.Item
          name="name"
          label="Nombre"
          rules={[{ required: true, min: 2, max: 80, message: 'Escribe un nombre de 2 a 80 caracteres' }]}
        >
          <Input maxLength={80} placeholder="Mensual" />
        </Form.Item>
        <Form.Item name="description" label="Descripción">
          <Input.TextArea maxLength={255} rows={2} placeholder="Descripción opcional del plan" />
        </Form.Item>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Form.Item
            name="durationMonths"
            label="Duración en meses"
            rules={[{ required: true, type: 'number', min: 1, max: 36 }]}
          >
            <InputNumber min={1} max={36} precision={0} className="w-full" />
          </Form.Item>
          <Form.Item
            name="priceCop"
            label="Precio (COP)"
            rules={[{ required: true, type: 'number', min: 1, message: 'El precio debe ser mayor que cero' }]}
          >
            <InputNumber min={1} precision={0} step={1000} className="w-full" />
          </Form.Item>
        </div>
        {plan && (
          <Form.Item name="isActive" label="Disponible para nuevas activaciones" valuePropName="checked">
            <Switch />
          </Form.Item>
        )}
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancelar</Button>
          <Button type="primary" htmlType="submit" loading={saving}>
            Guardar plan
          </Button>
        </div>
      </Form>
    </Modal>
  );
}

function ActivationModal({ shop, plans, onClose, onSaved }) {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const activePlans = plans.filter((plan) => plan.is_active);

  const handleFinish = async (values) => {
    setSaving(true);
    try {
      const result = await superadminApi.activate(shop.id, {
        planId: values.planId,
        reference: values.reference.trim(),
        notes: values.notes?.trim() || undefined,
      });
      message.success(`Suscripción activada hasta ${formatDate(result.data.endsAt)}`);
      onSaved();
    } catch (error) {
      message.error(getErrorMessage(error, 'No se pudo activar la suscripción'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={`Activar o renovar · ${shop.name}`} open onCancel={onClose} footer={null} destroyOnHidden>
      <Alert
        type="info"
        showIcon
        className="mb-4"
        title="Confirma primero que el pago ya aparece en Nequi."
        description="El sistema registrará el valor configurado para el plan y añadirá 3 días de gracia al vencimiento."
      />
      {activePlans.length === 0 ? (
        <Alert type="warning" title="Crea y habilita un plan antes de activar suscripciones." />
      ) : (
        <Form
          form={form}
          layout="vertical"
          onFinish={handleFinish}
          initialValues={{ planId: activePlans[0].id }}
        >
          <Form.Item name="planId" label="Plan" rules={[{ required: true }]}>
            <Select
              options={activePlans.map((plan) => ({
                value: plan.id,
                label: `${plan.name} · ${plan.duration_months} mes(es) · ${currency.format(Number(plan.price_cop))}`,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="reference"
            label="Referencia de la transacción Nequi"
            rules={[{ required: true, min: 3, max: 100, message: 'Registra la referencia del pago verificado' }]}
          >
            <Input maxLength={100} />
          </Form.Item>
          <Form.Item name="notes" label="Nota de verificación (opcional)">
            <Input.TextArea maxLength={255} rows={2} />
          </Form.Item>
          <div className="flex justify-end gap-2">
            <Button onClick={onClose}>Cancelar</Button>
            <Button type="primary" htmlType="submit" loading={saving}>
              Confirmar pago y activar
            </Button>
          </div>
        </Form>
      )}
    </Modal>
  );
}

export default function SuperadminPage() {
  const { message, modal } = App.useApp();
  const [searchText, setSearchText] = useState('');
  const search = useDebouncedValue(searchText.trim(), 350);
  const [page, setPage] = useState(1);
  const [shopVersion, setShopVersion] = useState(0);
  const [planVersion, setPlanVersion] = useState(0);
  const [dashboardVersion, setDashboardVersion] = useState(0);
  const [dashboardState, setDashboardState] = useState({ loading: true, error: null, data: null });
  const [shopState, setShopState] = useState({ loading: true, error: null, items: [], total: 0 });
  const [planState, setPlanState] = useState({ loading: true, error: null, items: [] });
  const [planEditor, setPlanEditor] = useState(null);
  const [activationShop, setActivationShop] = useState(null);
  const [history, setHistory] = useState(null);
  const [supportShop, setSupportShop] = useState(null);
  const [evidenceSavingShopId, setEvidenceSavingShopId] = useState(null);

  const reloadShops = useCallback(() => setShopVersion((version) => version + 1), []);
  const reloadPlans = useCallback(() => setPlanVersion((version) => version + 1), []);
  const reloadDashboard = useCallback(() => setDashboardVersion((version) => version + 1), []);

  useEffect(() => {
    let cancelled = false;
    superadminApi
      .shops({ page, limit: PAGE_SIZE, search: search || undefined })
      .then((response) => {
        if (!cancelled) {
          setShopState({
            loading: false,
            error: null,
            items: response.data,
            total: response.meta.total,
          });
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setShopState((current) => ({
            ...current,
            loading: false,
            error: getErrorMessage(error, 'No se pudieron cargar las barberías'),
          }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [page, search, shopVersion]);

  useEffect(() => {
    let cancelled = false;
    superadminApi
      .plans()
      .then((response) => {
        if (!cancelled) setPlanState({ loading: false, error: null, items: response.data });
      })
      .catch((error) => {
        if (!cancelled) {
          setPlanState((current) => ({
            ...current,
            loading: false,
            error: getErrorMessage(error, 'No se pudieron cargar los planes'),
          }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [planVersion]);

  useEffect(() => {
    let cancelled = false;
    superadminApi
      .dashboard()
      .then((response) => {
        if (!cancelled) setDashboardState({ loading: false, error: null, data: response.data });
      })
      .catch((error) => {
        if (!cancelled) {
          setDashboardState((current) => ({
            ...current,
            loading: false,
            error: getErrorMessage(error, 'No se pudieron cargar las métricas'),
          }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [dashboardVersion]);

  const openHistory = async (shop) => {
    setHistory({ shop, loading: true, error: null, items: [] });
    try {
      const response = await superadminApi.history(shop.id);
      setHistory({ shop, loading: false, error: null, items: response.data });
    } catch (error) {
      setHistory({
        shop,
        loading: false,
        error: getErrorMessage(error, 'No se pudo cargar el historial'),
        items: [],
      });
    }
  };

  const suspend = (shop) => {
    modal.confirm({
      title: 'Suspender suscripción',
      content: `Se bloquearán las operaciones de ${shop.name} y sus reservas públicas.`,
      okText: 'Suspender',
      cancelText: 'Cancelar',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await superadminApi.suspend(shop.id, 'Suspensión manual desde Superadmin');
          message.success('Suscripción suspendida');
          reloadShops();
          reloadDashboard();
        } catch (error) {
          message.error(getErrorMessage(error, 'No se pudo suspender la suscripción'));
          throw error;
        }
      },
    });
  };

  const setPaymentEvidence = async (shop, enabled) => {
    setEvidenceSavingShopId(shop.id);
    try {
      await superadminApi.setPaymentEvidence(shop.id, enabled);
      message.success(`Capturas de pago ${enabled ? 'habilitadas' : 'deshabilitadas'} para ${shop.name}`);
      reloadShops();
    } catch (error) {
      message.error(getErrorMessage(error, 'No se pudo actualizar la opción de capturas'));
    } finally {
      setEvidenceSavingShopId(null);
    }
  };

  const shopColumns = [
    {
      title: 'Barbería',
      dataIndex: 'name',
      render: (name, row) => (
        <div className="flex items-center gap-3">
          <Avatar
            shape="square"
            className="rounded-xl font-semibold"
            style={{ backgroundColor: '#e6fffb', color: '#0f766e' }}
          >
            {name?.slice(0, 1).toUpperCase()}
          </Avatar>
          <div className="min-w-0">
            <Text strong className="block truncate">{name}</Text>
            <Text type="secondary" className="text-xs">{row.slug}</Text>
          </div>
        </div>
      ),
    },
    { title: 'Teléfono', dataIndex: 'phone', responsive: ['md'], render: (value) => value || '—' },
    {
      title: 'Plan / estado',
      dataIndex: 'subscription_state',
      render: (value, row) => {
        const state = SUBSCRIPTION_STATES[value] ?? SUBSCRIPTION_STATES.unpaid;
        return (
          <div className="flex flex-col items-start gap-1">
            <Tag color={state.color}>{state.label}</Tag>
            <Text type="secondary">{row.plan_name || 'Sin plan'}</Text>
          </div>
        );
      },
    },
    {
      title: 'Vencimiento',
      dataIndex: 'ends_at',
      responsive: ['md'],
      render: (value, row) => (
        <div>
          <Text>{formatDate(value)}</Text>
          {row.subscription_state === 'grace' && (
            <>
              <br />
              <Text type="warning">Gracia hasta {formatDate(row.grace_until)}</Text>
            </>
          )}
        </div>
      ),
    },
    {
      title: 'Capturas',
      dataIndex: 'payment_evidence_enabled',
      render: (enabled, row) => (
        <Switch
          size="small"
          checked={Boolean(enabled)}
          loading={evidenceSavingShopId === row.id}
          checkedChildren="Sí"
          unCheckedChildren="No"
          onChange={(checked) => setPaymentEvidence(row, checked)}
          aria-label={`Capturas de pago para ${row.name}`}
        />
      ),
    },
    {
      title: '',
      align: 'right',
      render: (_, row) => (
        <Space wrap>
          <Button size="small" icon={<EyeOutlined />} onClick={() => setSupportShop(row)}>
            Soporte
          </Button>
          <Button size="small" type="primary" onClick={() => setActivationShop(row)} disabled={!planState.items.length}>
            Activar / renovar
          </Button>
          {row.subscription_id && (
            <Button
              size="small"
              danger
              onClick={() => suspend(row)}
              disabled={row.subscription_state === 'suspended'}
            >
              Suspender
            </Button>
          )}
          <Button size="small" icon={<HistoryOutlined />} onClick={() => openHistory(row)}>
            Historial
          </Button>
        </Space>
      ),
    },
  ];

  const planColumns = [
    { title: 'Plan', dataIndex: 'name', render: (name, row) => <Text strong>{name}{!row.is_active && ' (inactivo)'}</Text> },
    { title: 'Duración', dataIndex: 'duration_months', render: (value) => `${value} mes(es)` },
    { title: 'Precio', dataIndex: 'price_cop', render: (value) => currency.format(Number(value)) },
    { title: 'Descripción', dataIndex: 'description', responsive: ['md'], render: (value) => value || '—' },
    {
      title: '',
      align: 'right',
      render: (_, plan) => (
        <Button size="small" icon={<EditOutlined />} onClick={() => setPlanEditor(plan)}>
          Editar
        </Button>
      ),
    },
  ];

  const historyColumns = [
    {
      title: 'Movimiento',
      dataIndex: 'action',
      render: (value) =>
        ({ activated: 'Activación', renewed: 'Renovación', plan_changed: 'Cambio de plan', suspended: 'Suspensión' })[
          value
        ] ?? value,
    },
    { title: 'Plan', dataIndex: 'plan_name', render: (value) => value || '—' },
    { title: 'Pago', dataIndex: 'amount_cop', render: (value) => (value ? currency.format(Number(value)) : '—') },
    { title: 'Referencia Nequi', dataIndex: 'external_reference', render: (value) => value || '—' },
    { title: 'Vencimiento', dataIndex: 'ends_at', render: formatDate },
    { title: 'Verificó', dataIndex: 'actor_name' },
  ];

  const dashboard = dashboardState.data;
  const dateLabel = new Intl.DateTimeFormat('es-CO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
  const overviewMetrics = [
    {
      title: 'Barberías registradas',
      value: dashboard?.totalShops ?? 0,
      hint: 'Negocios en la plataforma',
      icon: <ShopOutlined />,
      tone: 'bg-teal-50 text-teal-700',
    },
    {
      title: 'Suscripciones activas',
      value: dashboard?.active ?? 0,
      hint: 'Con acceso operativo',
      icon: <SafetyCertificateOutlined />,
      tone: 'bg-emerald-50 text-emerald-700',
    },
    {
      title: 'Solicitudes pendientes',
      value: dashboard?.pendingPaymentRequests ?? 0,
      hint: 'Requieren revisión de pago',
      icon: <CreditCardOutlined />,
      tone: 'bg-amber-50 text-amber-700',
    },
    {
      title: 'Recaudado este mes',
      value: dashboard?.collectedThisMonthCop ?? 0,
      formatter: (value) => currency.format(Number(value)),
      hint: 'Pagos de suscripción verificados',
      icon: <DollarCircleOutlined />,
      tone: 'bg-sky-50 text-sky-700',
    },
  ];
  const subscriptionStates = [
    {
      label: 'En periodo de gracia',
      value: dashboard?.inGrace ?? 0,
      icon: <ClockCircleOutlined />,
      tone: 'bg-amber-50 text-amber-700',
      dot: 'bg-amber-500',
    },
    {
      label: 'Por vencer en 7 días',
      value: dashboard?.expiringSoon ?? 0,
      icon: <WarningOutlined />,
      tone: 'bg-orange-50 text-orange-700',
      dot: 'bg-orange-500',
    },
    {
      label: 'Vencidas',
      value: dashboard?.expired ?? 0,
      icon: <ExclamationCircleOutlined />,
      tone: 'bg-rose-50 text-rose-700',
      dot: 'bg-rose-500',
    },
    {
      label: 'Sin plan activo',
      value: dashboard?.unpaid ?? 0,
      icon: <CreditCardOutlined />,
      tone: 'bg-slate-100 text-slate-600',
      dot: 'bg-slate-400',
    },
    {
      label: 'Suspendidas',
      value: dashboard?.suspended ?? 0,
      icon: <PauseCircleOutlined />,
      tone: 'bg-red-50 text-red-700',
      dot: 'bg-red-500',
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-[1680px] flex-col gap-6 pb-4">
      <section className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-teal-950 px-6 py-7 text-white shadow-xl shadow-slate-900/10 sm:px-8 sm:py-9">
        <div className="pointer-events-none absolute -right-20 -top-28 h-80 w-80 rounded-full bg-teal-400/10 blur-3xl" />
        <div className="pointer-events-none absolute bottom-[-140px] right-1/4 h-64 w-64 rounded-full bg-cyan-300/10 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium uppercase tracking-[0.16em] text-teal-100">
              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.8)]" />
              Barber POS · Centro de control
            </div>
            <Title level={1} className="!mb-2 !text-3xl !font-semibold !tracking-tight !text-white sm:!text-4xl">
              Panel de Superadmin
            </Title>
            <Text className="block max-w-xl !text-sm !leading-6 !text-slate-300 sm:!text-base">
              Administra barberías, revisa pagos y supervisa la operación de toda tu plataforma desde un solo lugar.
            </Text>
            <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-300">
              <span className="capitalize">{dateLabel}</span>
              <span className="hidden text-slate-600 sm:inline">/</span>
              <span className="inline-flex items-center gap-1.5">
                <SafetyCertificateOutlined className="text-teal-300" />
                Administración global
              </span>
            </div>
          </div>
          <Button
            icon={<ReloadOutlined />}
            onClick={() => {
              reloadDashboard();
              reloadShops();
              reloadPlans();
            }}
            className="h-11 shrink-0 border-white/20 bg-white/10 px-4 font-medium text-white shadow-sm hover:!border-white/40 hover:!bg-white/15 hover:!text-white"
          >
            Actualizar panel
          </Button>
        </div>
      </section>

      {dashboardState.error && <Alert type="error" showIcon title={dashboardState.error} />}

      <section aria-label="Métricas principales">
        <Row gutter={[16, 16]}>
          {overviewMetrics.map((metric) => (
            <Col key={metric.title} xs={24} sm={12} xl={6}>
              <MetricCard {...metric} loading={dashboardState.loading} />
            </Col>
          ))}
        </Row>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <Text strong className="block text-base">Estado de suscripciones</Text>
            <Text type="secondary" className="text-sm">Alertas y renovaciones que requieren seguimiento</Text>
          </div>
          <Tag color="processing" bordered={false}>Gracia de 3 días</Tag>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
          {subscriptionStates.map((status) => (
            <StatusSummary key={status.label} {...status} value={dashboardState.loading ? '—' : status.value} />
          ))}
        </div>
      </section>

      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-2 px-5 pt-5 sm:flex-row sm:items-end sm:px-6">
          <div>
            <Text className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">Gestión de plataforma</Text>
            <Title level={4} className="!mb-1 !mt-1 !text-slate-900">Operación y herramientas</Title>
            <Text type="secondary" className="text-sm">Gestiona cuentas, planes, pagos y auditorías.</Text>
          </div>
          <Tag color="processing" bordered={false} className="mr-0 w-fit">
            <span className="inline-flex items-center gap-1.5"><CheckCircleOutlined /> Control global</span>
          </Tag>
        </div>
        <Tabs
          className="px-3 sm:px-6"
          tabBarStyle={{ marginBottom: 20 }}
          items={[
          {
            key: 'requests',
            label: (
              <span className="inline-flex items-center gap-2">
                <CreditCardOutlined />
                Solicitudes
                <Tag color="warning" bordered={false} className="mr-0">
                  {dashboard?.pendingPaymentRequests ?? '…'}
                </Tag>
              </span>
            ),
            children: (
              <PaymentRequestsPanel
                onReviewed={() => {
                  reloadDashboard();
                  reloadShops();
                }}
              />
            ),
          },
          {
            key: 'shops',
            label: (
              <span className="inline-flex items-center gap-2">
                <ShopOutlined /> Barberías <Tag bordered={false} className="mr-0">{shopState.total}</Tag>
              </span>
            ),
            children: (
              <Card className="rounded-2xl border-slate-100 shadow-none" styles={{ body: { padding: 20 } }}>
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <Input
                    allowClear
                    prefix={<SearchOutlined />}
                    placeholder="Buscar barbería por nombre, enlace o teléfono"
                    value={searchText}
                    onChange={(event) => {
                      setSearchText(event.target.value);
                      setPage(1);
                    }}
                    className="w-full sm:max-w-md"
                  />
                  <Button icon={<ReloadOutlined />} onClick={reloadShops}>Actualizar lista</Button>
                </div>
                {shopState.error && <Alert type="error" showIcon title={shopState.error} className="mb-4" />}
                <Table
                  rowKey="id"
                  size="middle"
                  rowClassName={(_, index) => (index % 2 ? 'bg-slate-50/60' : '')}
                  loading={shopState.loading}
                  columns={shopColumns}
                  dataSource={shopState.items}
                  pagination={{
                    current: page,
                    pageSize: PAGE_SIZE,
                    total: shopState.total,
                    showSizeChanger: false,
                    onChange: setPage,
                  }}
                  scroll={{ x: 1050 }}
                />
              </Card>
            ),
          },
          {
            key: 'plans',
            label: (
              <span className="inline-flex items-center gap-2">
                <AppstoreOutlined /> Planes <Tag bordered={false} className="mr-0">{planState.items.length}</Tag>
              </span>
            ),
            children: (
              <Card className="rounded-2xl border-slate-100 shadow-none" styles={{ body: { padding: 20 } }}>
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <Text strong className="block">Planes de suscripción</Text>
                    <Text type="secondary">Configura duración y precio en pesos colombianos.</Text>
                  </div>
                  <Space>
                    <Button icon={<ReloadOutlined />} onClick={reloadPlans}>Actualizar</Button>
                    <Button type="primary" icon={<PlusOutlined />} onClick={() => setPlanEditor({})}>
                      Crear plan
                    </Button>
                  </Space>
                </div>
                {planState.error && <Alert type="error" showIcon title={planState.error} className="mb-4" />}
                <Table
                  rowKey="id"
                  size="middle"
                  rowClassName={(_, index) => (index % 2 ? 'bg-slate-50/60' : '')}
                  loading={planState.loading}
                  columns={planColumns}
                  dataSource={planState.items}
                  pagination={false}
                  scroll={{ x: 760 }}
                />
              </Card>
            ),
          },
          {
            key: 'sales-audit',
            label: (
              <span className="inline-flex items-center gap-2">
                <BarChartOutlined /> Auditoría de ventas
              </span>
            ),
            children: (
              <Card className="rounded-2xl border-slate-100 shadow-none" styles={{ body: { padding: 20 } }}>
                <SalesAuditPanel />
              </Card>
            ),
          },
        ]}
      />
      </section>

      {planEditor && (
        <PlanEditorModal
          key={planEditor.id ?? 'new'}
          plan={planEditor.id ? planEditor : null}
          onClose={() => setPlanEditor(null)}
          onSaved={() => {
            setPlanEditor(null);
            reloadPlans();
          }}
        />
      )}
      {activationShop && (
        <ActivationModal
          key={activationShop.id}
          shop={activationShop}
          plans={planState.items}
          onClose={() => setActivationShop(null)}
          onSaved={() => {
            setActivationShop(null);
            reloadShops();
            reloadDashboard();
          }}
        />
      )}
      {history && (
        <Modal
          title={`Historial de suscripción · ${history.shop.name}`}
          open
          onCancel={() => setHistory(null)}
          footer={null}
          width={900}
        >
          {history.error && <Alert type="error" showIcon title={history.error} className="mb-3" />}
          <Table
            rowKey="id"
            size="small"
            loading={history.loading}
            columns={historyColumns}
            dataSource={history.items}
            pagination={{ pageSize: 8 }}
            scroll={{ x: 700 }}
          />
        </Modal>
      )}
      {supportShop && <ShopSupportModal shop={supportShop} onClose={() => setSupportShop(null)} />}
    </div>
  );
}
