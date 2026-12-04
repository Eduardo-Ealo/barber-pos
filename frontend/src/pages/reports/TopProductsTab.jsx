import { useState } from 'react';
import { Alert, Card, Col, Row, Select, Table, Tag, Typography } from 'antd';
import { reportsApi } from '../../api/reports.api';
import ExportCsvButton from '../../components/ExportCsvButton';
import StatCard from '../../components/StatCard';
import { useApiData } from '../../hooks/useApiData';
import { formatMoney } from '../../utils/format';

const { Text } = Typography;

const LIMIT_OPTIONS = [5, 10, 20, 50].map((value) => ({ value, label: `Top ${value}` }));

const CSV_COLUMNS = [
  { title: 'Producto', value: (row) => row.name },
  { title: 'Cantidad', value: (row) => row.quantity },
  { title: 'Ingresos', value: (row) => row.revenue },
  { title: 'Costo', value: (row) => row.cost },
  { title: 'Ganancia', value: (row) => row.profit },
  { title: 'Margen %', value: (row) => row.marginPercent },
  { title: 'Stock actual', value: (row) => row.currentStock },
];

const profitText = (value) => (
  <Text type={value < 0 ? 'danger' : undefined} strong>
    {formatMoney(value)}
  </Text>
);

const columns = [
  { title: '#', width: 50, render: (_, __, index) => index + 1 },
  { title: 'Producto', dataIndex: 'name', render: (value) => <Text strong>{value}</Text> },
  { title: 'Cantidad', dataIndex: 'quantity', align: 'right' },
  { title: 'Ingresos', dataIndex: 'revenue', align: 'right', render: (value) => formatMoney(value) },
  { title: 'Costo', dataIndex: 'cost', align: 'right', render: (value) => formatMoney(value) },
  { title: 'Ganancia', dataIndex: 'profit', align: 'right', render: profitText },
  {
    title: 'Margen',
    dataIndex: 'marginPercent',
    align: 'right',
    render: (value) => (value === null ? '—' : `${value.toLocaleString('es-CO')} %`),
  },
  {
    title: 'Stock actual',
    dataIndex: 'currentStock',
    align: 'right',
    render: (value) => (value === 0 ? <Tag color="red">Agotado</Tag> : value),
  },
];

export default function TopProductsTab({ range }) {
  const [limit, setLimit] = useState(10);

  const report = useApiData(
    () => reportsApi.topProducts({ from: range.from, to: range.to, limit }),
    [range.from, range.to, limit],
    { errorMessage: 'No se pudo cargar el reporte de productos' }
  );

  const items = report.data ?? [];
  const summary = report.meta?.summary;
  const loading = report.loading && !summary;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Select value={limit} options={LIMIT_OPTIONS} onChange={setLimit} style={{ width: 110 }} />
        <ExportCsvButton
          filename={`productos-mas-vendidos_${range.from}_${range.to}.csv`}
          columns={CSV_COLUMNS}
          rows={items}
        />
      </div>

      {report.error && <Alert type="error" showIcon title={report.error} />}

      <Row gutter={[16, 16]}>
        <Col xs={12} lg={6}>
          <StatCard title="Unidades vendidas" value={summary?.quantity} loading={loading} />
        </Col>
        <Col xs={12} lg={6}>
          <StatCard
            title="Ingresos"
            value={summary ? formatMoney(summary.revenue) : undefined}
            hint="Después del descuento"
            loading={loading}
          />
        </Col>
        <Col xs={12} lg={6}>
          <StatCard
            title="Costo"
            value={summary ? formatMoney(summary.cost) : undefined}
            hint="El costo que tenía cada producto al venderse"
            loading={loading}
          />
        </Col>
        <Col xs={12} lg={6}>
          <StatCard
            title="Ganancia"
            value={summary ? formatMoney(summary.profit) : undefined}
            hint={
              summary && summary.marginPercent !== null
                ? `Margen ${summary.marginPercent.toLocaleString('es-CO')} %`
                : undefined
            }
            loading={loading}
          />
        </Col>
      </Row>

      <Card size="small">
        <Table
          rowKey="productId"
          size="small"
          loading={report.loading}
          dataSource={items}
          columns={columns}
          pagination={false}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: 'No hay productos vendidos en este periodo' }}
        />
        <Text type="secondary" className="mt-2 block text-xs">
          La ganancia puede salir negativa si se vendió con descuento por debajo del costo.
        </Text>
      </Card>
    </div>
  );
}