import { useEffect, useState } from 'react';

/** Devuelve `value` con retraso: sirve para no consultar al servidor en cada tecla. */
export function useDebouncedValue(value, delay = 400) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}