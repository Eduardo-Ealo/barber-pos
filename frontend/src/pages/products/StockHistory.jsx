import { useEffect, useState } from 'react';
import { Table, Tag, Typography } from 'antd';
import { productsApi } from '../../api/products.api';
import { getErrorMessage } from '../../utils/errors';
import { formatDate } from '../../utils/format';

const { Text } = Typography;
const PAGE_SIZE = 10;

const TYPE_INFO = {
  in: { label: 'Entrada', color: 'green' },
  out: { label: 'Salida', color: 'red' },
  adjustment: { label: 'Ajuste', color: 'blue' },
  sale: { label: 'Venta', color: 'purple' },
  void: { label: 'Anulación', color: 'orange' },
};

/** Movimientos del producto, el más reciente primero. `refreshKey` sube tras cada movimiento nuevo. */
export default function StockHistory({ productId, refreshKey }) {
  const [page, setPage] = useState(1);
  const [state, setState] = useState({ loading: true, error: null, items: [], total: 0 });

  useEffect(() => {
    let cancelled = false;

    setState((prev) => ({ ...prev, loading: true }));
    productsApi
      .movements(productId, { page, limit: PAGE_SIZE })
      .then((res) => {
        if (!cancelled) setState({ loading: false, error: null, items: res.data, total: res.meta.total });
      })
      .catch((err) => {
        if (!cancelled) {
          setState((prev) => ({
            ...prev,
            loading: false,
            error: getErrorMessage(err, 'No se pudo cargar el historial'),
          }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [productId, page, refreshKey]);

  const columns = [
    // Solo el día: el servidor guarda esta fecha con el reloj de la base de datos, no con la hora de la barbería.
    { title: 'Fecha', dataIndex: 'createdAt', render: (value) => formatDate(value) },
    {
      title: 'Tipo',
      dataIndex: 'type',
      render: (type) => {
        const info = TYPE_INFO[type] ?? { label: type, color: 'default' };
        return <Tag color={info.color}>{info.label}</Tag>;
      },
    },
    {
      title: 'Cantidad',
      dataIndex: 'quantity',
      align: 'right',
      render: (value) => (
        <Text type={value > 0 ? 'success' : 'danger'}>
          {value > 0 ? '+' : ''}
          {value}
        </Text>
      ),
    },
    { title: 'Stock resultante', dataIndex: 'stockAfter', align: 'right' },
    {
      title: 'Motivo',
      render: (_, row) => row.reason ?? (row.saleId ? `Venta #${row.saleId}` : '—'),
    },
    { title: 'Registrado por', dataIndex: 'userName', render: (value) => value ?? '—' },
  ];

  return (
    <Table
      rowKey="id"
      size="small"
      loading={state.loading}
      dataSource={state.items}
      columns={columns}
      scroll={{ x: 'max-content' }}
      locale={{ emptyText: state.error ?? 'Este producto aún no tiene movimientos' }}
      pagination={{
        current: page,
        pageSize: PAGE_SIZE,
        total: state.total,
        showSizeChanger: false,
        hideOnSinglePage: true,
        onChange: setPage,
      }}
    />
  );
}