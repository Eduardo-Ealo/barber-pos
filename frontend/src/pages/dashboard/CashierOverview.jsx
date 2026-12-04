import { Link } from 'react-router-dom';
import { Alert, Button, Col, Row } from 'antd';
import { appointmentsApi } from '../../api/appointments.api';
import { walkinsApi } from '../../api/walkins.api';
import StatCard from '../../components/StatCard';
import { useApiData } from '../../hooks/useApiData';
import { useCash } from '../../hooks/useCash';
import { nowInShop, todayInShop } from '../../utils/dates';

/** Sin totales de dinero: respeta el cierre ciego (el cajero no debe ver cuánto debería haber en caja). */
export default function CashierOverview() {
  const cash = useCash();
  const today = todayInShop();

  const agenda = useApiData(() => appointmentsApi.list({ date: today, limit: 100 }), [today]);
  const queue = useApiData(() => walkinsApi.list({ limit: 100 }), []);

  const now = nowInShop();
  const open = (agenda.data ?? []).filter((item) => item.status === 'pending' || item.status === 'confirmed');
  const next = open.find((item) => item.startAt >= now);
  const waiting = (queue.data ?? []).filter((item) => item.status === 'waiting').length;
  const serving = (queue.data ?? []).filter((item) => item.status === 'in_service').length;

  const firstError = [agenda, queue].map((request) => request.error).find(Boolean);

  return (
    <div className="flex flex-col gap-4">
      {!cash.loading && !cash.isOpen && !cash.error && (
        <Alert
          type="warning"
          showIcon
          title="La caja está cerrada"
          description="Ábrela para poder cobrar y registrar movimientos."
          action={
            <Link to="/cash">
              <Button size="small" type="primary">
                Abrir caja
              </Button>
            </Link>
          }
        />
      )}

      {firstError && (
        <Alert
          type="error"
          showIcon
          title={firstError}
          action={
            <Button
              size="small"
              onClick={() => {
                agenda.reload();
                queue.reload();
              }}
            >
              Reintentar
            </Button>
          }
        />
      )}

      <Row gutter={[16, 16]}>
        <Col xs={12} md={6}>
          <StatCard
            title="Caja"
            value={cash.loading ? undefined : cash.isOpen ? 'Abierta' : 'Cerrada'}
            hint={cash.isOpen ? `${cash.register.salesCount} venta(s) en esta caja` : undefined}
            loading={cash.loading}
          />
        </Col>
        <Col xs={12} md={6}>
          <StatCard
            title="Citas por atender hoy"
            value={agenda.data ? open.length : undefined}
            hint={next ? `Próxima: ${next.startAt.slice(11, 16)} · ${next.client.name}` : 'Sin más citas hoy'}
            loading={agenda.loading && !agenda.data}
          />
        </Col>
        <Col xs={12} md={6}>
          <StatCard
            title="En espera"
            value={queue.data ? waiting : undefined}
            hint="Clientes sin cita"
            loading={queue.loading && !queue.data}
          />
        </Col>
        <Col xs={12} md={6}>
          <StatCard
            title="En atención"
            value={queue.data ? serving : undefined}
            hint="Clientes sin cita"
            loading={queue.loading && !queue.data}
          />
        </Col>
      </Row>
    </div>
  );
}