import { useCallback, useEffect, useState } from 'react';
import { Alert, App, Button, Input, Segmented, Table, Tag, Typography } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { clientsApi } from '../../api/clients.api';
import { useAuth } from '../../hooks/useAuth';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { getErrorMessage } from '../../utils/errors';
import { formatPhone } from '../../utils/format';
import { ROLES } from '../../utils/roles';
import ClientDetailModal from './ClientDetailModal';
import ClientFormModal from './ClientFormModal';

const { Title, Text } = Typography;
const PAGE_SIZE = 20;

const STATUS_OPTIONS = [
  { value: 'active', label: 'Activos' },
  { value: 'inactive', label: 'Inactivos' },
  { value: 'all', label: 'Todos' },
];

export default function ClientsPage() {
  const { message, modal } = App.useApp();
  const { user } = useAuth();

  // El servidor es quien decide: el barbero lee y escribe notas, pero no crea ni edita clientes.
  const canWrite = user.role !== ROLES.BARBER;
  const isAdmin = user.role === ROLES.ADMIN;

  const [searchText, setSearchText] = useState('');
  const search = useDebouncedValue(searchText.trim(), 400);
  const [status, setStatus] = useState('active');
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({ loading: true, error: null, items: [], total: 0 });

  // El cliente se conserva aunque el modal se esté cerrando, para que el título no parpadee.
  const [formState, setFormState] = useState({ open: false, client: null });
  const [detailId, setDetailId] = useState(null);

  const reload = useCallback(() => setVersion((current) => current + 1), []);

  useEffect(() => {
    let cancelled = false; // evita pintar una respuesta vieja si ya se pidió otra búsqueda o página

    setState((prev) => ({ ...prev, loading: true }));
    clientsApi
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
            error: getErrorMessage(err, 'No se pudieron cargar los clientes'),
          }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [page, search, status, version]);

  const handleSearch = (value) => {
    setSearchText(value);
    setPage(1);
  };

  const handleStatus = (value) => {
    setStatus(value);
    setPage(1);
  };

  const toggleStatus = (client) => {
    const deactivating = client.isActive;
    modal.confirm({
      title: deactivating ? 'Desactivar cliente' : 'Reactivar cliente',
      content: deactivating
        ? `${client.name} dejará de aparecer al buscar clientes en la agenda y el cobro. Su historial se conserva y puedes reactivarlo cuando quieras.`
        : `${client.name} volverá a aparecer en las búsquedas de la agenda y el cobro.`,
      okText: deactivating ? 'Desactivar' : 'Reactivar',
      cancelText: 'Volver',
      okButtonProps: { danger: deactivating },
      onOk: async () => {
        try {
          await clientsApi.setStatus(client.id, !client.isActive);
          message.success(deactivating ? 'Cliente desactivado' : 'Cliente reactivado');
        } catch (err) {
          message.error(getErrorMessage(err, 'No se pudo cambiar el estado del cliente'));
        }
        reload(); // también refresca la ficha si está abierta
      },
    });
  };

  const columns = [
    {
      title: 'Cliente',
      dataIndex: 'name',
      render: (_, row) => (
        <div>
          <Text strong>{row.name}</Text>
          {!row.isActive && <Tag className="ml-2">Inactivo</Tag>}
        </div>
      ),
    },
    { title: 'Teléfono', dataIndex: 'phone', render: (value) => formatPhone(value) },
    { title: 'Correo', dataIndex: 'email', responsive: ['md'], render: (value) => value ?? '—' },
    {
      title: 'Cumpleaños',
      dataIndex: 'birthDate',
      responsive: ['lg'],
      render: (value) => (value ? dayjs(value).format('D MMM') : '—'),
    },
    {
      title: '',
      align: 'right',
      render: (_, row) => (
        <div className="flex items-center justify-end gap-1" onClick={(event) => event.stopPropagation()}>
          <Button size="small" onClick={() => setDetailId(row.id)}>
            Ver
          </Button>
          {canWrite && (
            <Button size="small" onClick={() => setFormState({ open: true, client: row })}>
              Editar
            </Button>
          )}
          {isAdmin && (
            <Button size="small" type="text" danger={row.isActive} onClick={() => toggleStatus(row)}>
              {row.isActive ? 'Desactivar' : 'Reactivar'}
            </Button>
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
            Clientes
          </Title>
          <Text type="secondary">{state.total} cliente(s)</Text>
        </div>

        {canWrite && (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setFormState({ open: true, client: null })}>
            Nuevo cliente
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Buscar por nombre o teléfono"
          value={searchText}
          onChange={(event) => handleSearch(event.target.value)}
          style={{ maxWidth: 360 }}
        />
        <Segmented value={status} options={STATUS_OPTIONS} onChange={handleStatus} />
      </div>

      {state.error && <Alert type="error" showIcon title={state.error} />}

      <Table
        rowKey="id"
        loading={state.loading}
        dataSource={state.items}
        columns={columns}
        scroll={{ x: 'max-content' }}
        locale={{
          emptyText: search ? 'No se encontraron clientes con esa búsqueda' : 'Aún no hay clientes',
        }}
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

      <ClientDetailModal
        clientId={detailId}
        refreshKey={version}
        canWrite={canWrite}
        isAdmin={isAdmin}
        onClose={() => setDetailId(null)}
        onEdit={(client) => setFormState({ open: true, client })}
        onToggleStatus={toggleStatus}
      />

      <ClientFormModal
        open={formState.open}
        client={formState.client}
        onCancel={() => setFormState((prev) => ({ ...prev, open: false }))}
        onSaved={() => {
          setFormState((prev) => ({ ...prev, open: false }));
          reload();
        }}
      />
    </div>
  );
}