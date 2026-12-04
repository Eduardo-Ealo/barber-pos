import { useCallback, useEffect, useState } from 'react';
import { Alert, App, Button, Input, Segmented, Select, Switch, Table, Tag, Typography } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { productsApi } from '../../api/products.api';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { getErrorMessage } from '../../utils/errors';
import { formatMoney } from '../../utils/format';
import ProductFormModal from './ProductFormModal';
import StockModal from './StockModal';

const { Text } = Typography;
const PAGE_SIZE = 20;

const STATUS_OPTIONS = [
  { value: 'active', label: 'Activos' },
  { value: 'inactive', label: 'Inactivos' },
  { value: 'all', label: 'Todos' },
];

/** canManage = administrador. onChanged() avisa a la página para refrescar los contadores de las categorías. */
export default function ProductList({ categories, canManage, refreshKey, onChanged }) {
  const { message, modal } = App.useApp();

  const [searchText, setSearchText] = useState('');
  const search = useDebouncedValue(searchText.trim(), 400);
  const [categoryId, setCategoryId] = useState(null);
  const [status, setStatus] = useState('active');
  const [lowOnly, setLowOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({ loading: true, error: null, items: [], total: 0 });

  const [formState, setFormState] = useState({ open: false, product: null });
  const [stockId, setStockId] = useState(null);

  const reload = useCallback(() => setVersion((current) => current + 1), []);

  useEffect(() => {
    let cancelled = false; // evita pintar una respuesta vieja si ya se pidió otra búsqueda o página

    setState((prev) => ({ ...prev, loading: true }));
    productsApi
      .list({
        page,
        limit: PAGE_SIZE,
        search: search || undefined,
        categoryId: categoryId ?? undefined,
        isActive: status === 'all' ? undefined : status === 'active',
        lowStock: lowOnly ? true : undefined, // el servidor solo admite lowStock=true
      })
      .then((res) => {
        if (!cancelled) setState({ loading: false, error: null, items: res.data, total: res.meta.total });
      })
      .catch((err) => {
        if (!cancelled) {
          setState((prev) => ({
            ...prev,
            loading: false,
            error: getErrorMessage(err, 'No se pudieron cargar los productos'),
          }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [page, search, categoryId, status, lowOnly, version, refreshKey]);

  const toggleStatus = (product) => {
    const deactivating = product.isActive;
    modal.confirm({
      title: deactivating ? 'Desactivar producto' : 'Reactivar producto',
      content: deactivating
        ? `"${product.name}" dejará de ofrecerse en el cobro. Su stock y las ventas anteriores se conservan.`
        : `"${product.name}" volverá a ofrecerse en el cobro.`,
      okText: deactivating ? 'Desactivar' : 'Reactivar',
      cancelText: 'Volver',
      okButtonProps: { danger: deactivating },
      onOk: async () => {
        try {
          await productsApi.setStatus(product.id, !product.isActive);
          message.success(deactivating ? 'Producto desactivado' : 'Producto reactivado');
        } catch (err) {
          // Ej. "No puedes activar este producto: su categoría está desactivada..."
          message.error(getErrorMessage(err, 'No se pudo cambiar el estado del producto'));
        }
        reload();
        onChanged();
      },
    });
  };

  // El costo solo llega al administrador: la columna existe si el servidor lo envió.
  const hasCost = state.items.some((item) => item.cost !== undefined);

  const columns = [
    {
      title: 'Producto',
      dataIndex: 'name',
      render: (_, row) => (
        <div>
          <Text strong>{row.name}</Text>
          {!row.isActive && <Tag className="ml-2">Inactivo</Tag>}
          {row.sku && (
            <>
              <br />
              <Text type="secondary" className="text-xs">
                SKU {row.sku}
              </Text>
            </>
          )}
        </div>
      ),
    },
    { title: 'Categoría', dataIndex: 'categoryName', render: (value) => value ?? '—' },
    { title: 'Precio', dataIndex: 'price', align: 'right', render: (value) => formatMoney(value) },
    ...(hasCost
      ? [{ title: 'Costo', dataIndex: 'cost', align: 'right', render: (value) => formatMoney(value) }]
      : []),
    {
      title: 'Stock',
      dataIndex: 'stock',
      align: 'right',
      render: (_, row) => (
        <div>
          <Text strong>{row.stock}</Text>
          {row.stock === 0 ? (
            <Tag color="red" className="ml-2 mr-0">
              Agotado
            </Tag>
          ) : (
            row.isLowStock && (
              <Tag color="orange" className="ml-2 mr-0">
                Poco stock
              </Tag>
            )
          )}
          <br />
          <Text type="secondary" className="text-xs">
            Mínimo {row.minStock}
          </Text>
        </div>
      ),
    },
    ...(canManage
      ? [
          {
            title: '',
            align: 'right',
            render: (_, row) => (
              <div className="flex items-center justify-end gap-1">
                <Button size="small" onClick={() => setStockId(row.id)}>
                  Stock
                </Button>
                <Button size="small" onClick={() => setFormState({ open: true, product: row })}>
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
            placeholder="Buscar por nombre o SKU"
            value={searchText}
            onChange={(event) => {
              setSearchText(event.target.value);
              setPage(1);
            }}
            style={{ width: 260 }}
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
          <div className="flex items-center gap-2">
            <Switch
              checked={lowOnly}
              onChange={(checked) => {
                setLowOnly(checked);
                setPage(1);
              }}
            />
            <Text>Solo poco stock</Text>
          </div>
        </div>

        {canManage && (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setFormState({ open: true, product: null })}>
            Nuevo producto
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
        locale={{ emptyText: lowOnly ? 'No hay productos con poco stock' : 'No hay productos con esos filtros' }}
        pagination={{
          current: page,
          pageSize: PAGE_SIZE,
          total: state.total,
          showSizeChanger: false,
          hideOnSinglePage: true,
          onChange: setPage,
        }}
      />

      <ProductFormModal
        open={formState.open}
        product={formState.product}
        categories={categories.items}
        onCancel={() => setFormState((prev) => ({ ...prev, open: false }))}
        onSaved={() => {
          setFormState((prev) => ({ ...prev, open: false }));
          reload();
          onChanged();
        }}
      />

      <StockModal productId={stockId} onClose={() => setStockId(null)} onChanged={reload} />
    </div>
  );
}