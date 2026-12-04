import { useState } from 'react';
import { Alert, Card, Col, Progress, Row, Select, Table, Typography } from 'antd';
import { barbersApi } from '../../api/barbers.api';
import { reportsApi } from '../../api/reports.api';
import ExportCsvButton from '../../components/ExportCsvButton';
import StatCard from '../../components/StatCard';
import { useApiData } from '../../hooks/useApiData';
import { formatMoney } from '../../utils/format';

const { Text } = Typography;

const LIMIT_OPTIONS = [5, 10, 20, 50].map((value) => ({ value, label: `Top ${value}` }));

const CSV_COLUMNS = [
  { title: 'Servicio', value: (row) => row.name },
  { title: 'Categoría', value: (row) => row.categoryName },
  { title: 'Cantidad', value: (row) => row.quantity },
  { title: 'Ventas', value: (row) => row.salesCount },
  { title: 'Ingresos', value: (row) => row.revenue },
  { title: 'Participación %', value: (row) => row.revenueSharePercent },
];

const columns = [
  {
    title: '#',
    width: 50,
    render: (_, __, index) => index + 1,
  },
  {
    title: 'Servicio',
    render: (_, row) => (
      <div>
        <Text strong>{row.name}</Text>
        <br />
        <Text type="secondary" className="text-xs">
          {row.categoryName ?? 'Sin categoría'}
        </Text>
      </div>
    ),
  },
  { title: 'Cantidad', dataIndex: 'quantity', align: 'right' },
  { title: 'Ventas', dataIndex: 'salesCount', align: 'right' },
  { title: 'Ingresos', dataIndex: 'revenue', align: 'right', render: (value) => formatMoney(value) },
  {
    title: 'Participación',
    width: 190,
    render: (_, row) => (
      <Progress
        percent={row.revenueSharePercent}
        size="small"
        format={(percent) => `${(percent ?? 0).toLocaleString('es-CO')} %`}
      />
    ),
  },
];

export default function TopServicesTab({ range }) {
  const [limit, setLimit] = useState(10);
  const [barberId, setBarberId] = useState(null);

  const barbers = useApiData(() => barbersApi.list({ limit: 100 }), []); // incluye inactivos: pudieron vender
  const report = useApiData(
    () => reportsApi.topServices({ from: range.from, to: range.to, limit, barberId: barberId ?? undefined }),
    [range.from, range.to, limit, barberId],
    { errorMessage: 'No se pudo cargar el reporte de servicios' }
  );

  const items = report.data ?? [];
  const summary = report.meta?.summary;
  const loading = report.loading && !summary;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="Todos los barberos"
            value={barberId ?? undefined}
            options={(barbers.data ?? []).map((barber) => ({ value: barber.id, label: barber.name }))}
            onChange={(value) => setBarberId(value ?? null)}
            style={{ minWidth: 200 }}
          />
          <Select value={limit} options={LIMIT_OPTIONS} onChange={setLimit} style={{ width: 110 }} />
        </div>
        <ExportCsvButton
          filename={`servicios-mas-vendidos_${range.from}_${range.to}.csv`}
          columns={CSV_COLUMNS}
          rows={items}
        />
      </div>

      {report.error && <Alert type="error" showIcon title={report.error} />}

      <Row gutter={[16, 16]}>
        <Col xs={12} lg={6}>
          <StatCard
            title="Servicios realizados"
            value={summary?.quantity}
            hint={barberId ? 'Solo los de ese barbero' : 'De todos los barberos'}
            loading={loading}
          />
        </Col>
        <Col xs={12} lg={6}>
          <StatCard
            title="Ingresos por servicios"
            value={summary ? formatMoney(summary.revenue) : undefined}
            hint="Después del descuento"
            loading={loading}
          />
        </Col>
      </Row>

      <Card size="small">
        <Table
          rowKey="serviceId"
          size="small"
          loading={report.loading}
          dataSource={items}
          columns={columns}
          pagination={false}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: 'No hay servicios vendidos en este periodo' }}
        />
        <Text type="secondary" className="mt-2 block text-xs">
          La participación se calcula sobre el total de servicios del filtro, no solo sobre los de esta lista.
        </Text>
      </Card>
    </div>
  );
}