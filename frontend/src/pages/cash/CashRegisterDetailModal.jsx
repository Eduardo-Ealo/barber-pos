import { Alert, Card, Descriptions, Modal, Spin, Tag } from 'antd';
import { cashApi } from '../../api/cash.api';
import DifferenceTag from '../../components/DifferenceTag';
import { useApiData } from '../../hooks/useApiData';
import { formatDateTime, formatMoney } from '../../utils/format';
import MovementsTable from './MovementsTable';
import RegisterSummary from './RegisterSummary';

/** Detalle de una caja del historial (abierta o cerrada). Solo administrador: el servidor lo exige. */
export default function CashRegisterDetailModal({ registerId, onClose }) {
  const detail = useApiData(() => cashApi.getById(registerId), [registerId], {
    enabled: Boolean(registerId),
    errorMessage: 'No se pudo cargar la caja',
  });

  // Si se abre otra caja mientras llega la respuesta, no se muestran los datos de la anterior.
  const register = detail.data && detail.data.id === registerId ? detail.data : null;
  const isClosed = register?.status === 'closed';

  return (
    <Modal
      title={register ? `Caja #${register.id}` : 'Caja'}
      open={Boolean(registerId)}
      footer={null}
      destroyOnHidden
      width={860}
      onCancel={onClose}
    >
      {detail.error && !register && <Alert type="error" showIcon title={detail.error} />}

      {!register && !detail.error && (
        <div className="flex justify-center py-10">
          <Spin />
        </div>
      )}

      {register && (
        <div className="flex flex-col gap-4">
          {!isClosed && (
            <Alert type="info" showIcon title="Esta caja sigue abierta: las cifras cambian con cada venta." />
          )}

          <Descriptions
            size="small"
            column={{ xs: 1, sm: 2 }}
            items={[
              {
                key: 'status',
                label: 'Estado',
                children: isClosed ? <Tag>Cerrada</Tag> : <Tag color="success">Abierta</Tag>,
              },
              {
                key: 'opened',
                label: 'Apertura',
                children: `${formatDateTime(register.openedAt)} · ${register.openedBy.name}`,
              },
              {
                key: 'closed',
                label: 'Cierre',
                children: isClosed ? `${formatDateTime(register.closedAt)} · ${register.closedBy?.name ?? '—'}` : '—',
              },
              { key: 'base', label: 'Monto inicial', children: formatMoney(register.openingAmount) },
              ...(isClosed
                ? [
                    { key: 'counted', label: 'Efectivo contado', children: formatMoney(register.countedAmount) },
                    { key: 'difference', label: 'Diferencia', children: <DifferenceTag value={register.difference} /> },
                  ]
                : []),
              ...(register.notes ? [{ key: 'notes', label: 'Notas de apertura', children: register.notes }] : []),
              ...(register.closingNotes
                ? [{ key: 'closingNotes', label: 'Notas de cierre', children: register.closingNotes }]
                : []),
            ]}
          />

          <RegisterSummary register={register} />

          <Card size="small" title="Ingresos y egresos manuales">
            <MovementsTable registerId={register.id} />
          </Card>
        </div>
      )}
    </Modal>
  );
}