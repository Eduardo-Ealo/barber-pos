import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthContext } from './auth-context';
import { authApi } from '../api/auth.api';
import { UNAUTHORIZED_EVENT } from '../api/http';
import { tokenStorage } from '../utils/storage';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // true mientras averiguamos si el token guardado todavía sirve (evita "parpadeos" al login).
  const [loading, setLoading] = useState(() => Boolean(tokenStorage.get()));

  // 1) Al abrir la app: si hay token guardado, el SERVIDOR dice quién es (y con qué rol).
  //    Nunca guardamos el usuario en localStorage: un rol guardado podría estar desactualizado.
  useEffect(() => {
    if (!tokenStorage.get()) return undefined;

    let cancelled = false; // StrictMode ejecuta este efecto dos veces en desarrollo
    authApi
      .me()
      .then((res) => {
        if (!cancelled) setUser(res.data.user);
      })
      .catch(() => {
        // Un 401 ya limpió el token en el interceptor. Si fue un fallo de red, simplemente
        // se muestra el login.
        if (!cancelled) setUser(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // 2) Cualquier petición que reciba 401 (token vencido) cierra la sesión en pantalla.
  useEffect(() => {
    const handleUnauthorized = () => setUser(null);
    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
  }, []);

  const startSession = useCallback(({ token, user: sessionUser }) => {
    tokenStorage.set(token);
    setUser(sessionUser);
    return sessionUser;
  }, []);

  const login = useCallback(
    async (credentials) => {
      const res = await authApi.login(credentials);
      return startSession(res.data);
    },
    [startSession]
  );

  const registerShop = useCallback(
    async (payload) => {
      const res = await authApi.registerShop(payload);
      return startSession(res.data);
    },
    [startSession]
  );

  const logout = useCallback(() => {
    tokenStorage.clear();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, loading, isAuthenticated: Boolean(user), login, registerShop, logout }),
    [user, loading, login, registerShop, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}