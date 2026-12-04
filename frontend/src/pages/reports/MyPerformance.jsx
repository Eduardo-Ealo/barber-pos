import { Alert, Typography } from 'antd';
import { reportsApi } from '../../api/reports.api';
import { useApiData } from '../../hooks/useApiData';
import PerformanceCards from './PerformanceCards';

const { Text } = Typography;

/** Vista del barbero: el servidor le entrega solo SU fila, aunque pida otra, y sin ingresos. */
export default function MyPerformance({ range }) {
  const report = useApiData(
    () => reportsApi.barbers({ from: range.from, to: range.to }),
    [range.from, range.to],
    { errorMessage: 'No se pudo cargar tu rendimiento' }
  );

  const row = report.data?.[0];

  return (
    <div className="flex flex-col gap-4">
      {report.error && <Alert type="error" showIcon title={report.error} />}

      <PerformanceCards row={row} loading={report.loading && !row} />

      <Text type="secondary" className="text-xs">
        Cuenta solo las ventas completadas (las anuladas no suman). La comisión usa el porcentaje que tenías al
        momento de cada venta.
      </Text>
    </div>
  );
}