import { useEffect, useState } from 'react';
import { servicesApi } from '../api/services.api';
import { getErrorMessage } from '../utils/errors';

/** Servicios activos para elegir cuáles realiza un barbero. `enabled = false` no consulta nada. */
export function useActiveServices(enabled = true) {
  const [state, setState] = useState({ services: [], error: null, loaded: false });

  useEffect(() => {
    if (!enabled) return undefined;

    let cancelled = false;
    servicesApi
      .list({ isActive: true, limit: 100 })
      .then((res) => {
        if (!cancelled) setState({ services: res.data, error: null, loaded: true });
      })
      .catch((err) => {
        if (!cancelled) {
          setState({
            services: [],
            error: getErrorMessage(err, 'No se pudieron cargar los servicios'),
            loaded: true,
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return { services: state.services, error: state.error, loading: enabled && !state.loaded };
}