import { useEffect, useState } from 'react';
import { Alert, Button, Spin, Typography } from 'antd';
import { CheckCircleFilled } from '@ant-design/icons';
import { publicApi } from '../../api/public.api';
import { getErrorMessage } from '../../utils/errors';

const { Text } = Typography;

/** barber = { id, name } o null ("cualquiera disponible"). */
export default function BarberStep({ slug, services, barber, onChange, onBack, onNext }) {
  const [state, setState] = useState({ loading: true, error: null, items: [] });
  const [version, setVersion] = useState(0);
  const serviceIds = services.map((service) => service.id);
  const serviceKey = serviceIds.join(',');

  useEffect(() => {
    let cancelled = false;

    setState((prev) => ({ ...prev, loading: true, error: null }));
    publicApi
      .barbers(slug, serviceIds)
      .then((res) => {
        if (cancelled) return;
        setState({ loading: false, error: null, items: res.data });
        // Si el barbero que estaba elegido ya no realiza estos servicios, se vuelve a "cualquiera".
        if (barber && !res.data.some((item) => item.id === barber.id)) onChange(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setState({ loading: false, error: getErrorMessage(err, 'No se pudieron cargar los barberos'), items: [] });
        }
      });

    return () => {
      cancelled = true;
    };
    // `serviceIds` y `barber` se derivan de la selección; solo se vuelve a pedir si cambian los servicios.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, serviceKey, version]);

  if (state.loading) {
    return (
      <div className="flex justify-center py-10">
        <Spin />
      </div>
    );
  }

  if (state.error) {
    return (
      <div className="flex flex-col gap-4">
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
        <Button onClick={onBack}>Volver</Button>
      </div>
    );
  }

  if (state.items.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <Alert
          type="warning"
          showIcon
          title="Ningún barbero realiza todos esos servicios juntos. Prueba con otra combinación."
        />
        <Button onClick={onBack}>Volver</Button>
      </div>
    );
  }

  const options = [
    { id: null, name: 'Cualquiera disponible', hint: 'Te asignamos al primero con cupo en el horario que elijas' },
    ...state.items.map((item) => ({ ...item, hint: null })),
  ];

  return (
    <div className="flex flex-col gap-4">
      <Text type="secondary">¿Con quién quieres tu cita?</Text>

      <div className="flex flex-col gap-2">
        {options.map((option) => {
          const isSelected = (barber?.id ?? null) === option.id;
          return (
            <button
              key={option.id ?? 'any'}
              type="button"
              onClick={() => onChange(option.id === null ? null : { id: option.id, name: option.name })}
              className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg border p-3 text-left transition ${
                isSelected ? 'border-teal-600 bg-teal-50' : 'border-gray-200 bg-white hover:border-teal-600'
              }`}
            >
              <div className="min-w-0">
                <Text strong>{option.name}</Text>
                {option.hint && (
                  <>
                    <br />
                    <Text type="secondary" className="text-xs">
                      {option.hint}
                    </Text>
                  </>
                )}
              </div>
              {isSelected && <CheckCircleFilled className="text-teal-600" />}
            </button>
          );
        })}
      </div>

      <div className="flex justify-between gap-2 border-t border-gray-200 pt-3">
        <Button onClick={onBack}>Volver</Button>
        <Button type="primary" size="large" onClick={onNext}>
          Continuar
        </Button>
      </div>
    </div>
  );
}