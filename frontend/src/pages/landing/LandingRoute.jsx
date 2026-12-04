import { Outlet, useLocation } from 'react-router-dom';
import FullScreenSpinner from '../../components/FullScreenSpinner';
import { useAuth } from '../../hooks/useAuth';
import LandingPage from './LandingPage';

export default function LandingRoute() {
  const { user, loading } = useAuth();
  const { pathname } = useLocation();

  if (loading) return <FullScreenSpinner />;
  if (!user && pathname === '/') return <LandingPage />;

  return <Outlet />;
}
