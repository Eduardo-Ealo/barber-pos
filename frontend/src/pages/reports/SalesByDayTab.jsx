import { Alert, Card, Col, Row, Table, Typography } from 'antd';
import dayjs from 'dayjs';
import { reportsApi } from '../../api/reports.api';
import ExportCsvButton from '../../components/ExportCsvButton';
import StatCard from '../../components/StatCard';
import { useApiData } from '../../hooks/useApiData';
import { formatMoney } from '../../utils/format';
import DailyBars from './DailyBars';

const { Text } = Typography;

const CSV_COLUMNS = [
  { title: 'Fecha', value: (row) => row.date },
  { title: 'Ventas', value: (row) => row.salesCount },
  { title: 'Servicios', value: (row) => row.servicesRevenue },
  { title: 'Productos', value: (row) => row.productsRevenue },
  { title: 'Descuentos', value: (row) => row.discountTotal },
  { title: 'Propinas', value: (row) => row.tipsTotal },
  { title: 'Total', value: (row) => row.total },
];

const money = (value) => formatMoney(value);

const columns = [
  { title: 'Día', dataIndex: 'date', render: (value) => dayjs(value).format('ddd D MMM YYYY') },
  { title: 'Ventas', dataIndex: 'salesCount', align: 'right' },
  { title: 'Servicios', dataIndex: 'servicesRevenue', align: 'right', render: money },
  { title: 'Productos', dataIndex: 'productsRevenue', align: 'right', render: money },
  { title: 'Descuentos', dataIndex: 'discountTotal', align: 'right', render: money },
  { title: 'Propinas', dataIndex: 'tipsTotal', align: 'right', render: money },
  {
    title: 'Total',
    dataIndex: 'total',
    align: 'right',
    render: (value) => <Text strong>{formatMoney(value)}</Text>,
  },
];

export default function SalesByDayTab({ range }) {
  const report = useApiData(
    () => reportsApi.salesByDay({ from: range.from, to: range.to }),
    [range.from, range.to],
    { errorMessage: 'No se pudo cargar el reporte de ventas' }
  );

  const items = report.data ?? [];
  const summary = report.meta?.summary;
  const loading = report.loading && !summary; // esqueleto solo la primera vez

  return (
    <div className="flex flex-col gap-4">
      {report.error && <Alert type="error" showIcon title={report.error} />}

      <Row gutter={[16, 16]}>
        <Col xs={12} lg={6}>
          <StatCard title="Ventas" value={summary?.salesCount} hint="Completadas" loading={loading} />
        </Col>
        <Col xs={12} lg={6}>
          <StatCard
            title="Total vendido"
            value={summary ? formatMoney(summary.total) : undefined}
            hint="Servicios + productos + propinas"
            loading={loading}
          />
        </Col>
        <Col xs={12} lg={6}>
          <StatCard
            title="Servicios"
            value={summary ? formatMoney(summary.servicesRevenue) : undefined}
            hint="Después del descuento"
            loading={loading}
          />
        </Col>
        <Col xs={12} lg={6}>
          <StatCard
            title="Productos"
            value={summary ? formatMoney(summary.productsRevenue) : undefined}
            hint="Después del descuento"
            loading={loading}
          />
        </Col>
        <Col xs={12} lg={6}>
          <StatCard
            title="Propinas"
            value={summary ? formatMoney(summary.tipsTotal) : undefined}
            hint="No son ingreso del negocio ni base de comisión"
            loading={loading}
          />
        </Col>
        <Col xs={12} lg={6}>
          <StatCard
            title="Descuentos dados"
            value={summary ? formatMoney(summary.discountTotal) : undefined}
            loading={loading}
          />
        </Col>
        <Col xs={12} lg={6}>
          <StatCard
            title="Ticket promedio"
            value={summary ? formatMoney(summary.averageTicket) : undefined}
            hint="Sin propinas"
            loading={loading}
          />
        </Col>
        <Col xs={12} lg={6}>
          <StatCard
            title="Anuladas"
            value={summary?.voided.count}
            hint={summary ? `${formatMoney(summary.voided.total)} (no cuentan en los totales)` : undefined}
            loading={loading}
          />
        </Col>
      </Row>

      <Card size="small" title="Ventas por día">
        <DailyBars items={items} />
      </Card>

      <Card
        size="small"
        title="Detalle por día"
        extra={
          <ExportCsvButton
            filename={`ventas-por-dia_${range.from}_${range.to}.csv`}
            columns={CSV_COLUMNS}
            rows={items}
          />
        }
      >
        <Table
          rowKey="date"
          size="small"
          loading={report.loading}
          dataSource={[...items].reverse()} // el día más reciente primero
          columns={columns}
          pagination={false}
          scroll={{ x: 'max-content' }}
          rowClassName={(row) => (row.salesCount === 0 ? 'text-gray-400' : '')}
        />
      </Card>
    </div>
  );
}