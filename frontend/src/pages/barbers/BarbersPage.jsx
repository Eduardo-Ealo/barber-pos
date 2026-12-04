import { useCallback, useEffect, useState } from 'react';
import { Alert, App, Button, Input, Segmented, Table, Tag, Typography } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { barbersApi } from '../../api/barbers.api';
import { useAuth } from '../../hooks/useAuth';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { getErrorMessage } from '../../utils/errors';
import { formatPhone } from '../../utils/format';
import { ROLES } from '../../utils/roles';
import BarberDetailModal from './BarberDetailModal';
import BarberFormModal from './BarberFormModal';
import BarberStatusButton from './BarberStatusButton';

const { Title, Text } = Typography;
const PAGE_SIZE = 20;

const STATUS_OPTIONS = [
  { value: 'active', label: 'Activos' },
  { value: 'inactive', label: 'Inactivos' },
  { value: 'all', label: 'Todos' },
];

export default function BarbersPage() {
  const { message, modal } = App.useApp();
  const { user } = useAuth();

  // El servidor es quien decide: solo el administrador escribe; los demás consultan.
  const canManage = user.role === ROLES.ADMIN;

  const [searchText, setSearchText] = useState('');
  const search = useDebouncedValue(searchText.trim(), 400);
  const [status, setStatus] = useState('active');
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({ loading: true, error: null, items: [], total: 0 });

  const [formState, setFormState] = useState({ open: false, barber: null });
  const [detailId, setDetailId] = useState(null);

  const reload = useCallback(() => setVersion((current) => current + 1), []);

  useEffect(() => {
    let cancelled = false; // evita pintar una respuesta vieja si ya se pidió otra búsqueda o página

    setState((prev) => ({ ...prev, loading: true }));
    barbersApi
      .list({
        page,
        limit: PAGE_SIZE,
        search: search || undefined,
        isActive: status === 'all' ? undefined : status === 'active',
      })
      .then((res) => {
        if (!cancelled) setState({ loading: false, error: null, items: res.data, total: res.meta.total });
      })
      .catch((err) => {
        if (!cancelled) {
          setState((prev) => ({
            ...prev,
            loading: false,
            error: getErrorMessage(err, 'No se pudieron cargar los barberos'),
          }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [page, search, status, version]);

  const toggleStatus = (barber) => {
    const deactivating = barber.isActive;
    modal.confirm({
      title: deactivating ? 'Desactivar barbero' : 'Reactivar barbero',
      content: deactivating
        ? `${barber.name} dejará de aparecer al agendar, en la cola y al cobrar. Sus citas ya agendadas NO se cancelan: reprográmalas a otro barbero desde la Agenda.`
        : `${barber.name} volverá a aparecer al agendar, en la cola y al cobrar.`,
      okText: deactivating ? 'Desactivar' : 'Reactivar',
      cancelText: 'Volver',
      okButtonProps: { danger: deactivating },
      onOk: async () => {
        try {
          await barbersApi.setStatus(barber.id, !barber.isActive);
          message.success(deactivating ? 'Barbero desactivado' : 'Barbero reactivado');
        } catch (err) {
          message.error(getErrorMessage(err, 'No se pudo cambiar el estado del barbero'));
        }
        reload(); // también refresca la ficha si está abierta
      },
    });
  };

  // La comisión solo llega al administrador y al propio barbero: la columna existe si el servidor la envió.
  const hasCommission = state.items.some((item) => item.commissionPercent !== undefined);

  const columns = [
    {
      title: 'Barbero',
      dataIndex: 'name',
      render: (_, row) => (
        <div className="flex flex-wrap items-center gap-1">
          <Text strong>{row.name}</Text>
          {row.id === user.barberId && <Tag color="gold">Tú</Tag>}
          {row.hasLogin && <Tag color="blue">Con acceso</Tag>}
          {!row.isActive && <Tag>Inactivo</Tag>}
        </div>
      ),
    },
    { title: 'Teléfono', dataIndex: 'phone', render: (value) => (value ? formatPhone(value) : '—') },
    {
      title: 'Servicios',
      dataIndex: 'servicesCount',
      align: 'right',
      render: (value) => (value === 0 ? <Tag color="orange">Ninguno</Tag> : value),
    },
    ...(hasCommission
      ? [
          {
            title: 'Comisión',
            dataIndex: 'commissionPercent',
            align: 'right',
            render: (value) => (value !== undefined ? `${value} %` : '—'),
          },
        ]
      : []),
    {
      title: '',
      align: 'right',
      render: (_, row) => (
        <div className="flex items-center justify-end gap-1" onClick={(event) => event.stopPropagation()}>
          <Button size="small" onClick={() => setDetailId(row.id)}>
            Ver
          </Button>
          {canManage && (
            <>
              <Button size="small" onClick={() => setFormState({ open: true, barber: row })}>
                Editar
              </Button>
              <BarberStatusButton barber={row} onToggle={toggleStatus} size="small" type="text" />
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Title level={3} className="mb-0">
            Barberos
          </Title>
          <Text type="secondary">{state.total} barbero(s)</Text>
        </div>

        {canManage && (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setFormState({ open: true, barber: null })}>
            Nuevo barbero
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Buscar por nombre"
          value={searchText}
          onChange={(event) => {
            setSearchText(event.target.value);
            setPage(1);
          }}
          style={{ maxWidth: 320 }}
        />
        <Segmented
          value={status}
          options={STATUS_OPTIONS}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
        />
      </div>

      {state.error && <Alert type="error" showIcon title={state.error} />}

      <Table
        rowKey="id"
        loading={state.loading}
        dataSource={state.items}
        columns={columns}
        scroll={{ x: 'max-content' }}
        locale={{ emptyText: search ? 'No se encontraron barberos con esa búsqueda' : 'Aún no hay barberos' }}
        onRow={(row) => ({ onClick: () => setDetailId(row.id), style: { cursor: 'pointer' } })}
        pagination={{
          current: page,
          pageSize: PAGE_SIZE,
          total: state.total,
          showSizeChanger: false,
          hideOnSinglePage: true,
          onChange: setPage,
        }}
      />

      <BarberDetailModal
        barberId={detailId}
        refreshKey={version}
        canManage={canManage}
        onClose={() => setDetailId(null)}
        onEdit={(barber) => setFormState({ open: true, barber })}
        onToggleStatus={toggleStatus}
        onChanged={reload}
      />

      <BarberFormModal
        open={formState.open}
        barber={formState.barber}
        onCancel={() => setFormState((prev) => ({ ...prev, open: false }))}
        onSaved={() => {
          setFormState((prev) => ({ ...prev, open: false }));
          reload();
        }}
      />
    </div>
  );
}