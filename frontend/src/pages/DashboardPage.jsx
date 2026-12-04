import { Link, Navigate } from 'react-router-dom';
import { Card, Col, Row, Typography } from 'antd';
import { NAV_ITEMS } from '../config/navigation';
import { useAuth } from '../hooks/useAuth';
import { ROLES, ROLE_LABELS } from '../utils/roles';
import AdminOverview from './dashboard/AdminOverview';
import BarberOverview from './dashboard/BarberOverview';
import CashierOverview from './dashboard/CashierOverview';

const { Title, Text } = Typography;

const OVERVIEWS = {
  [ROLES.ADMIN]: AdminOverview,
  [ROLES.CASHIER]: CashierOverview,
  [ROLES.BARBER]: BarberOverview,
};

export default function DashboardPage() {
  const { user } = useAuth();
  if (user.role === ROLES.SUPERADMIN) return <Navigate to="/superadmin" replace />;
  const Overview = OVERVIEWS[user.role];

  // Accesos rápidos: los mismos módulos que el menú, ya filtrados por rol.
  const shortcuts = NAV_ITEMS.filter((item) => item.path !== '/' && item.roles.includes(user.role));

  return (
    <div className="flex flex-col gap-6">
      <section className="dashboard-hero">
        <div className="dashboard-hero__eyebrow">PANEL DE TRABAJO · {ROLE_LABELS[user.role]}</div>
        <Title level={1}>Hola, {user.name}</Title>
        <Text className="dashboard-hero__summary">
          {user.barbershopName} · Todo lo que necesitas para gestionar tu jornada, en un solo lugar.
        </Text>
      </section>

      <div className="dashboard-overview">
        {Overview && <Overview />}
      </div>

      <div>
        <div className="mb-4">
          <Title level={4} className="mb-1">Tu espacio de trabajo</Title>
          <Text type="secondary">Accede rápido a las herramientas de tu rol.</Text>
        </div>
        <Row gutter={[16, 16]}>
          {shortcuts.map((item) => (
            <Col key={item.key} xs={12} md={8} lg={6}>
              <Link to={item.path}>
                <Card hoverable className="dashboard-shortcut">
                  <span className="dashboard-shortcut__icon">{item.icon}</span>
                  <div>
                    <Text strong className="block">{item.label}</Text>
                    <Text type="secondary" className="text-xs">Abrir módulo <span aria-hidden="true">→</span></Text>
                  </div>
                </Card>
              </Link>
            </Col>
          ))}
        </Row>
      </div>
    </div>
  );
}