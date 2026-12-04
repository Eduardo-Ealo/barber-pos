import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Empty,
  Input,
  Modal,
  Select,
  Table,
  Tag,
  Typography,
} from 'antd';
import { AuditOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons';
import { superadminApi } from '../../api/superadmin.api';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { getErrorMessage } from '../../utils/errors';
import { formatDateTime } from '../../utils/format';

const { Text, Title } = Typography;
const PAGE_SIZE = 20;

const ACTIONS = [
  ['plan.created', 'Creó un plan'],
  ['plan.updated', 'Actualizó un plan'],
  ['payment_evidence.enabled', 'Habilitó capturas de pago'],
  ['payment_evidence.disabled', 'Deshabilitó capturas de pago'],
  ['subscription.activated', 'Activó una suscripción'],
  ['subscription.renewed', 'Renovó una suscripción'],
  ['subscription.plan_changed', 'Cambió el plan'],
  ['subscription.suspended', 'Suspendió una suscripción'],
  ['payment_request.approved', 'Aprobó un pago'],
  ['payment_request.rejected', 'Rechazó un pago'],
];
const ACTION_LABELS = Object.fromEntries(ACTIONS);

export default function PlatformAuditPage() {
  const [searchText, setSearchText] = useState('');
  const search = useDebouncedValue(searchText.trim(), 350);
  const [action, setAction] = useState();
  const [page, setPage] = useState(1);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [selectedItem, setSelectedItem] = useState(null);
  const [state, setState] = useState({
    requestKey: '',
    loading: true,
    error: null,
    items: [],
    total: 0,
  });
  const requestKey = `${page}:${search}:${action ?? ''}:${refreshVersion}`;
  const visibleState = state.requestKey === requestKey
    ? state
    : { ...state, loading: true, error: null };

  useEffect(() => {
    let cancelled = false;
    superadminApi
      .platformAudit({
        page,
        limit: PAGE_SIZE,
        search: search || undefined,
        action: action || undefined,
      })
      .then((response) => {
        if (cancelled) return;
        setState({
          requestKey,
          loading: false,
          error: null,
          items: response.data,
          total: response.meta.total,
        });
      })
      .catch((error) => {
        if (cancelled) return;
        setState((current) => ({
          ...current,
          requestKey,
          loading: false,
          error: getErrorMessage(error, 'No se pudo cargar la auditoría de plataforma'),
        }));
      });
    return () => {
      cancelled = true;
    };
  }, [page, search, action, refreshVersion, requestKey]);

  const columns = [
    { title: 'Fecha y hora', dataIndex: 'created_at', render: formatDateTime, width: 170 },
    { title: 'Superadmin', dataIndex: 'actor_name', width: 180 },
    {
      title: 'Acción',
      dataIndex: 'action',
      render: (value) => <Tag color="blue">{ACTION_LABELS[value] ?? value}</Tag>,
      width: 220,
    },
    { title: 'Elemento', dataIndex: 'entity_label', width: 210 },
    {
      title: 'Barbería',
      dataIndex: 'barbershop_name',
      render: (name) => name || '—',
      width: 180,
    },
    {
      title: 'Detalles',
      key: 'details',
      render: (_, item) => (
        <Button size="small" onClick={() => setSelectedItem(item)}>Ver detalles</Button>
      ),
      width: 120,
    },
  ];

  return (
    <div className="space-y-5">
      <section className="rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 p-5 text-white shadow-lg sm:p-7">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-indigo-100">
          <AuditOutlined />
          Control administrativo
        </div>
        <Title level={2} className="!mb-2 !mt-0 !text-white">Auditoría de plataforma</Title>
        <Text className="!text-slate-300">
          Registro de acciones administrativas exitosas, quién las realizó y a qué barbería o elemento afectaron.
        </Text>
      </section>

      <Card className="rounded-2xl border-slate-100 shadow-sm" styles={{ body: { padding: 20 } }}>
        <Alert
          type="info"
          showIcon
          title="Las consultas de soporte no se registran"
          description="La bitácora guarda cambios de planes, suscripciones, revisión de pagos y configuración de capturas. Los accesos de consulta a barberías quedan fuera."
          className="mb-4"
        />
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex w-full flex-col gap-3 sm:flex-row sm:flex-1">
            <Input
              allowClear
              prefix={<SearchOutlined />}
              placeholder="Buscar persona, barbería o elemento"
              value={searchText}
              onChange={(event) => {
                setSearchText(event.target.value);
                setPage(1);
              }}
              className="w-full sm:max-w-md"
            />
            <Select
              allowClear
              placeholder="Todas las acciones"
              value={action}
              options={ACTIONS.map(([value, label]) => ({ value, label }))}
              onChange={(value) => {
                setAction(value);
                setPage(1);
              }}
              className="w-full sm:max-w-xs"
            />
          </div>
          <Button
            icon={<ReloadOutlined />}
            loading={visibleState.loading}
            onClick={() => setRefreshVersion((version) => version + 1)}
          >
            Actualizar
          </Button>
        </div>
        {visibleState.error && <Alert type="error" showIcon title={visibleState.error} className="mb-4" />}
        <Table
          rowKey="id"
          size="middle"
          loading={visibleState.loading}
          columns={columns}
          dataSource={visibleState.items}
          pagination={{
            current: page,
            pageSize: PAGE_SIZE,
            total: visibleState.total,
            showSizeChanger: false,
            onChange: setPage,
          }}
          scroll={{ x: 1000 }}
          locale={{ emptyText: <Empty description="Aún no hay acciones registradas" /> }}
        />
      </Card>

      <Modal
        title="Detalles de la acción"
        open={Boolean(selectedItem)}
        onCancel={() => setSelectedItem(null)}
        footer={<Button onClick={() => setSelectedItem(null)}>Cerrar</Button>}
        destroyOnHidden
      >
        {selectedItem && (
          <Descriptions column={1} size="small" bordered>
            <Descriptions.Item label="Acción">
              {ACTION_LABELS[selectedItem.action] ?? selectedItem.action}
            </Descriptions.Item>
            <Descriptions.Item label="Elemento">{selectedItem.entity_label}</Descriptions.Item>
            <Descriptions.Item label="Fecha">{formatDateTime(selectedItem.created_at)}</Descriptions.Item>
            <Descriptions.Item label="Datos">
              <pre className="m-0 max-h-80 overflow-auto whitespace-pre-wrap break-words text-xs">
                {JSON.stringify(selectedItem.details ?? {}, null, 2)}
              </pre>
            </Descriptions.Item>
          </Descriptions>
        )}
      </Modal>
    </div>
  );
}
