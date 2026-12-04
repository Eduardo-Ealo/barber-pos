import { useEffect, useState } from 'react';
import { App, Table, Tag, Typography } from 'antd';
import { cashApi } from '../../api/cash.api';
import { getErrorMessage } from '../../utils/errors';
import { formatDateTime, formatMoney } from '../../utils/format';

const { Text } = Typography;
const PAGE_SIZE = 10;

const columns = [
  { title: 'Fecha', dataIndex: 'createdAt', render: (value) => formatDateTime(value) },
  {
    title: 'Tipo',
    dataIndex: 'type',
    render: (type) =>
      type === 'income' ? <Tag color="green">Ingreso</Tag> : <Tag color="red">Egreso</Tag>,
  },
  { title: 'Concepto', dataIndex: 'concept' },
  {
    title: 'Monto',
    dataIndex: 'amount',
    align: 'right',
    render: (amount, row) => (
      <Text type={row.type === 'income' ? 'success' : 'danger'}>
        {row.type === 'income' ? '+' : '−'}
        {formatMoney(amount)}
      </Text>
    ),
  },
  { title: 'Registrado por', dataIndex: 'userName' },
];

/**
 * Sin `registerId` muestra los movimientos de la caja ABIERTA (pantalla Caja); con `registerId`,
 * los de esa caja (historial, solo administrador). `refreshKey` sube cuando hay que volver a consultar.
 */
export default function MovementsTable({ refreshKey, registerId }) {
  const { message } = App.useApp();
  const [page, setPage] = useState(1);
  const [state, setState] = useState({ items: [], total: 0, loading: true });

  useEffect(() => {
    let cancelled = false; // evita pintar una respuesta vieja si ya se pidió otra página

    setState((prev) => ({ ...prev, loading: true }));

    const params = { page, limit: PAGE_SIZE };
    const request = registerId ? cashApi.registerMovements(registerId, params) : cashApi.movements(params);

    request
      .then((res) => {
        if (!cancelled) setState({ items: res.data, total: res.meta.total, loading: false });
      })
      .catch((error) => {
        if (cancelled) return;
        setState((prev) => ({ ...prev, loading: false }));
        message.error(getErrorMessage(error, 'No se pudieron cargar los movimientos'));
      });

    return () => {
      cancelled = true;
    };
  }, [page, refreshKey, registerId, message]);

  return (
    <Table
      rowKey="id"
      size="middle"
      loading={state.loading}
      dataSource={state.items}
      columns={columns}
      scroll={{ x: 'max-content' }}
      locale={{ emptyText: 'No hay ingresos ni egresos registrados' }}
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