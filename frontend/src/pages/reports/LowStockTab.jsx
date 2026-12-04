import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Card, Table, Tag, Typography } from 'antd';
import { reportsApi } from '../../api/reports.api';
import ExportCsvButton from '../../components/ExportCsvButton';
import { useApiData } from '../../hooks/useApiData';
import { formatMoney } from '../../utils/format';

const { Text } = Typography;
const PAGE_SIZE = 20;

const CSV_COLUMNS = [
  { title: 'Producto', value: (row) => row.name },
  { title: 'SKU', value: (row) => row.sku },
  { title: 'Categoría', value: (row) => row.categoryName },
  { title: 'Stock', value: (row) => row.stock },
  { title: 'Stock mínimo', value: (row) => row.minStock },
  { title: 'Faltan para el mínimo', value: (row) => row.missing },
  { title: 'Precio', value: (row) => row.price },
  { title: 'Costo', value: (row) => row.cost },
];

const columns = [
  {
    title: 'Producto',
    render: (_, row) => (
      <div>
        <Text strong>{row.name}</Text>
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
  {
    title: 'Stock',
    dataIndex: 'stock',
    align: 'right',
    render: (value) =>
      value === 0 ? (
        <Tag color="red" className="mr-0">
          Agotado
        </Tag>
      ) : (
        <Text strong>{value}</Text>
      ),
  },
  { title: 'Mínimo', dataIndex: 'minStock', align: 'right' },
  {
    title: 'Estado',
    render: (_, row) => (row.missing > 0 ? `Faltan ${row.missing} para el mínimo` : 'Justo en el mínimo'),
  },
  { title: 'Precio', dataIndex: 'price', align: 'right', render: (value) => formatMoney(value) },
  { title: 'Costo', dataIndex: 'cost', align: 'right', render: (value) => formatMoney(value) },
];

/** El stock es de AHORA: este reporte no depende del filtro de fechas. */
export default function LowStockTab() {
  const [page, setPage] = useState(1);

  const report = useApiData(
    () => reportsApi.lowStock({ page, limit: PAGE_SIZE }),
    [page],
    { errorMessage: 'No se pudo cargar el reporte de poco stock' }
  );

  const items = report.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Text type="secondary">
          Productos activos con stock igual o menor a su mínimo. Para reponer, registra una entrada en{' '}
          <Link to="/products">Productos</Link>.
        </Text>
        <ExportCsvButton filename="productos-poco-stock.csv" columns={CSV_COLUMNS} rows={items} />
      </div>

      {report.error && <Alert type="error" showIcon title={report.error} />}

      <Card size="small">
        <Table
          rowKey="id"
          size="small"
          loading={report.loading}
          dataSource={items}
          columns={columns}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: 'Todo el inventario está por encima de su mínimo' }}
          pagination={{
            current: page,
            pageSize: PAGE_SIZE,
            total: report.meta?.total ?? 0,
            showSizeChanger: false,
            hideOnSinglePage: true,
            onChange: setPage,
          }}
        />
      </Card>
    </div>
  );
}