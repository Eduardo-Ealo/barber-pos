import { useEffect, useState } from 'react';
import { Table } from 'antd';
import { clientsApi } from '../../api/clients.api';
import { getErrorMessage } from '../../utils/errors';
import { formatDateTime, formatMoney } from '../../utils/format';

const PAGE_SIZE = 10;

/** Servicios que le han hecho al cliente. El barbero los recibe SIN precios (lo decide el servidor). */
export default function ClientHistory({ clientId }) {
  const [page, setPage] = useState(1);
  const [state, setState] = useState({ loading: true, error: null, items: [], total: 0 });

  useEffect(() => {
    let cancelled = false;

    setState((prev) => ({ ...prev, loading: true }));
    clientsApi
      .history(clientId, { page, limit: PAGE_SIZE })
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
  }, [clientId, page]);

  const hasPrices = state.items.some((item) => item.lineTotal !== undefined);

  const columns = [
    { title: 'Fecha', dataIndex: 'date', render: (value) => formatDateTime(value) },
    { title: 'Servicio', dataIndex: 'service' },
    { title: 'Barbero', dataIndex: 'barberName', render: (value) => value ?? '—' },
    { title: 'Cant.', dataIndex: 'quantity', align: 'right' },
    ...(hasPrices
      ? [{ title: 'Valor', dataIndex: 'lineTotal', align: 'right', render: (value) => formatMoney(value) }]
      : []),
  ];

  return (
    <Table
      rowKey={(_, index) => index}
      size="small"
      loading={state.loading}
      dataSource={state.items}
      columns={columns}
      scroll={{ x: 'max-content' }}
      locale={{ emptyText: state.error ?? 'Este cliente aún no tiene servicios cobrados' }}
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