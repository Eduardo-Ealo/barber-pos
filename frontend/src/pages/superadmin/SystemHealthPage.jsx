import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  Col,
  Empty,
  Progress,
  Row,
  Select,
  Statistic,
  Table,
  Tag,
  Typography,
} from 'antd';
import {
  ApiOutlined,
  CheckCircleOutlined,
  BellOutlined,
  ClockCircleOutlined,
  CloudServerOutlined,
  DatabaseOutlined,
  ReloadOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { superadminApi } from '../../api/superadmin.api';
import { formatDateTime } from '../../utils/format';
import { getErrorMessage } from '../../utils/errors';

const { Title, Text } = Typography;

const formatBytes = (bytes = 0) => {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const unitIndex = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / (1024 ** unitIndex)).toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
};

const formatUptime = (seconds = 0) => {
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3_600);
  const minutes = Math.floor((seconds % 3_600) / 60);
  return [days && `${days} d`, hours && `${hours} h`, `${minutes} min`].filter(Boolean).join(' ');
};

const getProgress = (value) => Math.min(100, Math.max(0, Number(value) || 0));

function HistoryChart({ title, points, dataKey, color, suffix = '%', maxValue }) {
  const values = points
    .map((point, index) => ({ index, value: point[dataKey] }))
    .filter((point) => point.value != null && Number.isFinite(Number(point.value)));
  const chartMax = maxValue ?? Math.max(1, ...values.map((point) => Number(point.value))) * 1.15;
  const coordinates = values.map(({ index, value }) => {
    const x = points.length < 2 ? 10 : 10 + (index / (points.length - 1)) * 700;
    const y = 160 - (Math.min(chartMax, Number(value)) / chartMax) * 145;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const latest = values.length ? Number(values[values.length - 1].value) : null;

  return (
    <Card
      title={title}
      extra={latest == null ? '—' : `${latest.toFixed(1)}${suffix}`}
      className="h-full rounded-2xl border-slate-200 shadow-sm"
    >
      {values.length ? (
        <div className="min-w-0">
          <svg
            viewBox="0 0 720 180"
            role="img"
            aria-label={`Histórico de ${title}`}
            className="h-44 w-full overflow-visible"
            preserveAspectRatio="none"
          >
            {[15, 63, 111, 159].map((y) => (
              <line key={y} x1="10" x2="710" y1={y} y2={y} stroke="#e2e8f0" strokeDasharray="4 5" />
            ))}
            {coordinates.length > 1 && (
              <polyline
                points={coordinates.join(' ')}
                fill="none"
                stroke={color}
                strokeWidth="3"
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            )}
            {coordinates.length === 1 && (
              <circle
                cx={coordinates[0].split(',')[0]}
                cy={coordinates[0].split(',')[1]}
                r="5"
                fill={color}
              />
            )}
          </svg>
          <div className="flex justify-between gap-3 text-xs text-slate-500">
            <span>{formatDateTime(points[0]?.collectedAt)}</span>
            <span>{formatDateTime(points[points.length - 1]?.collectedAt)}</span>
          </div>
        </div>
      ) : (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Aún no hay muestras históricas" />
      )}
    </Card>
  );
}

function MetricCard({ title, value, suffix, hint, icon, loading, tone = 'text-slate-900' }) {
  return (
    <Card
      loading={loading}
      className="h-full rounded-2xl border-slate-200 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
      styles={{ body: { padding: 20 } }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Text type="secondary" className="text-sm">{title}</Text>
          <Statistic
            value={value ?? '—'}
            suffix={value === null || value === undefined ? undefined : suffix}
            styles={{ content: { marginTop: 6, color: '#0f172a', fontSize: 28, fontWeight: 700 } }}
          />
          <Text type="secondary" className="mt-2 block text-xs">{hint}</Text>
        </div>
        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-lg ${tone}`}>
          {icon}
        </div>
      </div>
    </Card>
  );
}

function ResourceLine({ label, percent, detail, loading }) {
  return (
    <div className="mb-4 last:mb-0">
      <div className="mb-1 flex items-center justify-between gap-3">
        <Text>{label}</Text>
        <Text strong>{loading ? '—' : `${percent ?? 'Midiendo'}${percent == null ? '' : '%'}`}</Text>
      </div>
      <Progress
        percent={getProgress(percent)}
        showInfo={false}
        size="small"
        status={Number(percent) >= 90 ? 'exception' : 'active'}
      />
      <Text type="secondary" className="text-xs">{detail}</Text>
    </div>
  );
}

export default function SystemHealthPage() {
  const requestInFlight = useRef(false);
  const historyRequestId = useRef(0);
  const [historyRange, setHistoryRange] = useState('24h');
  const [state, setState] = useState({
    loading: true,
    refreshing: false,
    error: null,
    data: null,
  });
  const [historyState, setHistoryState] = useState({
    loading: true,
    refreshing: false,
    error: null,
    data: null,
  });

  const loadHealth = useCallback(async () => {
    if (requestInFlight.current) return;
    requestInFlight.current = true;
    setState((current) => ({
      ...current,
      loading: !current.data,
      refreshing: true,
      error: null,
    }));

    try {
      const response = await superadminApi.systemHealth();
      setState({
        loading: false,
        refreshing: false,
        error: null,
        data: response.data,
      });
    } catch (error) {
      setState({
        loading: false,
        refreshing: false,
        error: getErrorMessage(error, 'No se pudo contactar con el servidor API'),
        data: null,
      });
    } finally {
      requestInFlight.current = false;
    }
  }, []);

  const loadHistory = useCallback(async () => {
    historyRequestId.current += 1;
    const requestId = historyRequestId.current;
    setHistoryState((current) => ({
      ...current,
      loading: !current.data,
      refreshing: true,
      error: null,
    }));
    try {
      const response = await superadminApi.systemHealthHistory({ range: historyRange });
      if (requestId !== historyRequestId.current) return;
      setHistoryState({
        loading: false,
        refreshing: false,
        error: null,
        data: response.data,
      });
    } catch (error) {
      if (requestId !== historyRequestId.current) return;
      setHistoryState((current) => ({
        ...current,
        loading: false,
        refreshing: false,
        error: getErrorMessage(error, 'No se pudo cargar el histórico del sistema'),
      }));
    } finally {
      if (requestId === historyRequestId.current) {
        historyRequestId.current = 0;
      }
    }
  }, [historyRange]);

  useEffect(() => {
    const initialLoadId = window.setTimeout(loadHealth, 0);
    const intervalId = window.setInterval(loadHealth, 10_000);
    return () => {
      window.clearTimeout(initialLoadId);
      window.clearInterval(intervalId);
    };
  }, [loadHealth]);

  useEffect(() => {
    const initialLoadId = window.setTimeout(loadHistory, 0);
    const intervalId = window.setInterval(loadHistory, 60_000);
    return () => {
      window.clearTimeout(initialLoadId);
      window.clearInterval(intervalId);
    };
  }, [loadHistory]);

  const data = state.data;
  const serverOnline = Boolean(data?.server.status === 'online');
  const databaseConnected = Boolean(data?.database.connected);
  const recentErrors = data?.recentErrors ?? [];
  const alerts = data?.alerts ?? [];
  const activeAlerts = alerts.filter((alert) => alert.status === 'active');
  const historyPoints = historyState.data?.points ?? [];
  const processCpu = data?.cpu.processPercent;
  const systemCpu = data?.cpu.systemPercent;
  const processMemory = data?.memory.process;
  const systemMemory = data?.memory.system;

  const errorColumns = [
    {
      title: 'Hora',
      dataIndex: 'occurredAt',
      render: formatDateTime,
    },
    {
      title: 'Método',
      dataIndex: 'method',
      render: (method) => <Tag color="blue">{method}</Tag>,
    },
    {
      title: 'Ruta',
      dataIndex: 'route',
      render: (route) => <Text code className="whitespace-nowrap">{route}</Text>,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      render: (status) => <Tag color="error">{status}</Tag>,
    },
    {
      title: 'Tiempo',
      dataIndex: 'durationMs',
      align: 'right',
      render: (duration) => `${Number(duration).toFixed(1)} ms`,
    },
  ];

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-teal-950 p-4 pb-7 text-white shadow-lg sm:p-7">
        <div className="absolute -right-10 -top-20 h-64 w-64 rounded-full bg-teal-400/10 blur-3xl" />
        <div className="system-health-hero-layout relative">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-teal-100">
              <CloudServerOutlined />
              Centro de observabilidad
            </div>
            <Title level={2} className="!mb-2 !mt-0 !text-white">Estado del sistema</Title>
            <Text className="!text-slate-300">
              Salud del servidor, base de datos, tráfico y recursos en tiempo real.
              Actualización automática cada 10 segundos.
            </Text>
          </div>
          <div className="system-health-hero-actions">
            <Tag
              color={serverOnline && databaseConnected ? 'success' : serverOnline ? 'warning' : 'error'}
              icon={serverOnline && databaseConnected ? <CheckCircleOutlined /> : <WarningOutlined />}
              className="mr-0 max-w-full whitespace-normal rounded-full px-3 py-1 text-sm leading-5"
            >
              {serverOnline
                ? databaseConnected
                  ? 'Todos los servicios operativos'
                  : 'Servidor activo · Base de datos desconectada'
                : 'Servidor sin respuesta'}
            </Tag>
            <Button
              icon={<ReloadOutlined />}
              loading={state.refreshing}
              onClick={loadHealth}
              className="max-w-full"
            >
              Actualizar ahora
            </Button>
          </div>
        </div>
        <div className="relative mt-5 flex flex-wrap gap-2 sm:mt-6">
          <Tag color={data?.server.environment === 'production' ? 'green' : 'blue'} className="mr-0">
            Entorno: {data?.server.environment ?? '—'}
          </Tag>
          <Tag color="default" className="mr-0">Node.js {data?.server.nodeVersion ?? '—'}</Tag>
          <Tag color="default" className="mr-0">Última lectura: {data ? formatDateTime(data.generatedAt) : '—'}</Tag>
        </div>
      </section>

      {state.error && (
        <Alert
          type="error"
          showIcon
          title="No se pudo consultar el estado del servidor"
          description={state.error}
        />
      )}
      {data && !databaseConnected && (
        <Alert
          type="warning"
          showIcon
          icon={<DatabaseOutlined />}
          title="La base de datos no responde"
          description={`La comprobación SELECT 1 falló. Revisa la conexión del backend. Último intento: ${data.database.responseTimeMs} ms.`}
        />
      )}

      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} xl={6}>
          <MetricCard
            title="Solicitudes por minuto"
            value={data?.traffic.requestsPerMinute}
            suffix="req/min"
            hint="Ventana móvil de los últimos 60 segundos"
            icon={<ApiOutlined />}
            loading={state.loading}
          />
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <MetricCard
            title="CPU del proceso"
            value={processCpu == null ? null : `${processCpu}%`}
            hint="Porcentaje del total de núcleos del equipo"
            icon={<CloudServerOutlined />}
            loading={state.loading}
            tone="text-indigo-600"
          />
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <MetricCard
            title="Memoria del proceso"
            value={processMemory ? formatBytes(processMemory.rssBytes) : null}
            hint={processMemory ? `Heap: ${formatBytes(processMemory.heapUsedBytes)} usados` : 'RSS del backend Node.js'}
            icon={<DatabaseOutlined />}
            loading={state.loading}
            tone="text-violet-600"
          />
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <MetricCard
            title="Errores recientes"
            value={data ? recentErrors.length : null}
            suffix="HTTP 5xx"
            hint="Últimas 24 h · máximo 50 · se reinicia con el backend"
            icon={<WarningOutlined />}
            loading={state.loading}
            tone={recentErrors.length ? 'text-rose-600' : 'text-emerald-600'}
          />
        </Col>
      </Row>

      <Card
        title={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2"><BellOutlined /> Alertas del sistema</span>
            <Tag color={activeAlerts.length ? 'error' : 'success'}>
              {activeAlerts.length} activas
            </Tag>
          </div>
        }
        className="rounded-2xl border-slate-200 shadow-sm"
      >
        {!data?.alertsAvailable && (
          <Alert
            type="warning"
            showIcon
            title="No se pudo consultar el historial de alertas"
            description="El estado actual sigue visible; el registro de alertas requiere conexión con la base de datos."
            className="mb-4"
          />
        )}
        {alerts.length ? (
          <div className="space-y-3">
            {alerts.map((alert) => (
              <div
                key={alert.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-start"
              >
                <div className="min-w-0">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <Text strong>{alert.title}</Text>
                    <Tag color={alert.severity === 'critical' ? 'error' : 'warning'}>
                      {alert.severity === 'critical' ? 'Crítica' : 'Advertencia'}
                    </Tag>
                    <Tag color={alert.status === 'active' ? 'processing' : 'default'}>
                      {alert.status === 'active' ? 'Activa' : 'Resuelta'}
                    </Tag>
                  </div>
                  <Text type="secondary" className="block">{alert.message}</Text>
                  <Text type="secondary" className="mt-2 block text-xs">
                    Primera vez: {formatDateTime(alert.firstSeenAt)} · Última vez: {formatDateTime(alert.lastSeenAt)}
                    {alert.resolvedAt ? ` · Resuelta: ${formatDateTime(alert.resolvedAt)}` : ''}
                  </Text>
                </div>
                <Tag className="mr-0 shrink-0">{alert.occurrenceCount} lecturas</Tag>
              </div>
            ))}
          </div>
        ) : (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={data?.alertsAvailable ? 'No hay alertas registradas en los últimos 30 días' : 'Esperando conexión para leer alertas'}
          />
        )}
        <Text type="secondary" className="mt-4 block text-xs">
          Se alerta al instante si MySQL no responde; CPU o memoria del sistema sobre 85% durante dos lecturas; y 5 o más errores 5xx en 5 minutos. Los avisos se muestran aquí y se envían por correo a los Superadmins activos, con un máximo de un correo por alerta cada hora.
        </Text>
      </Card>

      <Card
        title={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>Histórico de métricas</span>
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={historyRange}
                options={[
                  { value: '24h', label: 'Últimas 24 horas' },
                  { value: '7d', label: 'Últimos 7 días' },
                  { value: '30d', label: 'Últimos 30 días' },
                ]}
                onChange={setHistoryRange}
                className="w-40"
              />
              <Button
                icon={<ReloadOutlined />}
                loading={historyState.refreshing}
                onClick={loadHistory}
              >
                Actualizar
              </Button>
            </div>
          </div>
        }
        className="rounded-2xl border-slate-200 shadow-sm"
      >
        <Text type="secondary" className="mb-4 block text-sm">
          Muestras guardadas cada minuto en la base de datos y retenidas por 30 días. Las gráficas agrupan los puntos para facilitar la lectura.
        </Text>
        {historyState.error && (
          <Alert type="error" showIcon title={historyState.error} className="mb-4" />
        )}
        <Row gutter={[16, 16]}>
          <Col xs={24} xl={8}>
            <HistoryChart
              title="CPU del sistema"
              points={historyPoints}
              dataKey="systemCpuPercent"
              color="#4f46e5"
              maxValue={100}
            />
          </Col>
          <Col xs={24} xl={8}>
            <HistoryChart
              title="Memoria del sistema"
              points={historyPoints}
              dataKey="systemMemoryPercent"
              color="#0f766e"
              maxValue={100}
            />
          </Col>
          <Col xs={24} xl={8}>
            <HistoryChart
              title="Solicitudes por minuto"
              points={historyPoints}
              dataKey="requestsPerMinute"
              color="#ea580c"
              suffix=" req/min"
            />
          </Col>
        </Row>
      </Card>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={8}>
          <Card
            title={<span className="inline-flex items-center gap-2"><DatabaseOutlined /> Base de datos</span>}
            className="h-full rounded-2xl border-slate-200 shadow-sm"
          >
            <div className="mb-4 flex items-center justify-between">
              <Text type="secondary">Conexión MySQL</Text>
              <Badge
                status={databaseConnected ? 'success' : data ? 'error' : 'default'}
                text={databaseConnected ? 'Conectada' : data ? 'Sin conexión' : '—'}
              />
            </div>
            <Statistic
              title="Tiempo de comprobación"
              value={data?.database.responseTimeMs ?? '—'}
              suffix={data ? 'ms' : undefined}
              loading={state.loading}
            />
            <Text type="secondary" className="mt-3 block text-xs">
              Verificación de solo lectura ejecutando SELECT 1.
            </Text>
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card
            title={<span className="inline-flex items-center gap-2"><ClockCircleOutlined /> Servidor y proceso</span>}
            className="h-full rounded-2xl border-slate-200 shadow-sm"
          >
            <div className="mb-4 flex items-center justify-between">
              <Text type="secondary">API</Text>
              <Badge
                status={serverOnline ? 'success' : state.error ? 'error' : 'default'}
                text={serverOnline ? 'En línea' : state.error ? 'Sin respuesta' : '—'}
              />
            </div>
            <Statistic
              title="Tiempo activo"
              value={data ? formatUptime(data.server.uptimeSeconds) : '—'}
              loading={state.loading}
            />
            <Text type="secondary" className="mt-3 block text-xs">
              {data ? `${data.cpu.logicalCores} núcleos lógicos disponibles` : 'Versión Node.js y entorno reportados por el proceso'}
            </Text>
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card
            title={<span className="inline-flex items-center gap-2"><CloudServerOutlined /> Recursos del equipo</span>}
            className="h-full rounded-2xl border-slate-200 shadow-sm"
          >
            <ResourceLine
              label="CPU del sistema"
              percent={systemCpu}
              detail={systemCpu == null ? 'Midiendo; se calcula entre lecturas' : `${data.cpu.logicalCores} núcleos lógicos`}
              loading={state.loading}
            />
            <ResourceLine
              label="Memoria del sistema"
              percent={systemMemory?.usedPercent}
              detail={systemMemory
                ? `${formatBytes(systemMemory.usedBytes)} de ${formatBytes(systemMemory.totalBytes)}`
                : 'Uso total de RAM del equipo'}
              loading={state.loading}
            />
          </Card>
        </Col>
      </Row>

      <Card
        title={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2"><WarningOutlined /> Errores recientes del servidor</span>
            <Tag color={recentErrors.length ? 'error' : 'success'}>
              {recentErrors.length} de hasta 50
            </Tag>
          </div>
        }
        className="rounded-2xl border-slate-200 shadow-sm"
      >
        <Text type="secondary" className="mb-4 block text-sm">
          Solicitudes HTTP con estado 500–599 recibidas en esta instancia durante las últimas 24 horas.
          El historial se conserva en memoria y se borra al reiniciar el backend.
        </Text>
        {recentErrors.length ? (
          <Table
            rowKey="id"
            size="middle"
            columns={errorColumns}
            dataSource={recentErrors}
            pagination={{ pageSize: 8, showSizeChanger: false }}
            scroll={{ x: 700 }}
          />
        ) : (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={data ? 'Sin errores 5xx recientes' : 'Esperando datos del servidor'}
          />
        )}
      </Card>
    </div>
  );
}
