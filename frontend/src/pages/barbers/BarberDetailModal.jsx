import { useEffect, useState } from 'react';
import { Alert, Button, Descriptions, Empty, Modal, Spin, Tabs, Tag, Typography } from 'antd';
import { barbersApi } from '../../api/barbers.api';
import { useActiveServices } from '../../hooks/useActiveServices';
import { formatDuration } from '../../utils/dates';
import { getErrorMessage } from '../../utils/errors';
import { formatPhone } from '../../utils/format';
import BarberScheduleEditor from './BarberScheduleEditor';
import BarberServicesEditor from './BarberServicesEditor';
import BarberStatusButton from './BarberStatusButton';
import ScheduleView from './ScheduleView';

const { Text } = Typography;

/** refreshKey cambia cuando el padre modifica al barbero (editar, activar...): la ficha se vuelve a pedir. */
export default function BarberDetailModal({
  barberId,
  refreshKey,
  canManage,
  onClose,
  onEdit,
  onToggleStatus,
  onChanged,
}) {
  const [state, setState] = useState({ error: null, barber: null });
  const {
    services: activeServices,
    loading: servicesLoading,
    error: servicesError,
  } = useActiveServices(canManage && Boolean(barberId));

  useEffect(() => {
    if (!barberId) return undefined;

    let cancelled = false;
    barbersApi
      .getById(barberId)
      .then((res) => {
        if (!cancelled) setState({ error: null, barber: res.data });
      })
      .catch((err) => {
        if (!cancelled) setState({ error: getErrorMessage(err, 'No se pudo cargar el barbero'), barber: null });
      });

    return () => {
      cancelled = true;
    };
  }, [barberId, refreshKey]);

  // Si se abre otro barbero mientras llega la respuesta, no se muestran los datos del anterior.
  const barber = state.barber && state.barber.id === barberId ? state.barber : null;

  // Guardar servicios u horario devuelve la ficha ya actualizada.
  const handleSaved = (updated) => {
    setState({ error: null, barber: updated });
    onChanged();
  };

  const readOnlyServices =
    barber && barber.services.length === 0 ? (
      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No realiza ningún servicio" />
    ) : (
      <div className="flex flex-col gap-2">
        {barber?.services.map((service) => (
          <div key={service.id} className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 p-2">
            <div className="min-w-0">
              <Text strong>{service.name}</Text>
              {!service.isActive && <Tag className="ml-2">Desactivado</Tag>}
              <br />
              <Text type="secondary" className="text-xs">
                {service.categoryName ?? 'Sin categoría'}
              </Text>
            </div>
            <Text type="secondary">{formatDuration(service.durationMinutes)}</Text>
          </div>
        ))}
      </div>
    );

  return (
    <Modal
      title={barber ? barber.name : 'Barbero'}
      open={Boolean(barberId)}
      footer={null}
      destroyOnHidden
      width={760}
      onCancel={onClose}
    >
      {state.error && !barber && <Alert type="error" showIcon title={state.error} />}

      {!barber && !state.error && (
        <div className="flex justify-center py-10">
          <Spin />
        </div>
      )}

      {barber && (
        <div className="flex flex-col gap-4">
          {barber.isActive && barber.services.length === 0 && (
            <Alert type="warning" showIcon title="No realiza ningún servicio: no aparecerá al agendar ni al cobrar." />
          )}
          {barber.isActive && barber.schedule.length === 0 && (
            <Alert type="warning" showIcon title="Sin horario: no se le pueden agendar citas." />
          )}

          <Descriptions
            size="small"
            column={{ xs: 1, sm: 2 }}
            items={[
              { key: 'phone', label: 'Teléfono', children: barber.phone ? formatPhone(barber.phone) : '—' },
              {
                key: 'status',
                label: 'Estado',
                children: barber.isActive ? <Tag color="green">Activo</Tag> : <Tag>Inactivo</Tag>,
              },
              {
                key: 'access',
                label: 'Acceso al sistema',
                children: barber.hasLogin ? <Tag color="blue">Con usuario</Tag> : 'Sin usuario',
              },
              // La comisión solo llega al administrador y al propio barbero.
              ...(barber.commissionPercent !== undefined
                ? [{ key: 'commission', label: 'Comisión', children: `${barber.commissionPercent} %` }]
                : []),
            ]}
          />

          {canManage && (
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => onEdit(barber)}>Editar datos</Button>
              <BarberStatusButton barber={barber} onToggle={onToggleStatus} />
            </div>
          )}

          <Tabs
            items={[
              {
                key: 'services',
                label: `Servicios (${barber.services.length})`,
                children: canManage ? (
                  <BarberServicesEditor
                    key={barber.services
                      .map((service) => service.id)
                      .sort((a, b) => a - b)
                      .join(',')}
                    barber={barber}
                    activeServices={activeServices}
                    loading={servicesLoading}
                    loadError={servicesError}
                    onSaved={handleSaved}
                  />
                ) : (
                  readOnlyServices
                ),
              },
              {
                key: 'schedule',
                label: 'Horario',
                children: canManage ? (
                  <BarberScheduleEditor key={JSON.stringify(barber.schedule)} barber={barber} onSaved={handleSaved} />
                ) : (
                  <ScheduleView schedule={barber.schedule} />
                ),
              },
            ]}
          />
        </div>
      )}
    </Modal>
  );
}