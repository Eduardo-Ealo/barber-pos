import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CashContext } from './cash-context';
import { cashApi } from '../api/cash.api';
import { useAuth } from '../hooks/useAuth';
import { getErrorMessage } from '../utils/errors';
import { ROLES } from '../utils/roles';

// Los barberos no tienen acceso a la caja (el backend les respondería 403).
const CASH_ROLES = [ROLES.ADMIN, ROLES.CASHIER];

/**
 * Guarda la caja actual tal como la entrega el SERVIDOR. Este contexto nunca calcula dinero:
 * solo guarda y muestra lo que llega. Si el cajero es "ciego", el servidor ni siquiera envía
 * el efectivo esperado, así que aquí no existe.
 */
export function CashProvider({ children }) {
  const { user } = useAuth();
  const canUseCash = CASH_ROLES.includes(user.role);

  const [register, setRegister] = useState(null);
  const [loading, setLoading] = useState(canUseCash);
  const [error, setError] = useState(null);

  // Si llegan dos consultas seguidas, solo cuenta la última (las respuestas pueden llegar desordenadas).
  const lastRequest = useRef(0);

  const refresh = useCallback(async () => {
    if (!canUseCash) return null;

    lastRequest.current += 1;
    const requestId = lastRequest.current;

    try {
      const res = await cashApi.current();
      if (requestId === lastRequest.current) {
        setRegister(res.data);
        setError(null);
      }
      return res.data;
    } catch (err) {
      if (requestId === lastRequest.current) {
        setError(getErrorMessage(err, 'No se pudo consultar la caja'));
      }
      return null;
    } finally {
      if (requestId === lastRequest.current) setLoading(false);
    }
  }, [canUseCash]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const open = useCallback(async (payload) => {
    const res = await cashApi.open(payload);
    setRegister(res.data);
    setError(null);
    return res.data;
  }, []);

  const close = useCallback(async (payload) => {
    const res = await cashApi.close(payload);
    setRegister(null); // ya no hay caja abierta
    return res.data; // resumen del cierre (esperado, contado, diferencia...)
  }, []);

  const addMovement = useCallback(
    async (payload) => {
      const res = await cashApi.addMovement(payload);
      await refresh(); // el efectivo esperado y los contadores cambiaron
      return res.data;
    },
    [refresh]
  );

  const value = useMemo(
    () => ({
      canUseCash,
      register,
      isOpen: Boolean(register),
      loading,
      error,
      refresh,
      open,
      close,
      addMovement,
    }),
    [canUseCash, register, loading, error, refresh, open, close, addMovement]
  );

  return <CashContext.Provider value={value}>{children}</CashContext.Provider>;
}