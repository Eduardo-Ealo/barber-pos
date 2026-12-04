import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, App, Button, DatePicker, Dropdown, Select, Table, Tag, Typography } from 'antd';
import { DownOutlined, LeftOutlined, PlusOutlined, ReloadOutlined, RightOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { appointmentsApi } from '../../api/appointments.api';
import { useAuth } from '../../hooks/useAuth';
import { useBookingCatalog } from '../../hooks/useBookingCatalog';
import { APPOINTMENT_STATUS, STATUS_FILTER_OPTIONS, isOpenStatus } from '../../utils/appointments';
import { formatDayLong, nowInShop, shiftDay, todayInShop } from '../../utils/dates';
import { getErrorMessage } from '../../utils/errors';
import { formatMoney } from '../../utils/format';
import { ROLES } from '../../utils/roles';
import AppointmentFormModal from './AppointmentFormModal';
import CancelModal from './CancelModal';
import RescheduleModal from './RescheduleModal';

const { Title, Text } = Typography;

export default function AppointmentsPage() {
  const { message, modal } = App.useApp();
  const navigate = useNavigate();
  const { user } = useAuth();

  // El barbero solo LEE: el servidor ya le entrega únicamente su agenda y sin precios.
  const canManage = user.role !== ROLES.BARBER;
  const { catalog } = useBookingCatalog(canManage);

  const [date, setDate] = useState(todayInShop);
  const [barberFilter, setBarberFilter] = useState(null);
  const [statusFilter, setStatusFilter] = useState(null);
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({ loading: true, error: null, items: [], total: 0 });
  const [now, setNow] = useState(nowInShop);

  const [formOpen, setFormOpen] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);

  const reload = useCallback(() => setVersion((current) => current + 1), []);

  useEffect(() => {
    let cancelled = false; // evita pintar una respuesta vieja si ya se pidió otro día o filtro

    setState((prev) => ({ ...prev, loading: true }));
    appointmentsApi
      .list({
        date,
        barberId: barberFilter ?? undefined,
        status: statusFilter ?? undefined,
        limit: 100,
      })
      .then((res) => {
        if (cancelled) return;
        setState({ loading: false, error: null, items: res.data, total: res.meta.total });
        setNow(nowInShop());
      })
      .catch((err) => {
        if (!cancelled) {
          setState((prev) => ({ ...prev, loading: false, error: getErrorMessage(err, 'No se pudo cargar la agenda') }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [date, barberFilter, statusFilter, version]);

  const today = todayInShop();

  // --- Acciones sobre una cita ---------------------------------------------------------

  const changeStatus = useCallback(
    async (appointment, status, reason) => {
      try {
        await appointmentsApi.setStatus(appointment.id, { status, ...(reason ? { reason } : {}) });
        message.success('Cita actualizada');
        reload();
        return true;
      } catch (err) {
        message.error(getErrorMessage(err, 'No se pudo cambiar el estado de la cita'));
        // 409 = el estado cambió en otro dispositivo: se vuelve a consultar.
        if (err.response?.status === 409) reload();
        return false;
      }
    },
    [message, reload]
  );

  const confirmAppointment = (appointment) =>
    modal.confirm({
      title: 'Confirmar la cita',
      content: `${appointment.client.name} · ${appointment.startAt.slice(11, 16)} con ${appointment.barber.name}`,
      okText: 'Confirmar',
      cancelText: 'Volver',
      onOk: () => changeStatus(appointment, 'confirmed'),
    });

  const handleMenu = (key, appointment) => {
    if (key === 'reschedule') {
      setRescheduleTarget(appointment);
    } else if (key === 'cancel') {
      setCancelTarget(appointment);
    } else if (key === 'no_show') {
      modal.confirm({
        title: 'Marcar como "no asistió"',
        content: `${appointment.client.name} no llegó a su cita de las ${appointment.startAt.slice(11, 16)}. El horario quedará libre y no se puede deshacer.`,
        okText: 'Marcar',
        cancelText: 'Volver',
        okButtonProps: { danger: true },
        onOk: () => changeStatus(appointment, 'no_show'),
      });
    } else if (key === 'completed') {
      modal.confirm({
        title: 'Completar sin cobrar',
        content:
          'La cita se marcará como completada SIN registrar ninguna venta (cortesía). Si el cliente va a pagar, usa "Cobrar": ahí la cita se completa sola.',
        okText: 'Completar sin cobrar',
        cancelText: 'Volver',
        onOk: () => changeStatus(appointment, 'completed'),
      });
    }
  };

  const submitCancel = async (reason) => {
    const ok = await changeStatus(cancelTarget, 'cancelled', reason);
    if (ok) setCancelTarget(null);
    return ok;
  };

  // --- Tabla ---------------------------------------------------------------------------

  const columns = useMemo(
    () => [
      {
        title: 'Hora',
        dataIndex: 'startAt',
        render: (_, row) => (
          <Text strong>
            {row.startAt.slice(11, 16)} – {row.endAt.slice(11, 16)}
          </Text>
        ),
      },
      {
        title: 'Cliente',
        render: (_, row) => (
          <div>
            <Text strong>{row.client.name}</Text>
            <br />
            <Text type="secondary" className="text-xs">
              {row.client.phone}
            </Text>
          </div>
        ),
      },
      { title: 'Barbero', render: (_, row) => row.barber.name },
      {
        title: 'Servicios',
        render: (_, row) => (
          <div>
            {row.services.map((service) => service.name).join(', ')}
            <br />
            <Text type="secondary" className="text-xs">
              {row.durationMinutes} min
              {row.totalPrice !== undefined ? ` · ${formatMoney(row.totalPrice)}` : ''}
            </Text>
            {row.notes && (
              <>
                <br />
                <Text type="secondary" className="text-xs">
                  {row.notes}
                </Text>
              </>
            )}
          </div>
        ),
      },
      {
        title: 'Estado',
        render: (_, row) => {
          const info = APPOINTMENT_STATUS[row.status];
          return (
            <div>
              <Tag color={info.color} className="mr-0">
                {info.label}
              </Tag>
              {row.cancelReason && (
                <>
                  <br />
                  <Text type="secondary" className="text-xs">
                    {row.cancelReason}
                  </Text>
                </>
              )}
            </div>
          );
        },
      },
      ...(canManage
        ? [
            {
              title: '',
              align: 'right',
              render: (_, row) => {
                if (!isOpenStatus(row.status)) return null;

                // Solo una pista visual: el servidor es quien decide si "ya empezó".
                const started = row.startAt <= now;
                const items = [
                  { key: 'reschedule', label: 'Reprogramar' },
                  { key: 'no_show', label: 'Marcar como no asistió', disabled: !started },
                  { key: 'completed', label: 'Completar sin cobrar (cortesía)', disabled: !started },
                  { type: 'divider' },
                  { key: 'cancel', label: 'Cancelar cita', danger: true },
                ];

                return (
                  <div className="flex items-center justify-end gap-2">
                    {row.status === 'pending' && (
                      <Button size="small" onClick={() => confirmAppointment(row)}>
                        Confirmar
                      </Button>
                    )}
                    {row.startAt.slice(0, 10) <= today && (
                      <Button
                        size="small"
                        type="primary"
                        onClick={() => navigate('/pos', { state: { appointmentId: row.id } })}
                      >
                        Cobrar
                      </Button>
                    )}
                    <Dropdown
                      menu={{ items, onClick: ({ key }) => handleMenu(key, row) }}
                      trigger={['click']}
                      placement="bottomRight"
                    >
                      <Button size="small">
                        Más <DownOutlined />
                      </Button>
                    </Dropdown>
                  </div>
                );
              },
            },
          ]
        : []),
    ],
    // confirmAppointment y handleMenu solo dependen de funciones estables de antd y del estado de la página.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canManage, now, today]
  );

  const openCount = state.items.filter((item) => isOpenStatus(item.status)).length;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Title level={3} className="mb-0">
            Agenda
          </Title>
          <Text type="secondary">
            {formatDayLong(date)}
            {date === today ? ' (hoy)' : ''} · {state.total} cita(s), {openCount} por atender
          </Text>
        </div>

        {canManage && (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setFormOpen(true)}>
            Nueva cita
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button icon={<LeftOutlined />} aria-label="Día anterior" onClick={() => setDate(shiftDay(date, -1))} />
        <DatePicker
          allowClear={false}
          value={dayjs(date)}
          format="DD/MM/YYYY"
          onChange={(picked) => picked && setDate(picked.format('YYYY-MM-DD'))}
        />
        <Button icon={<RightOutlined />} aria-label="Día siguiente" onClick={() => setDate(shiftDay(date, 1))} />
        <Button disabled={date === today} onClick={() => setDate(today)}>
          Hoy
        </Button>

        {canManage && catalog && (
          <Select
            allowClear
            placeholder="Todos los barberos"
            value={barberFilter ?? undefined}
            options={catalog.barbers.map((barber) => ({ value: barber.id, label: barber.name }))}
            onChange={(value) => setBarberFilter(value ?? null)}
            style={{ minWidth: 180 }}
          />
        )}
        <Select
          allowClear
          placeholder="Pendientes y confirmadas"
          value={statusFilter ?? undefined}
          options={STATUS_FILTER_OPTIONS}
          onChange={(value) => setStatusFilter(value ?? null)}
          style={{ minWidth: 160 }}
        />
        <Button icon={<ReloadOutlined />} onClick={reload}>
          Actualizar
        </Button>
      </div>

      {state.error && <Alert type="error" showIcon title={state.error} />}
      {state.total > state.items.length && (
        <Alert type="info" showIcon title={`Se muestran ${state.items.length} de ${state.total} citas. Usa los filtros para ver el resto.`} />
      )}

      <Table
        rowKey="id"
        loading={state.loading}
        dataSource={state.items}
        columns={columns}
        pagination={false}
        scroll={{ x: 'max-content' }}
        locale={{ emptyText: 'No hay citas este día' }}
      />

      <AppointmentFormModal
        open={formOpen}
        catalog={catalog}
        defaultDate={date < today ? today : date}
        defaultBarberId={barberFilter}
        onCancel={() => setFormOpen(false)}
        onCreated={(startAt) => {
          setFormOpen(false);
          // Se muestra el día de la cita nueva, sin filtros que la escondan.
          setDate(startAt.slice(0, 10));
          setBarberFilter(null);
          setStatusFilter(null);
          reload();
        }}
      />

      <RescheduleModal
        appointment={rescheduleTarget}
        catalog={catalog}
        onCancel={() => setRescheduleTarget(null)}
        onDone={(startAt) => {
          setRescheduleTarget(null);
          setDate(startAt.slice(0, 10));
          reload();
        }}
      />

      <CancelModal appointment={cancelTarget} onConfirm={submitCancel} onClose={() => setCancelTarget(null)} />
    </div>
  );
}