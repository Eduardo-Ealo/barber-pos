import { useEffect, useMemo, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Avatar, Button, Drawer, Dropdown, Layout, Menu, Tag, Typography, theme } from 'antd';
import { LockOutlined, LogoutOutlined, MenuOutlined, UserOutlined } from '@ant-design/icons';
import CashStatusTag from '../components/CashStatusTag';
import ChangePasswordModal from '../components/ChangePasswordModal';
import SubscriptionAccessNotice from '../components/SubscriptionAccessNotice';
import { NAV_ITEMS } from '../config/navigation';
import { authApi } from '../api/auth.api';
import NotificationBell from '../components/NotificationBell';
import { CartProvider } from '../context/CartProvider';
import { CashProvider } from '../context/CashProvider';
import { useAuth } from '../hooks/useAuth';
import { clearCartDraft } from '../utils/cartStore';
import { ROLES, ROLE_COLORS, ROLE_LABELS } from '../utils/roles';

const { Header, Sider, Content } = Layout;
const { Text } = Typography;

const isActivePath = (pathname, path) =>
  path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`);

export default function MainLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { token } = theme.useToken();

  const [collapsed, setCollapsed] = useState(false);
  const [broken, setBroken] = useState(false); // true en pantallas pequeñas (< 992 px)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);

  // Cada rol ve solo sus opciones (el backend igual valida cada petición).
  const allowedItems = useMemo(
    () => NAV_ITEMS.filter((item) => item.roles.includes(user.role)),
    [user.role]
  );

  const menuItems = useMemo(
    () =>
      allowedItems.map((item) => ({
        key: item.path,
        icon: item.icon,
        label: (
          <Link to={item.path} onClick={() => setMobileMenuOpen(false)}>
            {item.label}
          </Link>
        ),
      })),
    [allowedItems, setMobileMenuOpen]
  );

  const activeItem = allowedItems
    .filter((item) => isActivePath(location.pathname, item.path))
    .reduce(
      (mostSpecific, item) =>
        !mostSpecific || item.path.length > mostSpecific.path.length ? item : mostSpecific,
      null
    );

  const handleLogout = () => {
    clearCartDraft(user.id); // una venta a medias no debe quedar guardada al cerrar sesión
    logout();
    // Navegamos explícitamente para que, al entrar otra persona, no la mande a la página
    // donde estaba la anterior.
    navigate('/login', { replace: true });
  };

  const userMenu = {
    items: [
      { key: 'password', icon: <LockOutlined />, label: 'Cambiar contraseña' },
      { type: 'divider' },
      { key: 'logout', icon: <LogoutOutlined />, label: 'Cerrar sesión', danger: true },
    ],
    onClick: ({ key }) => {
      if (key === 'password') setPasswordOpen(true);
      if (key === 'logout') handleLogout();
    },
  };
  const isSuperadmin = user.role === ROLES.SUPERADMIN;

  useEffect(() => {
    let active = true;
    let requestInFlight = false;

    const sendHeartbeat = async () => {
      if (!active || requestInFlight || document.visibilityState === 'hidden') return;
      requestInFlight = true;
      try {
        await authApi.heartbeat();
      } catch (error) {
        console.error('No se pudo actualizar la presencia del usuario:', error.message);
      } finally {
        requestInFlight = false;
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') sendHeartbeat();
    };

    sendHeartbeat();
    const intervalId = window.setInterval(sendHeartbeat, 30_000);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [user.id]);

  return (
    // Estos proveedores viven aquí: se crean al entrar y se destruyen al cerrar sesión, así que
    // otra persona que inicie sesión nunca ve caja ni carrito de la anterior.
    <CashProvider>
      <CartProvider>
        <Layout className="app-shell min-h-screen min-w-0">
          <Sider
            className="app-sider"
            breakpoint="lg"
            collapsedWidth={0}
            collapsed={collapsed}
            onCollapse={setCollapsed}
            onBreakpoint={setBroken}
            trigger={null}
            width={230}
            theme="dark"
            style={{
              position: 'sticky',
              top: 0,
              height: '100vh',
              overflow: 'auto',
              background: 'var(--brand-gradient)',
            }}
          >
            <div className="app-brand flex h-16 items-center justify-center gap-2 text-lg font-semibold text-white">
              <img src="/barberia-icon.png" alt="" className="h-10 w-10 object-contain" />
              <span>Barber<span className="app-brand__accent">POS</span></span>
            </div>
            <Menu
              theme="dark"
              mode="inline"
              items={menuItems}
              selectedKeys={activeItem ? [activeItem.path] : []}
            />
          </Sider>

          <Layout className="app-main min-w-0">
            <Header
              className="app-topbar sticky top-0 z-10 flex min-w-0 items-center justify-between gap-2"
              style={{ background: token.colorBgContainer, padding: '0 12px' }}
            >
              <div className="flex min-w-0 flex-1 items-center gap-2">
                {broken && (
                  <Button
                    type="text"
                    aria-label="Abrir menú de navegación"
                    icon={<MenuOutlined />}
                    onClick={() => setMobileMenuOpen(true)}
                  />
                )}
                {!broken && (
                  <span className="app-topbar__section hidden md:inline-flex">
                    {activeItem?.label ?? 'Panel'}
                  </span>
                )}
                <Text strong className="min-w-0 truncate">
                  {user.barbershopName || 'Administración global'}
                </Text>
              </div>

              <div className="flex shrink-0 items-center gap-2 sm:gap-4">
                {!isSuperadmin && <NotificationBell />}
                {!isSuperadmin && <CashStatusTag />}

                <Dropdown menu={userMenu} trigger={['click']} placement="bottomRight">
                  <button
                    type="button"
                    aria-label={`Usuario: ${user.name}`}
                    className="flex cursor-pointer items-center gap-2"
                  >
                    <Avatar icon={<UserOutlined />} />
                    <div className="hidden text-left leading-tight sm:block">
                      <div>
                        <Text strong>{user.name}</Text>
                      </div>
                      <Tag color={ROLE_COLORS[user.role]} variant="filled" className="mr-0">
                        {ROLE_LABELS[user.role]}
                      </Tag>
                    </div>
                  </button>
                </Dropdown>
              </div>
            </Header>

            <Content className="app-content min-w-0 p-3 sm:p-4 md:p-6">
              <div className="app-content-inner">
                <div className="app-context-line">
                  <span>BARBER POS</span>
                  <span className="app-context-line__divider">/</span>
                  <span>{activeItem?.label ?? 'Inicio'}</span>
                </div>
                {!isSuperadmin && user.role === ROLES.ADMIN && <SubscriptionAccessNotice />}
                <Outlet />
              </div>
            </Content>
          </Layout>
        </Layout>

        <Drawer
          className="app-mobile-drawer"
          title={
            <span className="app-drawer-brand flex items-center gap-2">
              <img src="/barberia-icon.png" alt="" className="h-8 w-8 object-contain" />
              <span>Barber<span>POS</span></span>
            </span>
          }
          placement="left"
          size={280}
          open={broken && mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
          styles={{ body: { padding: 0 } }}
        >
          <Menu
            mode="inline"
            items={menuItems}
            selectedKeys={activeItem ? [activeItem.path] : []}
            onClick={() => setMobileMenuOpen(false)}
          />
        </Drawer>

        <ChangePasswordModal open={passwordOpen} onClose={() => setPasswordOpen(false)} />
      </CartProvider>
    </CashProvider>
  );
}