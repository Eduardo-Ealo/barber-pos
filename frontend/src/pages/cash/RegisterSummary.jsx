import { Alert, Card, Col, Row, Statistic, Typography } from 'antd';
import { formatMoney } from '../../utils/format';
import { PAYMENT_METHOD_LABELS } from '../../utils/payments';
import BarberWorkSummary from './BarberWorkSummary';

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

export default function RegisterSummary({ register }) {
  // El SERVIDOR decide qué enviar. Si no manda el efectivo esperado, es el cierre "ciego":
  // la pantalla simplemente muestra lo que llegó.
  const showTotals = register.expectedCash !== undefined;

  if (!showTotals) {
    return (
      <div className="flex flex-col gap-4">
        <Alert
          type="info"
          showIcon
          title="Cierre ciego"
          description="Por seguridad no se muestra cuánto efectivo debería haber. Al cerrar la caja, cuenta el dinero físico y el sistema calculará la diferencia."
        />
        <Row gutter={[16, 16]}>
          <Col xs={24} sm={8}>
            <StatCard title="Monto inicial" value={formatMoney(register.openingAmount)} />
          </Col>
          <Col xs={12} sm={8}>
            <StatCard title="Ventas realizadas" value={register.salesCount} />
          </Col>
          <Col xs={12} sm={8}>
            <StatCard title="Ingresos y egresos registrados" value={register.movementsCount} />
          </Col>
        </Row>
        <BarberWorkSummary barberWork={register.barberWork} />
      </div>
    );
  }

  const methods = Object.entries(register.paymentsByMethod ?? {});

  return (
    <div className="flex flex-col gap-4">
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={8}>
          <StatCard
            title="Efectivo esperado en caja"
            value={formatMoney(register.expectedCash)}
            hint="Base + efectivo cobrado + ingresos − egresos"
          />
        </Col>
        <Col xs={24} sm={12} lg={8}>
          <StatCard title="Monto inicial" value={formatMoney(register.openingAmount)} />
        </Col>
        <Col xs={24} sm={12} lg={8}>
          <StatCard
            title={`Ventas (${register.salesCount})`}
            value={formatMoney(register.salesTotal)}
            hint="Las ventas anuladas no cuentan"
          />
        </Col>
        <Col xs={24} sm={12} lg={8}>
          <StatCard title="Ingresos manuales" value={formatMoney(register.incomeTotal)} />
        </Col>
        <Col xs={24} sm={12} lg={8}>
          <StatCard title="Egresos manuales" value={formatMoney(register.expenseTotal)} />
        </Col>
        <Col xs={24} sm={12} lg={8}>
          <StatCard
            title="Propinas cobradas"
            value={formatMoney(register.tipsTotal)}
            hint="Ya están dentro de los cobros por método"
          />
        </Col>
      </Row>

      <Card size="small" title="Cobros por método de pago">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {methods.map(([method, amount]) => (
            <div key={method} className="flex flex-col">
              <Text type="secondary">{PAYMENT_METHOD_LABELS[method] ?? method}</Text>
              <Text strong>{formatMoney(amount)}</Text>
            </div>
          ))}
        </div>
      </Card>
      <BarberWorkSummary barberWork={register.barberWork} />
    </div>
  );
}