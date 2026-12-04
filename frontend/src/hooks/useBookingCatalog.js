import { useCallback, useEffect, useState } from 'react';
import { posApi } from '../api/pos.api';
import { buildCatalog } from '../utils/catalog';
import { getErrorMessage } from '../utils/errors';

/**
 * Servicios y barberos (con los servicios que realiza cada uno) para los formularios de la agenda
 * y la cola. `enabled = false` no consulta nada: los barberos solo leen y no necesitan el catálogo.
 */
export function useBookingCatalog(enabled = true) {
  const [state, setState] = useState({ catalog: null, error: null });

  const load = useCallback(async () => {
    const [servicesRes, barbersRes] = await Promise.all([posApi.services(), posApi.barbers()]);
    const detailRes = await Promise.all(barbersRes.data.map((barber) => posApi.barber(barber.id)));

    return buildCatalog({
      services: servicesRes.data,
      products: [], // la agenda no vende productos
      barbers: barbersRes.data,
      details: detailRes.map((res) => res.data),
    });
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;

    let cancelled = false;
    load()
      .then((catalog) => {
        if (!cancelled) setState({ catalog, error: null });
      })
      .catch((err) => {
        if (!cancelled) setState({ catalog: null, error: getErrorMessage(err, 'No se pudo cargar el catálogo') });
      });

    return () => {
      cancelled = true;
    };
  }, [enabled, load]);

  const retry = useCallback(async () => {
    setState({ catalog: null, error: null });
    try {
      setState({ catalog: await load(), error: null });
    } catch (err) {
      setState({ catalog: null, error: getErrorMessage(err, 'No se pudo cargar el catálogo') });
    }
  }, [load]);

  return {
    catalog: state.catalog,
    error: state.error,
    loading: enabled && !state.catalog && !state.error,
    retry,
  };
}