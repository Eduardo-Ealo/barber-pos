import { Route, Routes } from 'react-router-dom';
import { NAV_ITEMS } from '../config/navigation';
import MainLayout from '../layouts/MainLayout';
import AppointmentsPage from '../pages/appointments/AppointmentsPage';
import BarbersPage from '../pages/barbers/BarbersPage';
import BillingPage from '../pages/billing/BillingPage';
import CashHistoryPage from '../pages/cash/CashHistoryPage';
import CashPage from '../pages/cash/CashPage';
import ClientsPage from '../pages/clients/ClientsPage';
import DashboardPage from '../pages/DashboardPage';
import ForbiddenPage from '../pages/ForbiddenPage';
import ForgotPasswordPage from '../pages/ForgotPasswordPage';
import LandingRoute from '../pages/landing/LandingRoute';
import LoginPage from '../pages/LoginPage';
import NotFoundPage from '../pages/NotFoundPage';
import PlaceholderPage from '../pages/PlaceholderPage';
import PosPage from '../pages/pos/PosPage';
import ProductsPage from '../pages/products/ProductsPage';
import PublicBookingPage from '../pages/public/PublicBookingPage';
import RegisterShopPage from '../pages/RegisterShopPage';
import ResetPasswordPage from '../pages/ResetPasswordPage';
import ReportsPage from '../pages/reports/ReportsPage';
import SalesPage from '../pages/sales/SalesPage';
import ServicesPage from '../pages/services/ServicesPage';
import SuperadminPage from '../pages/superadmin/SuperadminPage';
import OnlineUsersPanel from '../pages/superadmin/OnlineUsersPanel';
import SystemHealthPage from '../pages/superadmin/SystemHealthPage';
import PlatformAuditPage from '../pages/superadmin/PlatformAuditPage';
import CloudinaryUsagePage from '../pages/superadmin/CloudinaryUsagePage';
import AnnouncementPanel from '../pages/superadmin/AnnouncementPanel';
import OnlineBookingPage from '../pages/settings/OnlineBookingPage';
import UsersPage from '../pages/users/UsersPage';
import WalkinsPage from '../pages/walkins/WalkinsPage';
import ProtectedRoute from './ProtectedRoute';
import PublicOnlyRoute from './PublicOnlyRoute';

const MODULE_ITEMS = NAV_ITEMS.filter((item) => item.path !== '/');

// Pantallas ya construidas, por la "key" de NAV_ITEMS. Lo que no esté aquí muestra "próximamente".
const PAGES = {
  cash: <CashPage />,
  'cash-history': <CashHistoryPage />,
  pos: <PosPage />,
  appointments: <AppointmentsPage />,
  walkins: <WalkinsPage />,
  clients: <ClientsPage />,
  services: <ServicesPage />,
  barbers: <BarbersPage />,
  products: <ProductsPage />,
  sales: <SalesPage />,
  reports: <ReportsPage />,
  'online-booking': <OnlineBookingPage />,
  users: <UsersPage />,
  billing: <BillingPage />,
  superadmin: <SuperadminPage />,
  'online-users': <OnlineUsersPanel />,
  'system-health': <SystemHealthPage />,
  'platform-audit': <PlatformAuditPage />,
  'cloudinary-usage': <CloudinaryUsagePage />,
  announcements: <AnnouncementPanel />,
};

export default function AppRoutes() {
  return (
    <Routes>
      {/* Página pública: cualquiera con el enlace puede abrirla, tenga o no sesión. */}
      <Route path="/reservar/:slug" element={<PublicBookingPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterShopPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      </Route>

      <Route path="/" element={<LandingRoute />}>
        <Route element={<ProtectedRoute />}>
          <Route element={<MainLayout />}>
            <Route index element={<DashboardPage />} />

            {MODULE_ITEMS.map((item) => (
              <Route key={item.key} element={<ProtectedRoute roles={item.roles} />}>
                <Route
                  path={item.path}
                  element={PAGES[item.key] ?? <PlaceholderPage title={item.label} />}
                />
              </Route>
            ))}

            <Route path="/forbidden" element={<ForbiddenPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  );
}