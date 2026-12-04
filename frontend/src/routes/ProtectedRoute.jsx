import { Navigate, Outlet, useLocation } from 'react-router-dom';
import FullScreenSpinner from '../components/FullScreenSpinner';
import { useAuth } from '../hooks/useAuth';

/**
 * Exige sesión y, opcionalmente, uno de los roles indicados.
 * ⚠️ Esto es solo experiencia de usuario: la seguridad real la aplica el backend en cada petición.
 */
export default function ProtectedRoute({ roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <FullScreenSpinner />;

  if (!user) {
    // "from" permite volver a la página que se quería abrir después de iniciar sesión.
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/forbidden" replace />;
  }

  return <Outlet />;
}