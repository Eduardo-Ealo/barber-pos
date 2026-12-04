import { Alert, Card, Col, Row, Table, Tag, Typography } from 'antd';
import { reportsApi } from '../../api/reports.api';
import ExportCsvButton from '../../components/ExportCsvButton';
import StatCard from '../../components/StatCard';
import { useApiData } from '../../hooks/useApiData';
import { formatMoney } from '../../utils/format';

const { Text } = Typography;

const CSV_COLUMNS = [
  { title: 'Barbero', value: (row) => row.name },
  { title: 'Comisión actual %', value: (row) => row.commissionPercent },
  { title: 'Servicios', value: (row) => row.servicesCount },
  { title: 'Ventas', value: (row) => row.salesCount },
  { title: 'Ingresos por servicios', value: (row) => row.servicesRevenue },
  { title: 'Comisión', value: (row) => row.commissionTotal },
  { title: 'Propinas', value: (row) => row.tipsTotal },
  { title: 'Comisión + propinas', value: (row) => row.commissionAndTips },
];

const money = (value) => formatMoney(value);

const columns = [
  {
    title: 'Barbero',
    render: (_, row) => (
      <div className="flex flex-wrap items-center gap-1">
        <Text strong>{row.name}</Text>
        {!row.isActive && <Tag>Inactivo</Tag>}
      </div>
    ),
  },
  { title: '% actual', dataIndex: 'commissionPercent', align: 'right', render: (value) => `${value} %` },
  { title: 'Servicios', dataIndex: 'servicesCount', align: 'right' },
  { title: 'Ventas', dataIndex: 'salesCount', align: 'right' },
  { title: 'Ingresos por servicios', dataIndex: 'servicesRevenue', align: 'right', render: money },
  { title: 'Comisión', dataIndex: 'commissionTotal', align: 'right', render: money },
  {
    title: 'Propinas',
    align: 'right',
    render: (_, row) => (row.tipsCount > 0 ? `${formatMoney(row.tipsTotal)} (${row.tipsCount})` : '—'),
  },
  {
    title: 'Comisión + propinas',
    dataIndex: 'commissionAndTips',
    align: 'right',
    render: (value) => <Text strong>{formatMoney(value)}</Text>,
  },
];

export default function BarbersTab({ range }) {
  const report = useApiData(
    () => reportsApi.barbers({ from: range.from, to: range.to }),
    [range.from, range.to],
    { errorMessage: 'No se pudo cargar el reporte de barberos' }
  );

  const items = report.data ?? [];
  const summary = report.meta?.summary;
  const loading = report.loading && !summary;
  const unassigned = summary?.unassignedTips;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <ExportCsvButton
          filename={`barberos_${range.from}_${range.to}.csv`}
          columns={CSV_COLUMNS}
          rows={items}
        />
      </div>

      {report.error && <Alert type="error" showIcon title={report.error} />}

      <Row gutter={[16, 16]}>
        <Col xs={12} lg={6}>
          <StatCard title="Servicios realizados" value={summary?.servicesCount} loading={loading} />
        </Col>
        <Col xs={12} lg={6}>
          <StatCard
            title="Ingresos por servicios"
            value={summary ? formatMoney(summary.servicesRevenue) : undefined}
            hint="Después del descuento"
            loading={loading}
          />
        </Col>
        <Col xs={12} lg={6}>
          <StatCard
            title="Comisiones"
            value={summary ? formatMoney(summary.commissionTotal) : undefined}
            hint="Con el porcentaje de cada venta"
            loading={loading}
          />
        </Col>
        <Col xs={12} lg={6}>
          <StatCard
            title="Propinas asignadas"
            value={summary ? formatMoney(summary.tipsAssignedTotal) : undefined}
            loading={loading}
          />
        </Col>
      </Row>

      {unassigned && unassigned.total > 0 && (
        <Alert
          type="warning"
          showIcon
          title={`Hay ${formatMoney(unassigned.total)} en propinas sin asignar (${unassigned.count} venta(s))`}
          description="Son ventas con varios barberos donde no se eligió a quién va la propina: se reparten fuera del sistema."
        />
      )}

      <Card size="small">
        <Table
          rowKey="barberId"
          size="small"
          loading={report.loading}
          dataSource={items}
          columns={columns}
          pagination={false}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: 'No hay barberos' }}
        />
        <Text type="secondary" className="mt-2 block text-xs">
          Las comisiones se calculan con el porcentaje que tenía cada barbero al momento de la venta; el "% actual"
          es solo de referencia. El sistema no registra pagos de comisiones: cuando las pagues, anótalo como egreso en
          Caja.
        </Text>
      </Card>
    </div>
  );
}