import { Card, Statistic, Typography } from 'antd';

const { Text } = Typography;

/** Tarjeta con una cifra. `loading` muestra un esqueleto mientras llega el dato. */
export default function StatCard({ title, value, hint, loading = false }) {
  return (
    <Card size="small" className="h-full">
      <Statistic title={title} value={value ?? '—'} loading={loading} />
      {hint && !loading && (
        <Text type="secondary" className="text-xs">
          {hint}
        </Text>
      )}
    </Card>
  );
}