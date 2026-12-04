import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, App, Button, Empty, Spin, Tag, Typography } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { posApi } from '../../api/pos.api';
import { useCart } from '../../hooks/useCart';
import { getErrorMessage } from '../../utils/errors';
import { formatMoney } from '../../utils/format';
import { uuid } from '../../utils/uuid';

const { Text } = Typography;

const buildLines = (services, catalog, barberId) => {
  const lines = [];
  const missing = [];

  services.forEach((item) => {
    const service = catalog.servicesById.get(item.id);
    if (!service) {
      missing.push(item.name);
      return;
    }
    lines.push({
      key: uuid(),
      type: 'service',
      refId: service.id,
      name: service.name,
      unitPrice: service.price, // precio ACTUAL del catálogo: es el que cobrará el servidor
      quantity: 1,
      barberId,
    });
  });

  return { lines, missing };
};

/** Citas de hoy por cobrar y clientes sin cita que se están atendiendo. `active` = pestaña visible. */
export default function SourceTab({
  active,
  catalog,
  appointmentId,
  onAppointmentRequestHandled,
  onLoaded,
}) {
  const { message, modal } = App.useApp();
  const cart = useCart();
  const { loadSource } = cart;

  const [data, setData] = useState({ loading: true, error: null, appointments: [], walkins: [] });
  const [version, setVersion] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const attemptedAppointmentId = useRef(null);

  // Se consulta al mostrar la pestaña y con "Actualizar": otra persona pudo cobrar o cancelar.
  useEffect(() => {
    if (!active) return undefined;
    let cancelled = false;

    Promise.all([posApi.appointmentsToday(), posApi.servingWalkins()])
      .then(([appointmentsRes, walkinsRes]) => {
        if (cancelled) return;
        setData({
          loading: false,
          error: null,
          appointments: appointmentsRes.data.filter((item) => ['pending', 'confirmed'].includes(item.status)),
          walkins: walkinsRes.data,
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setData((prev) => ({ ...prev, loading: false, error: getErrorMessage(err, 'No se pudo cargar') }));
        }
      })
      .finally(() => {
        if (!cancelled) setRefreshing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [active, version]);

  const handleRefresh = () => {
    setRefreshing(true);
    setVersion((current) => current + 1);
  };

  // Cargar una cita o un cliente reemplaza la venta actual: si hay algo armado, se confirma.
  const confirmReplace = useCallback(
    (action) => {
      if (cart.lines.length === 0) {
        action();
        return;
      }
      modal.confirm({
        title: '¿Reemplazar la venta actual?',
        content: 'El carrito se vaciará y se cargará la selección.',
        okText: 'Reemplazar',
        cancelText: 'Cancelar',
        onOk: action,
      });
    },
    [cart.lines.length, modal]
  );

  const loadAppointment = useCallback(
    (appointment) =>
      confirmReplace(() => {
        const { lines, missing } = buildLines(
          appointment.services.map((service) => ({ id: service.serviceId, name: service.name })),
          catalog,
          appointment.barber.id
        );
        loadSource({
          lines,
          client: appointment.client,
          source: {
            type: 'appointment',
            id: appointment.id,
            label: `Cita de las ${appointment.startAt.slice(11, 16)}`,
            barber: appointment.barber,
            clientLocked: true,
          },
        });
        onLoaded(appointment.barber.id);
        message.success('Cita cargada en el carrito');
        if (missing.length > 0) message.warning(`Ya no están disponibles: ${missing.join(', ')}`);
      }),
    [catalog, confirmReplace, loadSource, message, onLoaded]
  );

  useEffect(() => {
    if (
      !active ||
      !appointmentId ||
      data.loading ||
      attemptedAppointmentId.current === appointmentId
    ) {
      return;
    }

    attemptedAppointmentId.current = appointmentId;
    onAppointmentRequestHandled();
    if (data.error) return;

    const appointment = data.appointments.find((item) => item.id === appointmentId);
    if (!appointment) {
      message.error('La cita ya no está disponible para cobro. Actualiza la lista.');
      return;
    }

    loadAppointment(appointment);
  }, [
    active,
    appointmentId,
    data.appointments,
    data.error,
    data.loading,
    loadAppointment,
    message,
    onAppointmentRequestHandled,
  ]);

  const loadWalkin = (walkin) =>
    confirmReplace(() => {
      const { lines, missing } = buildLines(
        walkin.service ? [walkin.service] : [],
        catalog,
        walkin.barber?.id ?? null
      );
      loadSource({
        lines,
        client: walkin.client,
        source: {
          type: 'walkin',
          id: walkin.id,
          label: `En atención: ${walkin.customerName}`,
          barber: walkin.barber,
          clientLocked: Boolean(walkin.client),
        },
      });
      onLoaded(walkin.barber?.id ?? null);
      message.success('Cliente cargado en el carrito');
      if (missing.length > 0) message.warning(`Ya no están disponibles: ${missing.join(', ')}`);
    });

  if (data.loading) {
    return (
      <div className="flex justify-center py-10">
        <Spin />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <Text type="secondary">Cita o cliente sin cita que se va a cobrar</Text>
        <Button size="small" icon={<ReloadOutlined />} loading={refreshing} onClick={handleRefresh}>
          Actualizar
        </Button>
      </div>

      {data.error && <Alert type="error" showIcon title={data.error} />}

      <div>
        <Text strong>Citas de hoy</Text>
        <div className="mt-2 flex flex-col gap-2">
          {data.appointments.length === 0 && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No hay citas por cobrar" />}
          {data.appointments.map((appointment) => (
            <div
              key={appointment.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 p-3"
            >
              <div className="min-w-0">
                <Text strong>
                  {appointment.startAt.slice(11, 16)} · {appointment.client.name}
                </Text>
                <br />
                <Text type="secondary" className="text-xs">
                  {appointment.barber.name} · {appointment.services.map((service) => service.name).join(', ')}
                </Text>
              </div>
              <div className="flex items-center gap-2">
                {appointment.totalPrice !== undefined && <Text>{formatMoney(appointment.totalPrice)}</Text>}
                <Button type="primary" size="small" onClick={() => loadAppointment(appointment)}>
                  Cobrar
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <Text strong>Clientes en atención (sin cita)</Text>
        <div className="mt-2 flex flex-col gap-2">
          {data.walkins.length === 0 && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nadie en atención" />}
          {data.walkins.map((walkin) => (
            <div
              key={walkin.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 p-3"
            >
              <div className="min-w-0">
                <Text strong>{walkin.customerName}</Text>{' '}
                {walkin.isOverdue && <Tag color="orange">Pasó la hora estimada</Tag>}
                <br />
                <Text type="secondary" className="text-xs">
                  {walkin.barber?.name ?? 'Sin barbero'}
                  {walkin.service ? ` · ${walkin.service.name}` : ''}
                </Text>
              </div>
              <Button type="primary" size="small" onClick={() => loadWalkin(walkin)}>
                Cobrar
              </Button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}