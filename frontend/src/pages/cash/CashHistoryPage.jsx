import { useState } from 'react';
import { Alert, Segmented, Select, Table, Tag, Typography } from 'antd';
import { cashApi } from '../../api/cash.api';
import { usersApi } from '../../api/users.api';
import DifferenceTag from '../../components/DifferenceTag';
import { useApiData } from '../../hooks/useApiData';
import { formatDate, formatDateTime, formatMoney } from '../../utils/format';
import { lastDaysRange } from '../../utils/ranges';
import RangeFilter from '../reports/RangeFilter';
import CashRegisterDetailModal from './CashRegisterDetailModal';

const { Title, Text } = Typography;
const PAGE_SIZE = 20;

const STATUS_OPTIONS = [
  { value: 'all', label: 'Todas' },
  { value: 'closed', label: 'Cerradas' },
  { value: 'open', label: 'Abiertas' },
];

export default function CashHistoryPage() {
  const [range, setRange] = useState(() => lastDaysRange(30));
  const [status, setStatus] = useState('all');
  const [openedBy, setOpenedBy] = useState(null);
  const [page, setPage] = useState(1);
  const [detailId, setDetailId] = useState(null);

  const registers = useApiData(
    () =>
      cashApi.list({
        from: range.from,
        to: range.to,
        page,
        limit: PAGE_SIZE,
        status: status === 'all' ? undefined : status,
        openedBy: openedBy ?? undefined,
      }),
    [range.from, range.to, page, status, openedBy],
    { errorMessage: 'No se pudo cargar el historial de cajas' }
  );
  const users = useApiData(() => usersApi.list({ limit: 100 }), []);

  const columns = [
    { title: 'Caja', dataIndex: 'id', render: (value) => <Text strong>#{value}</Text> },
    {
      title: 'Apertura',
      render: (_, row) => (
        <div>
          <Text>{formatDateTime(row.openedAt)}</Text>
          <br />
          <Text type="secondary" className="text-xs">
            {row.openedBy.name}
          </Text>
        </div>
      ),
    },
    {
      title: 'Cierre',
      render: (_, row) =>
        row.status === 'open' ? (
          <Tag color="success">Abierta</Tag>
        ) : (
          <div>
            <Text>{formatDateTime(row.closedAt)}</Text>
            <br />
            <Text type="secondary" className="text-xs">
              {row.closedBy?.name ?? '—'}
            </Text>
          </div>
        ),
    },
    { title: 'Base', dataIndex: 'openingAmount', align: 'right', render: (value) => formatMoney(value) },
    {
      title: 'Esperado',
      align: 'right',
      render: (_, row) => (row.status === 'closed' ? formatMoney(row.expectedAmount) : '—'),
    },
    {
      title: 'Contado',
      align: 'right',
      render: (_, row) => (row.status === 'closed' ? formatMoney(row.countedAmount) : '—'),
    },
    {
      title: 'Diferencia',
      render: (_, row) => (row.status === 'closed' ? <DifferenceTag value={row.difference} /> : '—'),
    },
  ];

  const handleFilter = (setter) => (value) => {
    setter(value);
    setPage(1);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Title level={3} className="mb-0">
            Historial de cajas
          </Title>
          <Text type="secondary">
            {formatDate(range.from)} – {formatDate(range.to)} · {registers.meta?.total ?? 0} caja(s)
          </Text>
        </div>
        <RangeFilter
          value={range}
          onChange={(value) => {
            setRange(value);
            setPage(1);
          }}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Segmented value={status} options={STATUS_OPTIONS} onChange={handleFilter(setStatus)} />
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder="Cualquier usuario"
          value={openedBy ?? undefined}
          options={(users.data ?? []).map((user) => ({ value: user.id, label: user.name }))}
          onChange={(value) => handleFilter(setOpenedBy)(value ?? null)}
          style={{ minWidth: 200 }}
        />
      </div>

      {registers.error && <Alert type="error" showIcon title={registers.error} />}

      <Table
        rowKey="id"
        loading={registers.loading}
        dataSource={registers.data ?? []}
        columns={columns}
        scroll={{ x: 'max-content' }}
        locale={{ emptyText: 'No hay cajas con esos filtros' }}
        onRow={(row) => ({ onClick: () => setDetailId(row.id), style: { cursor: 'pointer' } })}
        pagination={{
          current: page,
          pageSize: PAGE_SIZE,
          total: registers.meta?.total ?? 0,
          showSizeChanger: false,
          hideOnSinglePage: true,
          onChange: setPage,
        }}
      />

      <CashRegisterDetailModal registerId={detailId} onClose={() => setDetailId(null)} />
    </div>
  );
}