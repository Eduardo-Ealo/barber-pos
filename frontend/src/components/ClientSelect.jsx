import { useEffect, useState } from 'react';
import { Select } from 'antd';
import { posApi } from '../api/pos.api';

const labelOf = (client) => `${client.name} · ${client.phone}`;

/** Busca clientes por nombre o teléfono (espera 300 ms después de escribir). value/onChange usan el objeto cliente. */
export default function ClientSelect({ value, onChange, disabled }) {
  const [options, setOptions] = useState([]);
  const [fetching, setFetching] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const term = search.trim();
    if (term.length < 2) return undefined;

    let cancelled = false; // descarta respuestas de búsquedas anteriores
    const timer = setTimeout(async () => {
      setFetching(true);
      try {
        const res = await posApi.clients(term);
        if (!cancelled) setOptions(res.data);
      } catch {
        if (!cancelled) setOptions([]);
      } finally {
        if (!cancelled) setFetching(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search]);

  const handleSearch = (text) => {
    setSearch(text);
    if (text.trim().length < 2) setOptions([]);
  };

  return (
    <Select
      showSearch
      allowClear
      labelInValue
      filterOption={false}
      disabled={disabled}
      loading={fetching}
      placeholder="Cliente (opcional): busca por nombre o teléfono"
      notFoundContent={search.trim().length < 2 ? 'Escribe al menos 2 letras' : 'Sin resultados'}
      value={value ? { value: value.id, label: labelOf(value) } : undefined}
      options={options.map((client) => ({ value: client.id, label: labelOf(client) }))}
      onSearch={handleSearch}
      onChange={(option) => onChange(option ? (options.find((client) => client.id === option.value) ?? null) : null)}
      style={{ width: '100%' }}
    />
  );
}