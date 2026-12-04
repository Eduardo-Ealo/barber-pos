import { useCallback, useEffect, useState } from 'react';
import { posApi } from '../api/pos.api';
import { buildCatalog } from '../utils/catalog';
import { getErrorMessage } from '../utils/errors';

/** Carga el catálogo del cobro: servicios, productos y barberos (con los servicios que realiza cada uno). */
export function usePosData() {
  const [catalog, setCatalog] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    const [servicesRes, productsRes, barbersRes] = await Promise.all([
      posApi.services(),
      posApi.products(),
      posApi.barbers(),
    ]);
    const detailRes = await Promise.all(barbersRes.data.map((barber) => posApi.barber(barber.id)));

    return buildCatalog({
      services: servicesRes.data,
      products: productsRes.data,
      barbers: barbersRes.data,
      details: detailRes.map((res) => res.data),
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    load()
      .then((fresh) => {
        if (!cancelled) setCatalog(fresh);
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, 'No se pudo cargar el catálogo'));
      });
    return () => {
      cancelled = true;
    };
  }, [load]);

  /** Vuelve a consultar. Devuelve el catálogo nuevo, o null si falló (se conserva el anterior). */
  const reload = useCallback(async () => {
    try {
      const fresh = await load();
      setCatalog(fresh);
      setError(null);
      return fresh;
    } catch {
      return null;
    }
  }, [load]);

  const retry = useCallback(async () => {
    setError(null);
    const fresh = await reload();
    if (!fresh) setError('No se pudo cargar el catálogo');
  }, [reload]);

  return { catalog, loading: !catalog && !error, error, reload, retry };
}