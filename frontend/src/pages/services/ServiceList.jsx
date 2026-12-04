import { useCallback, useEffect, useState } from 'react';
import { Alert, App, Button, Input, Segmented, Select, Table, Tag, Typography } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { servicesApi } from '../../api/services.api';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { formatDuration } from '../../utils/dates';
import { getErrorMessage } from '../../utils/errors';
import { formatMoney } from '../../utils/format';
import ServiceFormModal from './ServiceFormModal';

const { Text } = Typography;
const PAGE_SIZE = 20;

const STATUS_OPTIONS = [
  { value: 'active', label: 'Activos' },
  { value: 'inactive', label: 'Inactivos' },
  { value: 'all', label: 'Todos' },
];

/**
 * canManage = administrador. refreshKey sube cuando cambian las categorías (renombrar...).
 * onChanged() avisa a la página que algo cambió, para refrescar los contadores de las categorías.
 */
export default function ServiceList({ categories, canManage, refreshKey, onChanged }) {
  const { message, modal } = App.useApp();

  const [searchText, setSearchText] = useState('');
  const search = useDebouncedValue(searchText.trim(), 400);
  const [categoryId, setCategoryId] = useState(null);
  const [status, setStatus] = useState('active');
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({ loading: true, error: null, items: [], total: 0 });
  const [formState, setFormState] = useState({ open: false, service: null });

  const reload = useCallback(() => setVersion((current) => current + 1), []);

  useEffect(() => {
    let cancelled = false;

    setState((prev) => ({ ...prev, loading: true }));
    servicesApi
      .list({
        page,
        limit: PAGE_SIZE,
        search: search || undefined,
        categoryId: categoryId ?? undefined,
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
            error: getErrorMessage(err, 'No se pudieron cargar los servicios'),
          }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [page, search, categoryId, status, version, refreshKey]);

  const toggleStatus = (service) => {
    const deactivating = service.isActive;
    modal.confirm({
      title: deactivating ? 'Desactivar servicio' : 'Reactivar servicio',
      content: deactivating
        ? `"${service.name}" dejará de ofrecerse en el cobro y la agenda. Las ventas y citas anteriores no cambian.`
        : `"${service.name}" volverá a ofrecerse en el cobro y la agenda.`,
      okText: deactivating ? 'Desactivar' : 'Reactivar',
      cancelText: 'Volver',
      okButtonProps: { danger: deactivating },
      onOk: async () => {
        try {
          await servicesApi.setStatus(service.id, !service.isActive);
          message.success(deactivating ? 'Servicio desactivado' : 'Servicio reactivado');
        } catch (err) {
          // Ej. "No puedes activar este servicio: su categoría está desactivada..."
          message.error(getErrorMessage(err, 'No se pudo cambiar el estado del servicio'));
        }
        reload();
        onChanged();
      },
    });
  };

  // El barbero no recibe precios: la columna solo aparece si el servidor los envió.
  const hasPrices = state.items.some((item) => item.price !== undefined);

  const columns = [
    {
      title: 'Servicio',
      dataIndex: 'name',
      render: (_, row) => (
        <div>
          <Text strong>{row.name}</Text>
          {!row.isActive && <Tag className="ml-2">Inactivo</Tag>}
          {row.description && (
            <>
              <br />
              <Text type="secondary" className="text-xs">
                {row.description}
              </Text>
            </>
          )}
        </div>
      ),
    },
    { title: 'Categoría', dataIndex: 'categoryName', render: (value) => value ?? '—' },
    { title: 'Duración', dataIndex: 'durationMinutes', render: (value) => formatDuration(value) },
    ...(hasPrices
      ? [{ title: 'Precio', dataIndex: 'price', align: 'right', render: (value) => formatMoney(value) }]
      : []),
    ...(canManage
      ? [
          {
            title: '',
            align: 'right',
            render: (_, row) => (
              <div className="flex items-center justify-end gap-1">
                <Button size="small" onClick={() => setFormState({ open: true, service: row })}>
                  Editar
                </Button>
                <Button size="small" type="text" danger={row.isActive} onClick={() => toggleStatus(row)}>
                  {row.isActive ? 'Desactivar' : 'Reactivar'}
                </Button>
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Buscar servicio"
            value={searchText}
            onChange={(event) => {
              setSearchText(event.target.value);
              setPage(1);
            }}
            style={{ width: 240 }}
          />
          <Select
            allowClear
            placeholder="Todas las categorías"
            value={categoryId ?? undefined}
            options={categories.items.map((category) => ({
              value: category.id,
              label: category.isActive ? category.name : `${category.name} (inactiva)`,
            }))}
            onChange={(value) => {
              setCategoryId(value ?? null);
              setPage(1);
            }}
            style={{ minWidth: 200 }}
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

        {canManage && (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setFormState({ open: true, service: null })}>
            Nuevo servicio
          </Button>
        )}
      </div>

      {state.error && <Alert type="error" showIcon title={state.error} />}

      <Table
        rowKey="id"
        loading={state.loading}
        dataSource={state.items}
        columns={columns}
        scroll={{ x: 'max-content' }}
        locale={{ emptyText: 'No hay servicios con esos filtros' }}
        pagination={{
          current: page,
          pageSize: PAGE_SIZE,
          total: state.total,
          showSizeChanger: false,
          hideOnSinglePage: true,
          onChange: setPage,
        }}
      />

      <ServiceFormModal
        open={formState.open}
        service={formState.service}
        categories={categories.items}
        onCancel={() => setFormState((prev) => ({ ...prev, open: false }))}
        onSaved={() => {
          setFormState((prev) => ({ ...prev, open: false }));
          reload();
          onChanged();
        }}
      />
    </div>
  );
}