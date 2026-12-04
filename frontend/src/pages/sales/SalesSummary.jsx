import { Card, Col, Row, Statistic, Typography } from 'antd';
import { formatMoney } from '../../utils/format';
import { PAYMENT_METHOD_LABELS } from '../../utils/payments';

const { Text } = Typography;

function StatCard({ title, value, hint }) {
  return (
    <Card size="small">
      <Statistic title={title} value={value} />
      {hint && (
        <Text type="secondary" className="text-xs">
          {hint}
        </Text>
      )}
    </Card>
  );
}

/** Totales de TODO el filtro (no solo de la página). Solo llega al administrador: lo decide el servidor. */
export default function SalesSummary({ summary }) {
  const { completed, voided, paymentsByMethod, commissionTotal } = summary;

  return (
    <div className="flex flex-col gap-4">
      <Row gutter={[16, 16]}>
        <Col xs={12} lg={6}>
          <StatCard
            title={`Ventas (${completed.count})`}
            value={formatMoney(completed.total)}
            hint="Servicios + productos + propinas"
          />
        </Col>
        <Col xs={12} lg={6}>
          <StatCard title="Propinas" value={formatMoney(completed.tips)} />
        </Col>
        <Col xs={12} lg={6}>
          <StatCard title="Descuentos dados" value={formatMoney(completed.discount)} />
        </Col>
        <Col xs={12} lg={6}>
          <StatCard title="Comisiones" value={formatMoney(commissionTotal)} hint="Solo ventas completadas" />
        </Col>
      </Row>

      <Card size="small" title="Cobrado por método de pago">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {Object.entries(paymentsByMethod).map(([method, amount]) => (
            <div key={method} className="flex flex-col">
              <Text type="secondary">{PAYMENT_METHOD_LABELS[method] ?? method}</Text>
              <Text strong>{formatMoney(amount)}</Text>
            </div>
          ))}
        </div>
        {voided.count > 0 && (
          <Text type="secondary" className="mt-3 block text-xs">
            Anuladas en el periodo: {voided.count} por {formatMoney(voided.total)} (no cuentan en los totales).
          </Text>
        )}
      </Card>
    </div>
  );
}