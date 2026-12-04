import { useCallback, useEffect, useState } from 'react';
import { Alert, App, DatePicker, Segmented, Select, Table, Tag, Typography } from 'antd';
import dayjs from 'dayjs';
import { barbersApi } from '../../api/barbers.api';
import { salesApi } from '../../api/sales.api';
import { useAuth } from '../../hooks/useAuth';
import { shiftDay, todayInShop } from '../../utils/dates';
import { getErrorMessage } from '../../utils/errors';
import { formatDateTime, formatMoney } from '../../utils/format';
import { PAYMENT_METHOD_LABELS } from '../../utils/payments';
import { ROLES } from '../../utils/roles';
import SaleDetailModal from './SaleDetailModal';
import SalesSummary from './SalesSummary';
import VoidSaleModal from './VoidSaleModal';

const { RangePicker } = DatePicker;
const { Title, Text } = Typography;

const PAGE_SIZE = 20;
const MAX_RANGE_DAYS = 93; // igual que el backend

const STATUS_OPTIONS = [
  { value: 'all', label: 'Todas' },
  { value: 'completed', label: 'Completadas' },
  { value: 'voided', label: 'Anuladas' },
];

const METHOD_OPTIONS = Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => ({ value, label }));

export default function SalesPage() {
  const { message } = App.useApp();
  const { user } = useAuth();

  // El servidor es quien decide: el cajero consulta; solo el administrador anula y ve el resumen.
  const isAdmin = user.role === ROLES.ADMIN;

  const [range, setRange] = useState(() => {
    const today = todayInShop();
    return { from: today, to: today };
  });
  const [status, setStatus] = useState('all');
  const [method, setMethod] = useState(null);
  const [barberId, setBarberId] = useState(null);
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({ loading: true, error: null, items: [], total: 0, summary: null });
  const [barbers, setBarbers] = useState([]);

  const [detailId, setDetailId] = useState(null);
  const [voidTarget, setVoidTarget] = useState(null);

  const reload = useCallback(() => setVersion((current) => current + 1), []);

  // Barberos para el filtro (incluye inactivos: pudieron tener ventas en el periodo).
  useEffect(() => {
    let cancelled = false;
    barbersApi
      .list({ limit: 100 })
      .then((res) => {
        if (!cancelled) setBarbers(res.data);
      })
      .catch(() => {
        /* el filtro por barbero simplemente no se ofrece */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false; // evita pintar una respuesta vieja si ya se pidió otro filtro o página

    setState((prev) => ({ ...prev, loading: true }));
    salesApi
      .list({
        from: range.from,
        to: range.to,
        page,
        limit: PAGE_SIZE,
        status: status === 'all' ? undefined : status,
        method: method ?? undefined,
        barberId: barberId ?? undefined,
      })
      .then((res) => {
        if (!cancelled) {
          setState({
            loading: false,
            error: null,
            items: res.data,
            total: res.meta.total,
            summary: res.meta.summary ?? null, // solo existe para el administrador
          });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setState((prev) => ({
            ...prev,
            loading: false,
            error: getErrorMessage(err, 'No se pudieron cargar las ventas'),
          }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [range, page, status, method, barberId, version]);

  const today = todayInShop();
  const presets = [
    { label: 'Hoy', value: [dayjs(today), dayjs(today)] },
    { label: 'Ayer', value: [dayjs(shiftDay(today, -1)), dayjs(shiftDay(today, -1))] },
    { label: 'Últimos 7 días', value: [dayjs(shiftDay(today, -6)), dayjs(today)] },
    { label: 'Este mes', value: [dayjs(today).startOf('month'), dayjs(today)] },
  ];

  const handleRange = (values) => {
    if (!values || !values[0] || !values[1]) {
      setRange({ from: today, to: today });
      setPage(1);
      return;
    }

    const from = values[0].format('YYYY-MM-DD');
    const to = values[1].format('YYYY-MM-DD');
    if (dayjs(to).diff(dayjs(from), 'day') + 1 > MAX_RANGE_DAYS) {
      message.warning(`El rango máximo es de ${MAX_RANGE_DAYS} días`);
      return;
    }
    setRange({ from, to });
    setPage(1);
  };

  const columns = [
    {
      title: 'Venta',
      render: (_, row) => (
        <div>
          <Text strong>#{row.id}</Text>
          <br />
          <Text type="secondary" className="text-xs">
            {formatDateTime(row.createdAt)}
          </Text>
        </div>
      ),
    },
    { title: 'Cliente', dataIndex: 'customerName', render: (value) => value ?? 'Sin cliente' },
    { title: 'Ítems', dataIndex: 'itemsCount', align: 'right', responsive: ['md'] },
    {
      title: 'Pagos',
      render: (_, row) => (
        <div className="flex flex-wrap gap-1">
          {row.paymentMethods.map((paid) => (
            <Tag key={paid} className="mr-0">
              {PAYMENT_METHOD_LABELS[paid] ?? paid}
            </Tag>
          ))}
        </div>
      ),
    },
    {
      title: 'Total',
      align: 'right',
      render: (_, row) => (
        <div>
          <Text strong delete={row.status === 'voided'}>
            {formatMoney(row.totalAmount)}
          </Text>
          {row.tipAmount > 0 && (
            <>
              <br />
              <Text type="secondary" className="text-xs">
                incluye {formatMoney(row.tipAmount)} de propina
              </Text>
            </>
          )}
        </div>
      ),
    },
    {
      title: 'Estado',
      render: (_, row) =>
        row.status === 'voided' ? (
          <div>
            <Tag color="red" className="mr-0">
              Anulada
            </Tag>
            {(row.voidReason || row.voidedBy || row.voidedAt) && (
              <>
                <br />
                <Text type="secondary" className="text-xs">
                  Motivo: {row.voidReason || 'Sin motivo'}
                  {row.voidedBy ? ` · Anuló: ${row.voidedBy.name}` : ''}
                  {row.voidedAt ? ` · ${formatDateTime(row.voidedAt)}` : ''}
                </Text>
              </>
            )}
          </div>
        ) : (
          <Tag color="green" className="mr-0">
            Completada
          </Tag>
        ),
    },
    { title: 'Cobró', dataIndex: ['cashier', 'name'], responsive: ['lg'] },
  ];

  const periodText = range.from === range.to ? range.from : `${range.from} a ${range.to}`;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Title level={3} className="mb-0">
          Ventas
        </Title>
        <Text type="secondary">
          {state.total} venta(s) · {periodText}
        </Text>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <RangePicker
          allowClear={false}
          format="DD/MM/YYYY"
          value={[dayjs(range.from), dayjs(range.to)]}
          presets={presets}
          disabledDate={(current, info) => {
            if (current.format('YYYY-MM-DD') > todayInShop()) return true;
            return info?.from ? Math.abs(current.diff(info.from, 'day')) >= MAX_RANGE_DAYS : false;
          }}
          onChange={handleRange}
        />
        <Segmented
          value={status}
          options={STATUS_OPTIONS}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
        />
        <Select
          allowClear
          placeholder="Cualquier método"
          value={method ?? undefined}
          options={METHOD_OPTIONS}
          onChange={(value) => {
            setMethod(value ?? null);
            setPage(1);
          }}
          style={{ minWidth: 170 }}
        />
        {barbers.length > 0 && (
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="Cualquier barbero"
            value={barberId ?? undefined}
            options={barbers.map((barber) => ({ value: barber.id, label: barber.name }))}
            onChange={(value) => {
              setBarberId(value ?? null);
              setPage(1);
            }}
            style={{ minWidth: 190 }}
          />
        )}
      </div>

      {state.error && <Alert type="error" showIcon title={state.error} />}

      {state.summary && <SalesSummary summary={state.summary} />}

      <Table
        rowKey="id"
        loading={state.loading}
        dataSource={state.items}
        columns={columns}
        scroll={{ x: 'max-content' }}
        locale={{ emptyText: 'No hay ventas con esos filtros' }}
        onRow={(row) => ({ onClick: () => setDetailId(row.id), style: { cursor: 'pointer' } })}
        pagination={{
          current: page,
          pageSize: PAGE_SIZE,
          total: state.total,
          showSizeChanger: false,
          hideOnSinglePage: true,
          onChange: setPage,
        }}
      />

      <SaleDetailModal
        saleId={detailId}
        refreshKey={version}
        isAdmin={isAdmin}
        onClose={() => setDetailId(null)}
        onVoid={setVoidTarget}
      />

      <VoidSaleModal
        sale={voidTarget}
        onCancel={() => setVoidTarget(null)}
        onDone={() => {
          setVoidTarget(null);
          reload(); // refresca la lista, el resumen y el detalle abierto
        }}
        onSettled={reload}
      />
    </div>
  );
}