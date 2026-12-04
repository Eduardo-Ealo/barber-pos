import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, App, Button, Card, Col, Empty, Row, Spin, Tag, Typography } from 'antd';
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { walkinsApi } from '../../api/walkins.api';
import { useAuth } from '../../hooks/useAuth';
import { useBookingCatalog } from '../../hooks/useBookingCatalog';
import { formatDuration, minutesSince, nowInShop } from '../../utils/dates';
import { getErrorMessage } from '../../utils/errors';
import { ROLES } from '../../utils/roles';
import StartWalkinModal from './StartWalkinModal';
import WalkinFormModal from './WalkinFormModal';

const { Title, Text } = Typography;
const REFRESH_MS = 30000;

export default function WalkinsPage() {
  const { message, modal } = App.useApp();
  const navigate = useNavigate();
  const { user } = useAuth();

  // El barbero solo mira la cola (para saber quién sigue): no registra ni inicia atenciones.
  const canManage = user.role !== ROLES.BARBER;
  const { catalog } = useBookingCatalog(canManage);

  const [data, setData] = useState({ loading: true, error: null, items: [] });
  const [now, setNow] = useState(nowInShop);
  const [formState, setFormState] = useState({ open: false, walkin: null });
  const [startTarget, setStartTarget] = useState(null);

  // Si dos consultas se cruzan, solo cuenta la última.
  const lastRequest = useRef(0);

  const load = useCallback(async () => {
    lastRequest.current += 1;
    const requestId = lastRequest.current;

    try {
      const res = await walkinsApi.list({ limit: 100 }); // sin estado = la cola activa
      if (requestId === lastRequest.current) {
        setData({ loading: false, error: null, items: res.data });
        setNow(nowInShop());
      }
    } catch (err) {
      if (requestId === lastRequest.current) {
        setData((prev) => ({ ...prev, loading: false, error: getErrorMessage(err, 'No se pudo cargar la cola') }));
      }
    }
  }, []);

  // Carga inicial y actualización automática (no consulta si la pestaña está oculta).
  useEffect(() => {
    load();
    const timer = setInterval(() => {
      if (!document.hidden) load();
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  const serving = data.items.filter((item) => item.status === 'in_service');
  const waiting = data.items.filter((item) => item.status === 'waiting');
  const busyBarberIds = serving.map((item) => item.barber?.id).filter(Boolean);
  const hasStale = data.items.some((item) => item.isStale);

  const run = async (action, successText, fallback) => {
    try {
      await action();
      message.success(successText);
    } catch (err) {
      message.error(getErrorMessage(err, fallback));
    }
    load(); // tras cualquier acción (o error) se vuelve a consultar: el estado pudo cambiar en otro dispositivo
  };

  const confirmCancel = (walkin) =>
    modal.confirm({
      title: 'Cancelar',
      content: `Se quitará a ${walkin.customerName} de la cola. Esta acción no se puede deshacer.`,
      okText: 'Cancelar cliente',
      cancelText: 'Volver',
      okButtonProps: { danger: true },
      onOk: () => run(() => walkinsApi.cancel(walkin.id), 'Cliente cancelado', 'No se pudo cancelar'),
    });

  const confirmFinish = (walkin) =>
    modal.confirm({
      title: 'Terminar atención',
      content:
        'Se marcará como atendido SIN registrar ninguna venta. Si el cliente va a pagar, usa "Cobrar": ahí la atención se cierra sola.',
      okText: 'Terminar sin cobrar',
      cancelText: 'Volver',
      onOk: () => run(() => walkinsApi.finish(walkin.id), 'Atención terminada', 'No se pudo terminar la atención'),
    });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Title level={3} className="mb-0">
            Cola de espera
          </Title>
          <Text type="secondary">
            {waiting.length} en espera · {serving.length} en atención · se actualiza sola cada 30 s
          </Text>
        </div>
        <div className="flex gap-2">
          <Button icon={<ReloadOutlined />} onClick={load}>
            Actualizar
          </Button>
          {canManage && (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setFormState({ open: true, walkin: null })}>
              Registrar llegada
            </Button>
          )}
        </div>
      </div>

      {data.error && <Alert type="error" showIcon title={data.error} />}
      {hasStale && (
        <Alert
          type="warning"
          showIcon
          title="Hay clientes de un día anterior en la cola"
          description="Se cancelan solos al cerrar la caja. También puedes cancelarlos ahora."
        />
      )}

      {data.loading ? (
        <div className="flex justify-center py-16">
          <Spin size="large" />
        </div>
      ) : (
        <>
          <div>
            <Title level={5}>En atención</Title>
            {serving.length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nadie se está atendiendo" />
            ) : (
              <Row gutter={[16, 16]}>
                {serving.map((walkin) => (
                  <Col key={walkin.id} xs={24} md={12} xl={8}>
                    <Card size="small">
                      <div className="flex flex-col gap-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <Text strong>{walkin.customerName}</Text>
                            <br />
                            <Text type="secondary" className="text-xs">
                              {walkin.barber?.name ?? 'Sin barbero'}
                              {walkin.service ? ` · ${walkin.service.name}` : ''}
                            </Text>
                          </div>
                          {walkin.isOverdue && (
                            <Tag color="orange" className="mr-0">
                              Pasó la hora estimada
                            </Tag>
                          )}
                        </div>
                        <Text type="secondary" className="text-xs">
                          Empezó {walkin.startedAt.slice(11, 16)} · termina ~{walkin.expectedEndAt?.slice(11, 16) ?? '—'}
                        </Text>
                        {canManage && (
                          <div className="flex flex-wrap justify-end gap-2">
                            <Button size="small" danger type="text" onClick={() => confirmCancel(walkin)}>
                              Cancelar
                            </Button>
                            <Button size="small" onClick={() => confirmFinish(walkin)}>
                              Terminar
                            </Button>
                            <Button size="small" type="primary" onClick={() => navigate('/pos')}>
                              Cobrar
                            </Button>
                          </div>
                        )}
                      </div>
                    </Card>
                  </Col>
                ))}
              </Row>
            )}
          </div>

          <div>
            <Title level={5}>En espera</Title>
            {waiting.length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No hay nadie esperando" />
            ) : (
              <div className="flex flex-col gap-2">
                {waiting.map((walkin) => (
                  <Card key={walkin.id} size="small">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-100 text-lg font-semibold">
                          {walkin.position}
                        </div>
                        <div className="min-w-0">
                          <Text strong>{walkin.customerName}</Text>
                          {walkin.client && <Text type="secondary"> · {walkin.client.phone}</Text>}
                          <br />
                          <Text type="secondary" className="text-xs">
                            Llegó {walkin.arrivedAt.slice(11, 16)} · espera {formatDuration(minutesSince(walkin.arrivedAt, now))}
                          </Text>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {walkin.barber && <Tag color="blue">Pidió a {walkin.barber.name}</Tag>}
                            {walkin.service && <Tag>{walkin.service.name}</Tag>}
                            {walkin.isStale && <Tag color="orange">De un día anterior</Tag>}
                          </div>
                          {walkin.notes && (
                            <Text type="secondary" className="text-xs">
                              {walkin.notes}
                            </Text>
                          )}
                        </div>
                      </div>

                      {canManage && (
                        <div className="flex flex-wrap gap-2">
                          <Button size="small" danger type="text" onClick={() => confirmCancel(walkin)}>
                            Cancelar
                          </Button>
                          <Button size="small" onClick={() => setFormState({ open: true, walkin })}>
                            Editar
                          </Button>
                          <Button size="small" type="primary" onClick={() => setStartTarget(walkin)}>
                            Iniciar atención
                          </Button>
                        </div>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      <WalkinFormModal
        open={formState.open}
        walkin={formState.walkin}
        catalog={catalog}
        onCancel={() => setFormState((prev) => ({ ...prev, open: false }))}
        onSaved={() => {
          setFormState((prev) => ({ ...prev, open: false }));
          load();
        }}
      />

      <StartWalkinModal
        walkin={startTarget}
        catalog={catalog}
        busyBarberIds={busyBarberIds}
        onCancel={() => setStartTarget(null)}
        onStarted={() => {
          setStartTarget(null);
          load();
        }}
      />
    </div>
  );
}