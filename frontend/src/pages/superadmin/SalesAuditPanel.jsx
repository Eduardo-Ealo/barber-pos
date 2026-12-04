import { useEffect, useState } from 'react';
import { Alert, App, Button, DatePicker, Select, Table, Tag, Typography } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { superadminApi } from '../../api/superadmin.api';
import { getErrorMessage } from '../../utils/errors';
import { formatDateTime, formatMoney } from '../../utils/format';

const { RangePicker } = DatePicker;
const { Text } = Typography;
const PAGE_SIZE = 20;
const MAX_RANGE_DAYS = 93;
const STATUS_OPTIONS = [
  { value: 'all', label: 'Todos los estados' },
  { value: 'completed', label: 'Completadas' },
  { value: 'voided', label: 'Anuladas' },
];

const initialRange = () => {
  const to = dayjs();
  return [to.subtract(29, 'day'), to];
};

export default function SalesAuditPanel() {
  const { message } = App.useApp();
  const [range, setRange] = useState(initialRange);
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({ loading: true, error: null, items: [], total: 0 });

  const from = range[0].format('YYYY-MM-DD');
  const to = range[1].format('YYYY-MM-DD');

  useEffect(() => {
    let cancelled = false;
    superadminApi
      .salesAudit({
        from,
        to,
        page,
        limit: PAGE_SIZE,
        status: status === 'all' ? undefined : status,
      })
      .then((response) => {
        if (!cancelled) {
          setState({ loading: false, error: null, items: response.data, total: response.meta.total });
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setState((current) => ({
            ...current,
            loading: false,
            error: getErrorMessage(error, 'No se pudo cargar la auditoría de ventas'),
          }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [from, to, page, status, version]);

  const markLoading = () => setState((current) => ({ ...current, loading: true, error: null }));

  const columns = [
    { title: 'Barbería', dataIndex: ['barbershop', 'name'] },
    {
      title: 'Venta',
      render: (_, row) => (
        <div>
          <Text strong>#{row.id}</Text>
          <br />
          <Text type="secondary" className="text-xs">{formatDateTime(row.createdAt)}</Text>
        </div>
      ),
    },
    { title: 'Cliente', dataIndex: 'customerName', render: (name) => name || 'Sin cliente' },
    { title: 'Cobró', dataIndex: ['cashier', 'name'] },
    {
      title: 'Pagos',
      dataIndex: 'paymentMethods',
      render: (methods) => methods?.length ? methods.join(', ') : '—',
    },
    {
      title: 'Total',
      dataIndex: 'totalAmount',
      align: 'right',
      render: (amount) => formatMoney(amount),
    },
    {
      title: 'Estado',
      render: (_, row) =>
        row.status === 'voided' ? <Tag color="red">Anulada</Tag> : <Tag color="green">Completada</Tag>,
    },
    {
      title: 'Anulada por',
      render: (_, row) =>
        row.status !== 'voided' ? (
          '—'
        ) : (
          <div>
            <Text strong>{row.voidedBy?.name ?? 'Usuario no disponible'}</Text>
            <br />
            <Text type="secondary" className="text-xs">
              {row.voidReason || 'Sin motivo'} · {formatDateTime(row.voidedAt)}
            </Text>
          </div>
        ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Text type="secondary">Registro global de ventas. Cada administrador de barbería solo consulta su propia tienda.</Text>
        <Button
          icon={<ReloadOutlined />}
          onClick={() => {
            markLoading();
            setVersion((current) => current + 1);
          }}
        >
          Actualizar
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <RangePicker
          allowClear={false}
          value={range}
          format="DD/MM/YYYY"
          onChange={(values) => {
            if (!values?.[0] || !values?.[1]) return;
            if (values[1].diff(values[0], 'day') + 1 > MAX_RANGE_DAYS) {
              message.warning(`El rango máximo es de ${MAX_RANGE_DAYS} días`);
              return;
            }
            markLoading();
            setRange(values);
            setPage(1);
          }}
        />
        <Select
          value={status}
          options={STATUS_OPTIONS}
          onChange={(value) => {
            markLoading();
            setStatus(value);
            setPage(1);
          }}
          style={{ minWidth: 180 }}
        />
      </div>

      {state.error && <Alert type="error" showIcon title={state.error} />}

      <Table
        rowKey="id"
        size="middle"
        loading={state.loading}
        columns={columns}
        dataSource={state.items}
        scroll={{ x: 1100 }}
        locale={{ emptyText: 'No hay ventas en este periodo' }}
        pagination={{
          current: page,
          pageSize: PAGE_SIZE,
          total: state.total,
          showSizeChanger: false,
          hideOnSinglePage: true,
          onChange: (nextPage) => {
            markLoading();
            setPage(nextPage);
          },
        }}
      />
    </div>
  );
}
