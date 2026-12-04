import { useCallback, useEffect, useState } from 'react';
import { Alert, App, Button, Dropdown, Input, Segmented, Select, Table, Tag, Typography } from 'antd';
import { DownOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { usersApi } from '../../api/users.api';
import { useAuth } from '../../hooks/useAuth';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { getErrorMessage } from '../../utils/errors';
import { formatDate } from '../../utils/format';
import { ROLES, ROLE_COLORS, ROLE_LABELS } from '../../utils/roles';
import BarberProfileModal from './BarberProfileModal';
import ResetPasswordModal from './ResetPasswordModal';
import UserFormModal from './UserFormModal';

const { Title, Text } = Typography;
const PAGE_SIZE = 20;

const STATUS_OPTIONS = [
  { value: 'active', label: 'Activos' },
  { value: 'inactive', label: 'Inactivos' },
  { value: 'all', label: 'Todos' },
];

const ROLE_OPTIONS = [ROLES.ADMIN, ROLES.CASHIER, ROLES.BARBER].map((role) => ({
  value: role,
  label: ROLE_LABELS[role],
}));

// Administradores y cajeros activos que todavía no atienden clientes pueden tener ficha de barbero.
const canAddBarberProfile = (row) => row.isActive && !row.barberId && row.role !== ROLES.BARBER;

export default function UsersPage() {
  const { message, modal } = App.useApp();
  const { user: me } = useAuth();

  const [searchText, setSearchText] = useState('');
  const search = useDebouncedValue(searchText.trim(), 400);
  const [role, setRole] = useState(null);
  const [status, setStatus] = useState('active');
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({ loading: true, error: null, items: [], total: 0 });

  const [formState, setFormState] = useState({ open: false, user: null });
  const [resetTarget, setResetTarget] = useState(null);
  const [profileTarget, setProfileTarget] = useState(null);

  const reload = useCallback(() => setVersion((current) => current + 1), []);

  useEffect(() => {
    let cancelled = false; // evita pintar una respuesta vieja si ya se pidió otra búsqueda o página

    setState((prev) => ({ ...prev, loading: true }));
    usersApi
      .list({
        page,
        limit: PAGE_SIZE,
        search: search || undefined,
        role: role ?? undefined,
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
            error: getErrorMessage(err, 'No se pudieron cargar los usuarios'),
          }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [page, search, role, status, version]);

  const toggleStatus = (target) => {
    const deactivating = target.isActive;
    modal.confirm({
      title: deactivating ? 'Desactivar usuario' : 'Reactivar usuario',
      content: deactivating
        ? `${target.name} no podrá iniciar sesión y, si tiene la sesión abierta, dejará de funcionar en su próxima acción. Su historial se conserva.${target.barberId ? ' También dejará de aparecer como barbero en la agenda, la cola y el cobro.' : ''}`
        : `${target.name} podrá volver a iniciar sesión.${target.barberId ? ' También volverá a aparecer como barbero.' : ''}`,
      okText: deactivating ? 'Desactivar' : 'Reactivar',
      cancelText: 'Volver',
      okButtonProps: { danger: deactivating },
      onOk: async () => {
        try {
          await usersApi.setStatus(target.id, !target.isActive);
          message.success(deactivating ? 'Usuario desactivado' : 'Usuario reactivado');
        } catch (err) {
          message.error(getErrorMessage(err, 'No se pudo cambiar el estado del usuario'));
        }
        reload();
      },
    });
  };

  const handleMenu = (key, row) => {
    if (key === 'password') setResetTarget(row);
    else if (key === 'profile') setProfileTarget(row);
    else if (key === 'status') toggleStatus(row);
  };

  const menuItems = (row) => [
    { key: 'password', label: 'Restablecer contraseña' },
    ...(canAddBarberProfile(row) ? [{ key: 'profile', label: 'Agregar ficha de barbero' }] : []),
    { type: 'divider' },
    {
      key: 'status',
      label: row.id === me.id ? 'Desactivar (no es posible con tu propia cuenta)' : row.isActive ? 'Desactivar' : 'Reactivar',
      danger: row.isActive,
      disabled: row.id === me.id,
    },
  ];

  const columns = [
    {
      title: 'Usuario',
      dataIndex: 'name',
      render: (_, row) => (
        <div className="flex flex-wrap items-center gap-1">
          <Text strong>{row.name}</Text>
          {row.id === me.id && <Tag color="gold">Tú</Tag>}
          {row.barberId && row.role !== ROLES.BARBER && <Tag color="orange">También atiende</Tag>}
          {!row.isActive && <Tag>Inactivo</Tag>}
        </div>
      ),
    },
    { title: 'Correo', dataIndex: 'email', responsive: ['md'] },
    {
      title: 'Rol',
      dataIndex: 'role',
      render: (value) => <Tag color={ROLE_COLORS[value]}>{ROLE_LABELS[value]}</Tag>,
    },
    {
      title: 'Último acceso',
      dataIndex: 'lastLoginAt',
      responsive: ['lg'],
      // Solo el día: el servidor guarda esta fecha con el reloj de la base de datos, no con la hora de la barbería.
      render: (value) => (value ? formatDate(value) : 'Nunca'),
    },
    {
      title: '',
      align: 'right',
      render: (_, row) => (
        <div className="flex items-center justify-end gap-1">
          <Button size="small" onClick={() => setFormState({ open: true, user: row })}>
            Editar
          </Button>
          <Dropdown
            menu={{ items: menuItems(row), onClick: ({ key }) => handleMenu(key, row) }}
            trigger={['click']}
            placement="bottomRight"
          >
            <Button size="small">
              Más <DownOutlined />
            </Button>
          </Dropdown>
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Title level={3} className="mb-0">
            Usuarios
          </Title>
          <Text type="secondary">{state.total} usuario(s)</Text>
        </div>

        <Button type="primary" icon={<PlusOutlined />} onClick={() => setFormState({ open: true, user: null })}>
          Nuevo usuario
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Buscar por nombre o correo"
          value={searchText}
          onChange={(event) => {
            setSearchText(event.target.value);
            setPage(1);
          }}
          style={{ maxWidth: 320 }}
        />
        <Select
          allowClear
          placeholder="Todos los roles"
          value={role ?? undefined}
          options={ROLE_OPTIONS}
          onChange={(value) => {
            setRole(value ?? null);
            setPage(1);
          }}
          style={{ minWidth: 170 }}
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
        locale={{ emptyText: search ? 'No se encontraron usuarios con esa búsqueda' : 'No hay usuarios con esos filtros' }}
        pagination={{
          current: page,
          pageSize: PAGE_SIZE,
          total: state.total,
          showSizeChanger: false,
          hideOnSinglePage: true,
          onChange: setPage,
        }}
      />

      <UserFormModal
        open={formState.open}
        user={formState.user}
        isSelf={formState.user?.id === me.id}
        onCancel={() => setFormState((prev) => ({ ...prev, open: false }))}
        onSaved={() => {
          setFormState((prev) => ({ ...prev, open: false }));
          reload();
        }}
      />

      <ResetPasswordModal user={resetTarget} onCancel={() => setResetTarget(null)} onDone={() => setResetTarget(null)} />

      <BarberProfileModal
        user={profileTarget}
        onCancel={() => setProfileTarget(null)}
        onDone={() => {
          setProfileTarget(null);
          reload();
        }}
      />
    </div>
  );
}