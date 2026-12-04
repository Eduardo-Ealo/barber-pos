import { useMemo, useState } from 'react';
import { Empty, Input, Select, Typography } from 'antd';
import { formatMoney, normalizeText } from '../../utils/format';

const { Text } = Typography;

export default function ServicesTab({ catalog, defaultBarberId, onDefaultBarberChange, onAdd }) {
  const [search, setSearch] = useState('');

  // Servicios filtrados y agrupados por categoría.
  const groups = useMemo(() => {
    const term = normalizeText(search.trim());
    const map = new Map();

    catalog.services
      .filter((service) => !term || normalizeText(service.name).includes(term))
      .forEach((service) => {
        const category = service.categoryName ?? 'Sin categoría';
        if (!map.has(category)) map.set(category, []);
        map.get(category).push(service);
      });

    return [...map.entries()];
  }, [catalog.services, search]);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-2 sm:grid-cols-2">
        <Input
          allowClear
          placeholder="Buscar servicio"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <Select
          allowClear
          placeholder="Barbero que atiende (opcional)"
          value={defaultBarberId ?? undefined}
          options={catalog.barbers.map((barber) => ({ value: barber.id, label: barber.name }))}
          onChange={(value) => onDefaultBarberChange(value ?? null)}
        />
      </div>

      {groups.length === 0 && <Empty description="No hay servicios" />}

      {groups.map(([category, services]) => (
        <div key={category}>
          <Text type="secondary" className="mb-2 block text-xs uppercase tracking-wide">
            {category}
          </Text>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {services.map((service) => (
              <button
                key={service.id}
                type="button"
                onClick={() => onAdd(service)}
                className="flex cursor-pointer flex-col items-start rounded-lg border border-gray-200 bg-white p-3 text-left transition hover:border-teal-600 hover:shadow-sm"
              >
                <Text strong>{service.name}</Text>
                <Text type="secondary" className="text-xs">
                  {service.durationMinutes} min
                </Text>
                <Text className="mt-1">{formatMoney(service.price)}</Text>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}