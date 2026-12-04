import { useEffect, useState } from 'react';
import {
  Alert,
  App,
  Button,
  DatePicker,
  Modal,
  Row,
  Col,
  Select,
  Statistic,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { superadminApi } from '../../api/superadmin.api';
import { getErrorMessage } from '../../utils/errors';
import { formatDateTime, formatMoney } from '../../utils/format';

const { RangePicker } = DatePicker;
const { Text } = Typography;
const PAGE_SIZE = 20;
const MAX_RANGE_DAYS = 31;

const SECTIONS = {
  sales: superadminApi.supportSales,
  cashRegisters: superadminApi.supportCashRegisters,
  appointments: superadminApi.supportAppointments,
  inventory: superadminApi.supportInventory,
  team: superadminApi.supportTeam,
  clients: superadminApi.supportClients,
};

const STATUS_LABELS = {
  completed: 'Completada',
  voided: 'Anulada',
  open: 'Abierta',
  closed: 'Cerrada',
  pending: 'Pendiente',
  confirmed: 'Confirmada',
  cancelled: 'Cancelada',
  no_show: 'No asistió',
};

const APPOINTMENT_STATUS_OPTIONS = [
  { value: 'all', label: 'Todos los estados' },
  { value: 'pending', label: 'Pendientes' },
  { value: 'confirmed', label: 'Confirmadas' },
  { value: 'completed', label: 'Completadas' },
  { value: 'cancelled', label: 'Canceladas' },
  { value: 'no_show', label: 'No asistió' },
];

const ROLE_LABELS = { admin: 'Administrador', cashier: 'Cajero', barber: 'Barbero' };

const salesColumns = [
  {
    title: 'Venta',
    render: (_, row) => (
      <div>
        <Text strong>#{row.id}</Text>
        <br />
        <Text type="secondary">{formatDateTime(row.createdAt)}</Text>
      </div>
    ),
  },
  { title: 'Cliente', dataIndex: 'customerName', render: (name) => name || 'Sin cliente' },
  { title: 'Cobró', dataIndex: ['cashier', 'name'] },
  { title: 'Pagos', dataIndex: 'paymentMethods', render: (methods) => methods?.join(', ') || '—' },
  { title: 'Total', dataIndex: 'totalAmount', align: 'right', render: formatMoney },
  {
    title: 'Estado',
    dataIndex: 'status',
    render: (status) => <Tag color={status === 'voided' ? 'red' : 'green'}>{STATUS_LABELS[status] ?? status}</Tag>,
  },
  {
    title: 'Anulación',
    render: (_, row) =>
      row.status !== 'voided' ? (
        '—'
      ) : (
        <div>
          <Text strong>{row.voidedBy?.name ?? 'Usuario no disponible'}</Text>
          <br />
          <Text type="secondary">{row.voidReason || 'Sin motivo'}</Text>
          <br />
          <Text type="secondary">{formatDateTime(row.voidedAt)}</Text>
        </div>
      ),
  },
];

const cashRegisterColumns = [
  { title: 'Caja', dataIndex: 'id', render: (id) => `#${id}` },
  {
    title: 'Estado',
    dataIndex: 'status',
    render: (status) => <Tag color={status === 'open' ? 'green' : 'default'}>{STATUS_LABELS[status] ?? status}</Tag>,
  },
  { title: 'Apertura', dataIndex: 'openedAt', render: formatDateTime },
  { title: 'Abrió', dataIndex: ['openedBy', 'name'] },
  { title: 'Cierre', dataIndex: 'closedAt', render: formatDateTime },
  { title: 'Cerró', dataIndex: ['closedBy', 'name'], render: (name) => name || '—' },
  { title: 'Base', dataIndex: 'openingAmount', align: 'right', render: formatMoney },
  { title: 'Esperado', dataIndex: 'expectedAmount', align: 'right', render: (value) => value == null ? '—' : formatMoney(value) },
  { title: 'Contado', dataIndex: 'countedAmount', align: 'right', render: (value) => value == null ? '—' : formatMoney(value) },
];

const cashMovementColumns = [
  {
    title: 'Tipo',
    dataIndex: 'type',
    render: (type) => <Tag color={type === 'income' ? 'green' : 'red'}>{type === 'income' ? 'Ingreso' : 'Egreso'}</Tag>,
  },
  { title: 'Concepto', dataIndex: 'concept' },
  { title: 'Monto', dataIndex: 'amount', align: 'right', render: formatMoney },
  { title: 'Registró', dataIndex: 'userName' },
  { title: 'Fecha', dataIndex: 'createdAt', render: formatDateTime },
];

const appointmentColumns = [
  { title: 'Fecha', dataIndex: 'startAt', render: formatDateTime },
  {
    title: 'Cliente',
    render: (_, row) => (
      <div>
        <Text>{row.client.name}</Text>
        <br />
        <Text type="secondary">{row.client.phone}</Text>
      </div>
    ),
  },
  { title: 'Barbero', dataIndex: ['barber', 'name'] },
  { title: 'Servicios', dataIndex: 'services', render: (services) => services.map((service) => service.name).join(', ') },
  {
    title: 'Estado',
    dataIndex: 'status',
    render: (status) => <Tag>{STATUS_LABELS[status] ?? status}</Tag>,
  },
  { title: 'Total', dataIndex: 'totalPrice', align: 'right', render: formatMoney },
];

const inventoryColumns = [
  {
    title: 'Producto',
    render: (_, row) => (
      <div>
        <Text strong>{row.name}</Text>
        <br />
        <Text type="secondary">{row.sku || 'Sin SKU'} · {row.categoryName || 'Sin categoría'}</Text>
      </div>
    ),
  },
  { title: 'Stock', dataIndex: 'stock', align: 'right' },
  { title: 'Mínimo', dataIndex: 'minStock', align: 'right' },
  { title: 'Precio', dataIndex: 'price', align: 'right', render: formatMoney },
  { title: 'Costo', dataIndex: 'cost', align: 'right', render: formatMoney },
  {
    title: 'Estado',
    dataIndex: 'isActive',
    render: (active, row) =>
      !active ? <Tag>Inactivo</Tag> : row.isLowStock ? <Tag color="orange">Stock bajo</Tag> : <Tag color="green">Activo</Tag>,
  },
];

const teamColumns = [
  { title: 'Nombre', dataIndex: 'name' },
  { title: 'Correo', dataIndex: 'email' },
  { title: 'Rol', dataIndex: 'role', render: (role) => ROLE_LABELS[role] ?? role },
  {
    title: 'Estado',
    dataIndex: 'isActive',
    render: (active) => <Tag color={active ? 'green' : 'default'}>{active ? 'Activo' : 'Inactivo'}</Tag>,
  },
  { title: 'Último acceso', dataIndex: 'lastLoginAt', render: formatDateTime },
];

const clientColumns = [
  { title: 'Nombre', dataIndex: 'name' },
  { title: 'Teléfono', dataIndex: 'phone' },
  { title: 'Correo', dataIndex: 'email', render: (email) => email || '—' },
  {
    title: 'Estado',
    dataIndex: 'isActive',
    render: (active) => <Tag color={active ? 'green' : 'default'}>{active ? 'Activo' : 'Inactivo'}</Tag>,
  },
  { title: 'Registrado', dataIndex: 'createdAt', render: formatDateTime },
];

const TABLE_CONFIG = {
  sales: { columns: salesColumns, rowKey: 'id' },
  cashRegisters: { columns: cashRegisterColumns, rowKey: 'id' },
  appointments: { columns: appointmentColumns, rowKey: 'id' },
  inventory: { columns: inventoryColumns, rowKey: 'id' },
  team: { columns: teamColumns, rowKey: 'id' },
  clients: { columns: clientColumns, rowKey: 'id' },
};

function CashMovementList({ shopId, registerId }) {
  const [page, setPage] = useState(1);
  const [state, setState] = useState({ key: '', error: null, items: [], total: 0 });
  const requestKey = `${shopId}:${registerId}:${page}`;

  useEffect(() => {
    let cancelled = false;
    superadminApi
      .supportCashMovements(shopId, registerId, { page, limit: 10 })
      .then((response) => {
        if (!cancelled) {
          setState({ key: requestKey, error: null, items: response.data, total: response.meta.total });
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setState({
            key: requestKey,
            error: getErrorMessage(error, 'No se pudieron cargar los movimientos de caja'),
            items: [],
            total: 0,
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [shopId, registerId, page, requestKey]);

  const current = state.key === requestKey
    ? state
    : { loading: true, error: null, items: [], total: 0 };

  return (
    <div className="flex flex-col gap-2">
      {current.error && <Alert type="error" showIcon title={current.error} />}
      <Table
        rowKey="id"
        size="small"
        columns={cashMovementColumns}
        dataSource={current.items}
        loading={current.loading}
        pagination={{
          current: page,
          pageSize: 10,
          total: current.total,
          showSizeChanger: false,
          hideOnSinglePage: true,
          onChange: setPage,
        }}
        locale={{ emptyText: 'Esta caja no tiene movimientos manuales' }}
        scroll={{ x: 'max-content' }}
      />
    </div>
  );
}

function SupportOverview({ shopId }) {
  const [state, setState] = useState({ key: '', error: null, data: null });
  const requestKey = String(shopId);

  useEffect(() => {
    let cancelled = false;
    superadminApi
      .supportOverview(shopId)
      .then((response) => {
        if (!cancelled) setState({ key: requestKey, error: null, data: response.data });
      })
      .catch((error) => {
        if (!cancelled) {
          setState({ key: requestKey, error: getErrorMessage(error, 'No se pudo cargar el resumen'), data: null });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [shopId, requestKey]);

  const current = state.key === requestKey ? state : { error: null, data: null };
  const metrics = current.data;
  const cards = [
    { title: 'Ventas completadas · 30 días', value: metrics?.sales?.completed.count ?? 0 },
    { title: 'Total vendido · 30 días', value: formatMoney(metrics?.sales?.completed.total) },
    { title: 'Ventas anuladas · 30 días', value: metrics?.sales?.voided.count ?? 0 },
    { title: 'Cajas abiertas', value: metrics?.openCashRegisters ?? 0 },
    { title: 'Citas de hoy', value: metrics?.appointmentsToday ?? 0 },
    { title: 'Productos con stock bajo', value: metrics?.lowStockProducts ?? 0 },
    { title: 'Personal activo', value: metrics?.activeTeamMembers ?? 0 },
    { title: 'Clientes registrados', value: metrics?.clients ?? 0 },
  ];

  return (
    <div className="flex flex-col gap-4">
      {current.error && <Alert type="error" showIcon title={current.error} />}
      {!metrics ? (
        <div className="py-8 text-center">
          <Text type="secondary">{current.error ? 'No hay resumen disponible' : 'Cargando resumen…'}</Text>
        </div>
      ) : (
        <>
          <Text type="secondary">Resumen operativo · {metrics.date}</Text>
          <Row gutter={[12, 12]}>
            {cards.map((card) => (
              <Col key={card.title} xs={12} md={6}>
                <Statistic title={card.title} value={card.value} />
              </Col>
            ))}
          </Row>
        </>
      )}
    </div>
  );
}

function SupportTable({ shopId, section, range, page, setPage }) {
  const [version, setVersion] = useState(0);
  const [appointmentStatus, setAppointmentStatus] = useState('all');
  const [state, setState] = useState({ key: '', error: null, items: [], total: 0 });
  const from = range[0].format('YYYY-MM-DD');
  const to = range[1].format('YYYY-MM-DD');
  const requestKey = JSON.stringify([shopId, section, page, from, to, appointmentStatus, version]);
  const config = TABLE_CONFIG[section];
  const expandable = section === 'cashRegisters'
    ? {
        expandedRowRender: (register) => (
          <CashMovementList shopId={shopId} registerId={register.id} />
        ),
      }
    : undefined;

  useEffect(() => {
    let cancelled = false;
    const params = { page, limit: PAGE_SIZE };
    if (['sales', 'cashRegisters', 'appointments'].includes(section)) {
      params.from = from;
      params.to = to;
    }
    if (section === 'appointments') params.status = appointmentStatus;

    SECTIONS[section](shopId, params)
      .then((response) => {
        if (!cancelled) {
          setState({ key: requestKey, error: null, items: response.data, total: response.meta.total });
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setState({
            key: requestKey,
            error: getErrorMessage(error, 'No se pudo cargar la información'),
            items: [],
            total: 0,
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [shopId, section, page, from, to, appointmentStatus, version, requestKey]);

  const current = state.key === requestKey
    ? state
    : { loading: true, error: null, items: [], total: 0 };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Text type="secondary">
          {['sales', 'cashRegisters', 'appointments'].includes(section)
            ? `Periodo: ${from} a ${to}`
            : 'Información actual'}
        </Text>
        <div className="flex flex-wrap items-center gap-2">
          {section === 'appointments' && (
            <Select
              value={appointmentStatus}
              options={APPOINTMENT_STATUS_OPTIONS}
              onChange={(value) => {
                setAppointmentStatus(value);
                setPage(1);
              }}
              style={{ minWidth: 170 }}
            />
          )}
          <Button icon={<ReloadOutlined />} onClick={() => setVersion((value) => value + 1)}>
            Actualizar
          </Button>
        </div>
      </div>
      {current.error && <Alert type="error" showIcon title={current.error} />}
      <Table
        rowKey={config.rowKey}
        size="small"
        loading={current.loading}
        columns={config.columns}
        expandable={expandable}
        dataSource={current.items}
        scroll={{ x: 'max-content' }}
        locale={{ emptyText: 'No hay registros para mostrar' }}
        pagination={{
          current: page,
          pageSize: PAGE_SIZE,
          total: current.total,
          showSizeChanger: false,
          hideOnSinglePage: true,
          onChange: setPage,
        }}
      />
    </div>
  );
}

export default function ShopSupportModal({ shop, onClose }) {
  const { message } = App.useApp();
  const [activeTab, setActiveTab] = useState('overview');
  const [range, setRange] = useState(() => {
    const to = dayjs();
    return [to.subtract(29, 'day'), to];
  });
  const [page, setPage] = useState(1);

  if (!shop) return null;

  const handleRangeChange = (values) => {
    if (!values?.[0] || !values?.[1]) return;
    if (values[1].diff(values[0], 'day') + 1 > MAX_RANGE_DAYS) {
      message.warning(`El rango máximo es de ${MAX_RANGE_DAYS} días`);
      return;
    }
    setRange(values);
    setPage(1);
  };

  const dateFiltered = ['sales', 'cashRegisters', 'appointments'].includes(activeTab);
  const items = [
    {
      key: 'overview',
      label: 'Resumen',
      children: activeTab === 'overview' ? <SupportOverview shopId={shop.id} /> : null,
    },
    ...[
      ['sales', 'Ventas'],
      ['cashRegisters', 'Cajas'],
      ['appointments', 'Citas'],
      ['inventory', 'Inventario'],
      ['team', 'Personal'],
      ['clients', 'Clientes'],
    ].map(([key, label]) => ({
      key,
      label,
      children:
        activeTab === key ? (
          <SupportTable
            shopId={shop.id}
            section={key}
            range={range}
            page={page}
            setPage={setPage}
          />
        ) : null,
    })),
  ];

  return (
    <Modal
      title={`Modo de soporte · ${shop.name}`}
      open
      onCancel={onClose}
      footer={null}
      width={1200}
      destroyOnHidden
    >
      <div className="flex flex-col gap-4">
        <Alert
          type="info"
          showIcon
          title="Acceso de solo lectura"
          description="Puedes revisar la información de esta barbería, pero no se pueden crear, editar, cobrar ni anular registros desde este modo."
        />
        {dateFiltered && (
          <RangePicker
            allowClear={false}
            value={range}
            format="DD/MM/YYYY"
            onChange={handleRangeChange}
          />
        )}
        <Tabs
          activeKey={activeTab}
          onChange={(key) => {
            setActiveTab(key);
            setPage(1);
          }}
          items={items}
          destroyOnHidden
        />
      </div>
    </Modal>
  );
}
