import { useCallback, useState } from 'react';
import { Alert, App, Button, Card, Spin, Tag, Typography } from 'antd';
import { LockOutlined, MinusOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { useCash } from '../../hooks/useCash';
import { getErrorMessage } from '../../utils/errors';
import { formatDateTime } from '../../utils/format';
import CloseRegisterModal from './CloseRegisterModal';
import ClosedResultModal from './ClosedResultModal';
import MovementModal from './MovementModal';
import MovementsTable from './MovementsTable';
import OpenRegisterCard from './OpenRegisterCard';
import RegisterSummary from './RegisterSummary';

const { Title, Text } = Typography;

export default function CashPage() {
  const { message } = App.useApp();
  const { register, loading, error, refresh, open, close, addMovement } = useCash();

  // El tipo se conserva aunque el modal se esté cerrando, para que el título no parpadee.
  const [movementModal, setMovementModal] = useState({ open: false, type: 'income' });
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [closedResult, setClosedResult] = useState(null);
  const [movementsKey, setMovementsKey] = useState(0);

  const handleError = useCallback(
    (err, fallback) => {
      message.error(getErrorMessage(err, fallback));
      // 409 = el estado cambió en otro dispositivo (ya la abrieron, ya la cerraron...):
      // volvemos a pedir la caja para que la pantalla refleje la realidad.
      if (err?.response?.status === 409) refresh();
    },
    [message, refresh]
  );

  const handleOpen = async (values) => {
    try {
      await open(values);
      message.success('Caja abierta');
      return true;
    } catch (err) {
      handleError(err, 'No se pudo abrir la caja');
      return false;
    }
  };

  const handleMovement = async (values) => {
    try {
      await addMovement(values);
      message.success(values.type === 'income' ? 'Ingreso registrado' : 'Egreso registrado');
      setMovementModal((prev) => ({ ...prev, open: false }));
      setMovementsKey((key) => key + 1);
      return true;
    } catch (err) {
      handleError(err, 'No se pudo registrar el movimiento');
      return false;
    }
  };

  const handleClose = async (values) => {
    try {
      const result = await close(values);
      setCloseModalOpen(false);
      setClosedResult(result);
      return true;
    } catch (err) {
      handleError(err, 'No se pudo cerrar la caja');
      return false;
    }
  };

  const handleRefresh = async () => {
    await refresh();
    setMovementsKey((key) => key + 1);
  };

  let content;

  if (loading) {
    content = (
      <div className="flex justify-center py-20">
        <Spin size="large" />
      </div>
    );
  } else if (error && !register) {
    // Si no sabemos el estado de la caja, no ofrecemos abrirla a ciegas.
    content = (
      <Alert
        type="error"
        showIcon
        title={error}
        action={
          <Button size="small" onClick={refresh}>
            Reintentar
          </Button>
        }
      />
    );
  } else if (!register) {
    content = <OpenRegisterCard onOpen={handleOpen} />;
  } else {
    content = (
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Title level={3} className="mb-0">
                Caja
              </Title>
              <Tag color="success">Abierta</Tag>
            </div>
            <Text type="secondary">
              Desde {formatDateTime(register.openedAt)} · {register.openedBy.name}
              {register.notes ? ` · ${register.notes}` : ''}
            </Text>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button icon={<ReloadOutlined />} onClick={handleRefresh}>
              Actualizar
            </Button>
            <Button icon={<PlusOutlined />} onClick={() => setMovementModal({ open: true, type: 'income' })}>
              Ingreso
            </Button>
            <Button icon={<MinusOutlined />} onClick={() => setMovementModal({ open: true, type: 'expense' })}>
              Egreso
            </Button>
            <Button type="primary" danger icon={<LockOutlined />} onClick={() => setCloseModalOpen(true)}>
              Cerrar caja
            </Button>
          </div>
        </div>

        <RegisterSummary register={register} />

        <Card title="Ingresos y egresos manuales" extra={<Text type="secondary">Las ventas se ven en el módulo Ventas</Text>}>
          <MovementsTable refreshKey={movementsKey} />
        </Card>
      </div>
    );
  }

  return (
    <div>
      {content}

      <MovementModal
        open={movementModal.open}
        type={movementModal.type}
        onCancel={() => setMovementModal((prev) => ({ ...prev, open: false }))}
        onSubmit={handleMovement}
      />
      <CloseRegisterModal
        open={closeModalOpen}
        register={register}
        onCancel={() => setCloseModalOpen(false)}
        onSubmit={handleClose}
      />
      <ClosedResultModal result={closedResult} onClose={() => setClosedResult(null)} />
    </div>
  );
}