import { Link } from 'react-router-dom';
import { Alert, Button, Card, Col, Row, Typography } from 'antd';
import { appointmentsApi } from '../../api/appointments.api';
import { reportsApi } from '../../api/reports.api';
import { walkinsApi } from '../../api/walkins.api';
import StatCard from '../../components/StatCard';
import { useApiData } from '../../hooks/useApiData';
import { useCash } from '../../hooks/useCash';
import { nowInShop, shiftDay, todayInShop } from '../../utils/dates';
import { formatMoney } from '../../utils/format';
import { fromCents, toCents } from '../../utils/money';
import DailyBars from '../reports/DailyBars';

const { Text } = Typography;

export default function AdminOverview() {
  const cash = useCash();
  const today = todayInShop();

  const sales = useApiData(() => reportsApi.salesByDay({ from: shiftDay(today, -6), to: today }), [today]);
  const agenda = useApiData(() => appointmentsApi.list({ date: today, limit: 100 }), [today]);
  const queue = useApiData(() => walkinsApi.list({ limit: 100 }), []);
  const lowStock = useApiData(() => reportsApi.lowStock({ limit: 5 }), []);

  // --- Vendido hoy (el último día del rango de 7 días) ---
  const days = sales.data ?? [];
  const todayRow = days.length > 0 ? days[days.length - 1] : null;
  const netToday = todayRow ? toCents(todayRow.servicesRevenue) + toCents(todayRow.productsRevenue) : 0;
  const averageTicket = todayRow && todayRow.salesCount > 0 ? Math.round(netToday / todayRow.salesCount) : 0;

  // --- Agenda ---
  const now = nowInShop();
  const open = (agenda.data ?? []).filter((item) => item.status === 'pending' || item.status === 'confirmed');
  const next = open.find((item) => item.startAt >= now);

  // --- Cola ---
  const waiting = (queue.data ?? []).filter((item) => item.status === 'waiting').length;
  const serving = (queue.data ?? []).filter((item) => item.status === 'in_service').length;

  const firstError = [sales, agenda, queue, lowStock].map((request) => request.error).find(Boolean);
  const retryAll = () => [sales, agenda, queue, lowStock].forEach((request) => request.reload());

  return (
    <div className="flex flex-col gap-4">
      {firstError && (
        <Alert
          type="error"
          showIcon
          title={firstError}
          action={
            <Button size="small" onClick={retryAll}>
              Reintentar
            </Button>
          }
        />
      )}

      <Row gutter={[16, 16]}>
        <Col xs={12} md={8}>
          <StatCard
            title="Vendido hoy"
            value={todayRow ? formatMoney(todayRow.total) : undefined}
            hint={
              todayRow
                ? `${todayRow.salesCount} venta(s) · ticket promedio ${formatMoney(fromCents(averageTicket))}`
                : undefined
            }
            loading={sales.loading && !todayRow}
          />
        </Col>
        <Col xs={12} md={8}>
          <StatCard
            title="Caja"
            value={cash.loading ? undefined : cash.isOpen ? 'Abierta' : 'Cerrada'}
            hint={
              cash.isOpen
                ? cash.register.expectedCash !== undefined
                  ? `Efectivo esperado ${formatMoney(cash.register.expectedCash)}`
                  : undefined
                : 'Ábrela para poder cobrar'
            }
            loading={cash.loading}
          />
        </Col>
        <Col xs={12} md={8}>
          <StatCard
            title="Citas por atender hoy"
            value={agenda.data ? open.length : undefined}
            hint={next ? `Próxima: ${next.startAt.slice(11, 16)} · ${next.client.name}` : 'Sin más citas hoy'}
            loading={agenda.loading && !agenda.data}
          />
        </Col>
        <Col xs={12} md={8}>
          <StatCard
            title="En la cola"
            value={queue.data ? waiting : undefined}
            hint={`${serving} en atención`}
            loading={queue.loading && !queue.data}
          />
        </Col>
        <Col xs={12} md={8}>
          <StatCard
            title="Productos con poco stock"
            value={lowStock.meta ? lowStock.meta.total : undefined}
            hint="Activos en o bajo su mínimo"
            loading={lowStock.loading && !lowStock.meta}
          />
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={14}>
          <Card size="small" title="Últimos 7 días" extra={<Link to="/reports">Ver reportes</Link>}>
            <DailyBars items={days} height={140} />
          </Card>
        </Col>
        <Col xs={24} lg={10}>
          <Card size="small" title="Por reponer" extra={<Link to="/products">Ir a Productos</Link>}>
            {(lowStock.data ?? []).length === 0 ? (
              <Text type="secondary">Todo el inventario está por encima de su mínimo.</Text>
            ) : (
              <div className="flex flex-col gap-2">
                {lowStock.data.map((product) => (
                  <div key={product.id} className="flex items-center justify-between gap-2">
                    <Text>{product.name}</Text>
                    <Text type={product.stock === 0 ? 'danger' : 'warning'}>
                      {product.stock} / {product.minStock}
                    </Text>
                  </div>
                ))}
                {lowStock.meta.total > lowStock.data.length && (
                  <Text type="secondary" className="text-xs">
                    y {lowStock.meta.total - lowStock.data.length} más
                  </Text>
                )}
              </div>
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
}