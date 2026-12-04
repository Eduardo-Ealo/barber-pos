import { Navigate, Outlet, useLocation } from 'react-router-dom';
import FullScreenSpinner from '../components/FullScreenSpinner';
import { useAuth } from '../hooks/useAuth';
import { ROLES } from '../utils/roles';
import { NAV_ITEMS } from '../config/navigation';

/** Login y registro: si ya hay sesión, se redirige a donde corresponda. */
export default function PublicOnlyRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <FullScreenSpinner />;

  if (user) {
    if (user.role === ROLES.SUPERADMIN) return <Navigate to="/superadmin" replace />;
    const requestedPath = location.state?.from?.pathname;
    const canReturnToPath = NAV_ITEMS.some(({ path, roles }) => {
      const matchesPath = path === '/' ? requestedPath === '/' : (
        requestedPath === path || requestedPath?.startsWith(`${path}/`)
      );
      return matchesPath && roles.includes(user.role);
    });
    return <Navigate to={canReturnToPath ? requestedPath : '/'} replace />;
  }

  return <Outlet />;
}