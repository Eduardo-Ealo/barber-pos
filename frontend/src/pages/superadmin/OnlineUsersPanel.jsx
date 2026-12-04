import { useEffect, useState } from 'react';
import { Alert, App, Avatar, Badge, Button, Card, Input, Table, Tag, Typography } from 'antd';
import { LogoutOutlined, ReloadOutlined, SearchOutlined, TeamOutlined, WifiOutlined } from '@ant-design/icons';
import { superadminApi } from '../../api/superadmin.api';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { getErrorMessage } from '../../utils/errors';
import { formatDateTime } from '../../utils/format';
import { ROLE_COLORS, ROLE_LABELS } from '../../utils/roles';

const { Text } = Typography;
const PAGE_SIZE = 20;

const getInitials = (name) =>
  String(name ?? '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase();

export default function OnlineUsersPanel() {
  const { message, modal } = App.useApp();
  const [searchText, setSearchText] = useState('');
  const search = useDebouncedValue(searchText.trim(), 350);
  const [page, setPage] = useState(1);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [terminatingUserId, setTerminatingUserId] = useState(null);
  const [state, setState] = useState({
    requestKey: '',
    loading: false,
    error: null,
    users: [],
    total: 0,
    onlineCount: null,
  });
  const requestKey = `${page}:${search}:${refreshVersion}`;
  const visibleState = state.requestKey === requestKey
    ? state
    : { ...state, loading: true, error: null };

  useEffect(() => {
    const intervalId = window.setInterval(
      () => setRefreshVersion((version) => version + 1),
      30_000
    );
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    let cancelled = false;

    superadminApi
      .onlineUsers({ page, limit: PAGE_SIZE, search: search || undefined })
      .then((response) => {
        if (cancelled) return;
        const onlineCount = response.meta.onlineCount;
        setState({
          requestKey,
          loading: false,
          error: null,
          users: response.data,
          total: response.meta.total,
          onlineCount,
        });
      })
      .catch((error) => {
        if (cancelled) return;
        setState((current) => ({
          ...current,
          requestKey,
          loading: false,
          error: getErrorMessage(error, 'No se pudieron cargar los usuarios conectados'),
          users: [],
          total: 0,
          onlineCount: null,
        }));
      });

    return () => {
      cancelled = true;
    };
  }, [page, search, refreshVersion, requestKey]);

  const columns = [
    {
      title: 'Persona',
      dataIndex: 'name',
      render: (name) => (
        <div className="flex items-center gap-3">
          <Avatar style={{ backgroundColor: '#e6fffb', color: '#0f766e' }}>
            {getInitials(name)}
          </Avatar>
          <Text strong>{name}</Text>
        </div>
      ),
    },
    {
      title: 'Rol',
      dataIndex: 'role',
      render: (role) => (
        <Tag color={ROLE_COLORS[role] ?? 'default'}>{ROLE_LABELS[role] ?? role}</Tag>
      ),
    },
    {
      title: 'Barbería',
      dataIndex: ['barbershop', 'name'],
      render: (name) => name || 'Administración global',
    },
    {
      title: 'Última señal',
      dataIndex: 'lastSeenAt',
      render: formatDateTime,
    },
    {
      title: 'Estado',
      key: 'status',
      render: () => <Badge status="success" text="En línea" />,
    },
    {
      title: 'Acciones',
      key: 'actions',
      render: (_, user) => (
        <Button
          danger
          size="small"
          icon={<LogoutOutlined />}
          loading={terminatingUserId === user.id}
          onClick={() =>
            modal.confirm({
              title: '¿Cerrar la sesión de este usuario?',
              content: `${user.name} tendrá que iniciar sesión de nuevo.`,
              okText: 'Cerrar sesión',
              cancelText: 'Cancelar',
              okButtonProps: { danger: true },
              onOk: async () => {
                setTerminatingUserId(user.id);
                try {
                  await superadminApi.terminateOnlineUser(user.id);
                  message.success(`Sesión de ${user.name} cerrada`);
                  setRefreshVersion((version) => version + 1);
                } catch (error) {
                  message.error(getErrorMessage(error, 'No se pudo cerrar la sesión'));
                  throw error;
                } finally {
                  setTerminatingUserId(null);
                }
              },
            })
          }
        >
          Cerrar sesión
        </Button>
      ),
    },
  ];

  return (
    <Card className="rounded-2xl border-slate-100 shadow-none" styles={{ body: { padding: 20 } }}>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <Text strong className="block text-base">Personas conectadas</Text>
          <Text type="secondary">
            Una fila por cuenta. La actividad se actualiza cada 30 segundos y cuenta como en línea
            durante 2 minutos.
          </Text>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-2.5 text-emerald-800">
          <WifiOutlined />
          <Text strong className="!text-emerald-800">
            {visibleState.onlineCount ?? '—'} en línea
          </Text>
        </div>
      </div>

      <Alert
        type="info"
        showIcon
        icon={<TeamOutlined />}
        title="Vista global de presencia"
        description="Se agrupan las sesiones de una misma cuenta y se muestran únicamente usuarios activos. Puedes cerrar la sesión de cualquier persona conectada."
        className="mb-4"
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Buscar por persona, barbería o rol"
          value={searchText}
          onChange={(event) => {
            setSearchText(event.target.value);
            setPage(1);
          }}
          className="w-full sm:max-w-md"
        />
        <Button
          icon={<ReloadOutlined />}
          loading={visibleState.loading}
          onClick={() => setRefreshVersion((version) => version + 1)}
        >
          Actualizar
        </Button>
      </div>

      {visibleState.error && (
        <Alert type="error" showIcon title={visibleState.error} className="mb-4" />
      )}

      <Table
        rowKey="id"
        size="middle"
        rowClassName={(_, index) => (index % 2 ? 'bg-slate-50/60' : '')}
        loading={visibleState.loading}
        columns={columns}
        dataSource={visibleState.users}
        pagination={{
          current: page,
          pageSize: PAGE_SIZE,
          total: visibleState.total,
          showSizeChanger: false,
          onChange: setPage,
        }}
        scroll={{ x: 900 }}
      />
    </Card>
  );
}
