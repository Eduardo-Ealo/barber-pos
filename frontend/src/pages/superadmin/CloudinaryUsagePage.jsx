import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Card, Col, Empty, Row, Statistic, Table, Tag, Typography } from 'antd';
import {
  CloudOutlined,
  DatabaseOutlined,
  FileImageOutlined,
  ReloadOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { superadminApi } from '../../api/superadmin.api';
import { formatDateTime } from '../../utils/format';
import { getErrorMessage } from '../../utils/errors';

const { Text, Title } = Typography;

const formatBytes = (bytes = 0) => {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const unitIndex = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / (1024 ** unitIndex)).toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
};

function UsageCard({ title, value, suffix, hint, icon, loading }) {
  return (
    <Card loading={loading} className="h-full rounded-2xl border-slate-200 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Text type="secondary">{title}</Text>
          <Statistic
            value={value ?? '—'}
            suffix={value == null ? undefined : suffix}
            styles={{ content: { marginTop: 6, color: '#0f172a', fontSize: 26, fontWeight: 700 } }}
          />
          <Text type="secondary" className="mt-2 block text-xs">{hint}</Text>
        </div>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-lg text-teal-700">
          {icon}
        </span>
      </div>
    </Card>
  );
}

export default function CloudinaryUsagePage() {
  const [state, setState] = useState({ loading: true, refreshing: false, error: null, data: null });
  const loadUsage = useCallback(async () => {
    setState((current) => ({ ...current, loading: !current.data, refreshing: true, error: null }));
    try {
      const response = await superadminApi.cloudinaryUsage();
      setState({ loading: false, refreshing: false, error: null, data: response.data });
    } catch (error) {
      setState((current) => ({
        ...current,
        loading: false,
        refreshing: false,
        error: getErrorMessage(error, 'No se pudo consultar el uso de Cloudinary'),
      }));
    }
  }, []);

  useEffect(() => {
    const initialLoadId = window.setTimeout(loadUsage, 0);
    const intervalId = window.setInterval(loadUsage, 5 * 60 * 1000);
    return () => {
      window.clearTimeout(initialLoadId);
      window.clearInterval(intervalId);
    };
  }, [loadUsage]);

  const data = state.data;
  const account = data?.account;
  const columns = [
    { title: 'Barbería', dataIndex: 'barbershopName' },
    {
      title: 'Capturas',
      dataIndex: 'evidenceCount',
      align: 'right',
      render: (count) => Number(count).toLocaleString('es-CO'),
    },
    {
      title: 'Asociadas a un pago',
      dataIndex: 'attachedCount',
      align: 'right',
      render: (count) => Number(count).toLocaleString('es-CO'),
    },
    {
      title: 'Sin asociar',
      dataIndex: 'unattachedCount',
      align: 'right',
      render: (count) => Number(count).toLocaleString('es-CO'),
    },
    {
      title: 'Última captura',
      dataIndex: 'latestUploadAt',
      render: (date) => date ? formatDateTime(date) : '—',
    },
  ];

  return (
    <div className="space-y-5">
      <section className="flex flex-wrap items-start justify-between gap-4 rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-teal-950 p-5 text-white shadow-lg sm:p-7">
        <div className="max-w-2xl">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-teal-100">
            <CloudOutlined />
            Almacenamiento y evidencias
          </div>
          <Title level={2} className="!mb-2 !mt-0 !text-white">Uso de Cloudinary</Title>
          <Text className="!text-slate-300">
            Consumo total de la cuenta y capturas registradas por barbería.
          </Text>
        </div>
        <Button
          icon={<ReloadOutlined />}
          loading={state.refreshing}
          onClick={loadUsage}
          className="max-w-full"
        >
          Actualizar
        </Button>
      </section>

      {state.error && <Alert type="error" showIcon title={state.error} />}
      {data && !data.configured && (
        <Alert
          type="warning"
          showIcon
          title="Cloudinary no está configurado"
          description="El resumen por barbería muestra las capturas registradas en la base de datos. Configura las credenciales de Cloudinary para consultar el almacenamiento global."
        />
      )}
      {data?.accountError && (
        <Alert type="warning" showIcon title={data.accountError} />
      )}

      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} xl={8}>
          <UsageCard
            title="Almacenamiento total"
            value={account ? formatBytes(account.storageBytes) : null}
            hint={account?.storageLimitBytes
              ? `Límite reportado: ${formatBytes(account.storageLimitBytes)}`
              : 'Uso de la cuenta completa de Cloudinary'}
            icon={<DatabaseOutlined />}
            loading={state.loading}
          />
        </Col>
        <Col xs={24} sm={12} xl={8}>
          <UsageCard
            title="Recursos en la cuenta"
            value={account ? Number(account.resources).toLocaleString('es-CO') : null}
            suffix={account?.resourceLimit ? `de ${Number(account.resourceLimit).toLocaleString('es-CO')}` : undefined}
            hint="Imágenes y otros recursos alojados"
            icon={<FileImageOutlined />}
            loading={state.loading}
          />
        </Col>
        <Col xs={24} sm={12} xl={8}>
          <UsageCard
            title="Ancho de banda"
            value={account ? formatBytes(account.bandwidthBytes) : null}
            hint={account?.bandwidthLimitBytes
              ? `Límite reportado: ${formatBytes(account.bandwidthLimitBytes)}`
              : 'Consumo reportado por Cloudinary'}
            icon={<ThunderboltOutlined />}
            loading={state.loading}
          />
        </Col>
      </Row>

      <Card
        title="Capturas registradas por barbería"
        extra={data?.generatedAt && <Tag color="blue">Actualizado {formatDateTime(data.generatedAt)}</Tag>}
        className="rounded-2xl border-slate-200 shadow-sm"
      >
        <Text type="secondary" className="mb-4 block">
          El consumo de almacenamiento es global para la cuenta Cloudinary. La tabla desglosa las capturas conocidas por la plataforma; no atribuye bytes por barbería, porque la API de uso de la cuenta entrega el almacenamiento total compartido.
        </Text>
        <Table
          rowKey="barbershopId"
          size="middle"
          loading={state.loading}
          columns={columns}
          dataSource={data?.shops ?? []}
          pagination={{ pageSize: 10, showSizeChanger: false }}
          scroll={{ x: 760 }}
          locale={{ emptyText: <Empty description="No hay barberías con capturas registradas" /> }}
        />
      </Card>
    </div>
  );
}
