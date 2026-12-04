import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage } from '../utils/errors';

/**
 * Consulta GET con cancelación de respuestas viejas: si cambian los filtros mientras llega una
 * respuesta, la vieja se descarta y nunca pisa a la nueva.
 *
 * fetcher: () => Promise<{ data, meta }>   deps: los valores de los que depende la consulta.
 * Devuelve { data, meta, error, loading, reload }.
 */
export function useApiData(
  fetcher,
  deps = [],
  { enabled = true, errorMessage = 'No se pudo cargar la información' } = {}
) {
  const [state, setState] = useState({ loading: enabled, error: null, response: null });
  const [version, setVersion] = useState(0);
  const fetcherRef = useRef(fetcher);

  // Siempre se usa el fetcher más reciente sin tener que ponerlo en las dependencias.
  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  useEffect(() => {
    if (!enabled) return undefined;

    let cancelled = false;
    setState((prev) => ({ ...prev, loading: true }));

    fetcherRef
      .current()
      .then((response) => {
        if (!cancelled) setState({ loading: false, error: null, response });
      })
      .catch((err) => {
        if (!cancelled) {
          setState((prev) => ({ ...prev, loading: false, error: getErrorMessage(err, errorMessage) }));
        }
      });

    return () => {
      cancelled = true;
    };
    // `deps` lo define quien llama: debe tener siempre la misma cantidad de elementos.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, version, errorMessage, ...deps]);

  const reload = useCallback(() => setVersion((current) => current + 1), []);

  return {
    data: state.response?.data ?? null,
    meta: state.response?.meta ?? null,
    error: state.error,
    loading: state.loading,
    reload,
  };
}