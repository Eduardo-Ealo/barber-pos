import { Col, Row } from 'antd';
import StatCard from '../../components/StatCard';
import { formatMoney } from '../../utils/format';

/** Rendimiento de UN barbero. `row` = una fila de /reports/barbers (puede ser undefined si no hay datos). */
export default function PerformanceCards({ row, loading }) {
  return (
    <Row gutter={[16, 16]}>
      <Col xs={12} lg={6}>
        <StatCard
          title="Servicios realizados"
          value={row?.servicesCount ?? 0}
          hint={`${row?.salesCount ?? 0} venta(s)`}
          loading={loading}
        />
      </Col>
      <Col xs={12} lg={6}>
        <StatCard
          title="Comisión"
          value={formatMoney(row?.commissionTotal ?? 0)}
          hint={row ? `${row.commissionPercent} % de sus servicios` : undefined}
          loading={loading}
        />
      </Col>
      <Col xs={12} lg={6}>
        <StatCard
          title="Propinas"
          value={formatMoney(row?.tipsTotal ?? 0)}
          hint={`${row?.tipsCount ?? 0} propina(s)`}
          loading={loading}
        />
      </Col>
      <Col xs={12} lg={6}>
        <StatCard
          title="Comisión + propinas"
          value={formatMoney(row?.commissionAndTips ?? 0)}
          hint="Lo que le corresponde"
          loading={loading}
        />
      </Col>
    </Row>
  );
}