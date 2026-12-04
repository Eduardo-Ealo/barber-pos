import {
  BarChartOutlined,
  AuditOutlined,
  CreditCardOutlined,
  CalendarOutlined,
  ClockCircleOutlined,
  CloudServerOutlined,
  CloudOutlined,
  DashboardOutlined,
  FileTextOutlined,
  HistoryOutlined,
  IdcardOutlined,
  LinkOutlined,
  NotificationOutlined,
  ScissorOutlined,
  ShoppingCartOutlined,
  ShoppingOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
  UserOutlined,
  WalletOutlined,
} from '@ant-design/icons';
import { ROLES } from '../utils/roles';

const { ADMIN, CASHIER, BARBER, SUPERADMIN } = ROLES;
const EVERYONE = [ADMIN, CASHIER, BARBER];

/**
 * ÚNICA fuente de verdad de pantallas y permisos: el menú y las rutas salen de aquí.
 * Debe reflejar los permisos del backend (que son los que realmente mandan).
 */
export const NAV_ITEMS = [
  { key: 'dashboard', path: '/', label: 'Inicio', icon: <DashboardOutlined />, roles: EVERYONE },
  { key: 'pos', path: '/pos', label: 'Cobrar', icon: <ShoppingCartOutlined />, roles: [ADMIN, CASHIER] },
  { key: 'cash', path: '/cash', label: 'Caja', icon: <WalletOutlined />, roles: [ADMIN, CASHIER] },
  { key: 'cash-history', path: '/cash-history', label: 'Historial de cajas', icon: <HistoryOutlined />, roles: [ADMIN] },
  { key: 'appointments', path: '/appointments', label: 'Agenda', icon: <CalendarOutlined />, roles: EVERYONE },
  { key: 'walkins', path: '/walkins', label: 'Cola de espera', icon: <ClockCircleOutlined />, roles: EVERYONE },
  { key: 'clients', path: '/clients', label: 'Clientes', icon: <UserOutlined />, roles: EVERYONE },
  { key: 'services', path: '/services', label: 'Servicios', icon: <ScissorOutlined />, roles: EVERYONE },
  { key: 'barbers', path: '/barbers', label: 'Barberos', icon: <IdcardOutlined />, roles: EVERYONE },
  { key: 'products', path: '/products', label: 'Productos', icon: <ShoppingOutlined />, roles: [ADMIN, CASHIER] },
  { key: 'sales', path: '/sales', label: 'Ventas', icon: <FileTextOutlined />, roles: [ADMIN, CASHIER] },
  { key: 'reports', path: '/reports', label: 'Reportes', icon: <BarChartOutlined />, roles: [ADMIN, BARBER] },
  { key: 'online-booking', path: '/online-booking', label: 'Reserva en línea', icon: <LinkOutlined />, roles: [ADMIN] },
  { key: 'users', path: '/users', label: 'Usuarios', icon: <TeamOutlined />, roles: [ADMIN] },
  { key: 'billing', path: '/billing', label: 'Suscripción', icon: <CreditCardOutlined />, roles: [ADMIN] },
  { key: 'superadmin', path: '/superadmin', label: 'Superadmin', icon: <SafetyCertificateOutlined />, roles: [SUPERADMIN] },
  { key: 'online-users', path: '/superadmin/online-users', label: 'Usuarios conectados', icon: <TeamOutlined />, roles: [SUPERADMIN] },
  { key: 'system-health', path: '/superadmin/system-health', label: 'Estado del sistema', icon: <CloudServerOutlined />, roles: [SUPERADMIN] },
  { key: 'platform-audit', path: '/superadmin/audit-log', label: 'Auditoría de plataforma', icon: <AuditOutlined />, roles: [SUPERADMIN] },
  { key: 'announcements', path: '/superadmin/announcements', label: 'Anuncios', icon: <NotificationOutlined />, roles: [SUPERADMIN] },
  { key: 'cloudinary-usage', path: '/superadmin/cloudinary-usage', label: 'Uso de Cloudinary', icon: <CloudOutlined />, roles: [SUPERADMIN] },
];