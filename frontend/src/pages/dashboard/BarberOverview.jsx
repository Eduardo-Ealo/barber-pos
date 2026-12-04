import { Alert, Button, Col, Row, Typography } from 'antd';
import { appointmentsApi } from '../../api/appointments.api';
import { reportsApi } from '../../api/reports.api';
import { walkinsApi } from '../../api/walkins.api';
import StatCard from '../../components/StatCard';
import { useApiData } from '../../hooks/useApiData';
import { useAuth } from '../../hooks/useAuth';
import { nowInShop, todayInShop } from '../../utils/dates';
import PerformanceCards from '../reports/PerformanceCards';

const { Title } = Typography;

export default function BarberOverview() {
  const { user } = useAuth();
  const today = todayInShop();
  const monthStart = `${today.slice(0, 8)}01`;

  // El servidor ya filtra: el barbero recibe solo SU agenda y SU fila de rendimiento.
  const agenda = useApiData(() => appointmentsApi.list({ date: today, limit: 100 }), [today]);
  const queue = useApiData(() => walkinsApi.list({ limit: 100 }), []);
  const dayPerformance = useApiData(() => reportsApi.barbers({ from: today, to: today }), [today]);
  const monthPerformance = useApiData(() => reportsApi.barbers({ from: monthStart, to: today }), [monthStart, today]);

  const now = nowInShop();
  const open = (agenda.data ?? []).filter((item) => item.status === 'pending' || item.status === 'confirmed');
  const next = open.find((item) => item.startAt >= now);
  const waiting = (queue.data ?? []).filter((item) => item.status === 'waiting').length;
  const serving = (queue.data ?? []).find(
    (item) => item.status === 'in_service' && item.barber?.id === user.barberId
  );

  const requests = [agenda, queue, dayPerformance, monthPerformance];
  const firstError = requests.map((request) => request.error).find(Boolean);

  return (
    <div className="flex flex-col gap-4">
      {firstError && (
        <Alert
          type="error"
          showIcon
          title={firstError}
          action={
            <Button size="small" onClick={() => requests.forEach((request) => request.reload())}>
              Reintentar
            </Button>
          }
        />
      )}

      <Title level={5} className="mb-0">
        Mi día
      </Title>
      <Row gutter={[16, 16]}>
        <Col xs={12} md={6}>
          <StatCard
            title="Mis citas por atender"
            value={agenda.data ? open.length : undefined}
            hint={next ? `Próxima: ${next.startAt.slice(11, 16)} · ${next.client.name}` : 'Sin más citas hoy'}
            loading={agenda.loading && !agenda.data}
          />
        </Col>
        <Col xs={12} md={6}>
          <StatCard
            title="Atendiendo ahora"
            value={queue.data ? (serving ? serving.customerName : 'Nadie') : undefined}
            hint="Cliente sin cita"
            loading={queue.loading && !queue.data}
          />
        </Col>
        <Col xs={12} md={6}>
          <StatCard
            title="En la cola"
            value={queue.data ? waiting : undefined}
            hint="Clientes sin cita esperando"
            loading={queue.loading && !queue.data}
          />
        </Col>
      </Row>

      <Title level={5} className="mb-0">
        Mi rendimiento de hoy
      </Title>
      <PerformanceCards row={dayPerformance.data?.[0]} loading={dayPerformance.loading && !dayPerformance.data} />

      <Title level={5} className="mb-0">
        Mi rendimiento del mes
      </Title>
      <PerformanceCards row={monthPerformance.data?.[0]} loading={monthPerformance.loading && !monthPerformance.data} />
    </div>
  );
}