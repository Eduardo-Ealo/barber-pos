import { useEffect, useMemo, useState } from 'react';
import { Alert, Button, Spin, Typography } from 'antd';
import { CheckCircleFilled } from '@ant-design/icons';
import { publicApi } from '../../api/public.api';
import { formatDuration } from '../../utils/dates';
import { getErrorMessage } from '../../utils/errors';
import { formatMoney } from '../../utils/format';
import { fromCents, toCents } from '../../utils/money';

const { Text } = Typography;
const MAX_SERVICES = 5; // igual que el backend

export default function ServicesStep({ slug, selected, onChange, onNext }) {
  const [state, setState] = useState({ loading: true, error: null, items: [] });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;

    setState((prev) => ({ ...prev, loading: true, error: null }));
    publicApi
      .services(slug)
      .then((res) => {
        if (!cancelled) setState({ loading: false, error: null, items: res.data });
      })
      .catch((err) => {
        if (!cancelled) {
          setState({ loading: false, error: getErrorMessage(err, 'No se pudieron cargar los servicios'), items: [] });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [slug, version]);

  const selectedIds = useMemo(() => new Set(selected.map((service) => service.id)), [selected]);

  // Servicios agrupados por categoría.
  const groups = useMemo(() => {
    const map = new Map();
    state.items.forEach((service) => {
      const category = service.categoryName ?? 'Otros servicios';
      if (!map.has(category)) map.set(category, []);
      map.get(category).push(service);
    });
    return [...map.entries()];
  }, [state.items]);

  const toggle = (service) => {
    if (selectedIds.has(service.id)) onChange(selected.filter((item) => item.id !== service.id));
    else if (selected.length < MAX_SERVICES) onChange([...selected, service]);
  };

  const minutes = selected.reduce((sum, service) => sum + service.durationMinutes, 0);
  const cents = selected.reduce((sum, service) => sum + toCents(service.price), 0);
  const maxReached = selected.length >= MAX_SERVICES;

  if (state.loading) {
    return (
      <div className="flex justify-center py-10">
        <Spin />
      </div>
    );
  }

  if (state.error) {
    return (
      <Alert
        type="error"
        showIcon
        title={state.error}
        action={
          <Button size="small" onClick={() => setVersion((current) => current + 1)}>
            Reintentar
          </Button>
        }
      />
    );
  }

  if (state.items.length === 0) {
    return (
      <Alert
        type="info"
        showIcon
        title="Por ahora no hay servicios disponibles para reservar en línea. Por favor llama a la barbería."
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Text type="secondary">Elige uno o más servicios.</Text>

      {groups.map(([category, services]) => (
        <div key={category}>
          <Text type="secondary" className="mb-2 block text-xs uppercase tracking-wide">
            {category}
          </Text>
          <div className="flex flex-col gap-2">
            {services.map((service) => {
              const isSelected = selectedIds.has(service.id);
              const disabled = !isSelected && maxReached;

              return (
                <button
                  key={service.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => toggle(service)}
                  className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${
                    isSelected ? 'border-teal-600 bg-teal-50' : 'border-gray-200 bg-white hover:border-teal-600'
                  }`}
                >
                  <div className="min-w-0">
                    <Text strong>{service.name}</Text>
                    <br />
                    <Text type="secondary" className="text-xs">
                      {formatDuration(service.durationMinutes)}
                      {service.description ? ` · ${service.description}` : ''}
                    </Text>
                  </div>
                  <div className="flex items-center gap-2">
                    <Text strong>{formatMoney(service.price)}</Text>
                    {isSelected && <CheckCircleFilled className="text-teal-600" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ))}

      {maxReached && <Text type="secondary" className="text-xs">Puedes elegir hasta {MAX_SERVICES} servicios por reserva.</Text>}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-3">
        <div>
          <Text strong>
            {selected.length} servicio(s) · {formatDuration(minutes)}
          </Text>
          <br />
          <Text type="secondary" className="text-xs">
            Total estimado {formatMoney(fromCents(cents))}
          </Text>
        </div>
        <Button type="primary" size="large" disabled={selected.length === 0} onClick={onNext}>
          Continuar
        </Button>
      </div>
    </div>
  );
}