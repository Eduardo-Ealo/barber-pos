import { useEffect, useState } from 'react';
import { Alert, Button, Descriptions, Modal, Spin, Tabs, Tag } from 'antd';
import { clientsApi } from '../../api/clients.api';
import { getErrorMessage } from '../../utils/errors';
import { formatDate, formatDateTime, formatPhone } from '../../utils/format';
import ClientHistory from './ClientHistory';
import ClientNotes from './ClientNotes';

/** refreshKey cambia cuando el padre modifica al cliente (editar, activar...): la ficha se vuelve a pedir. */
export default function ClientDetailModal({
  clientId,
  refreshKey,
  canWrite,
  isAdmin,
  onClose,
  onEdit,
  onToggleStatus,
}) {
  const [state, setState] = useState({ error: null, client: null });

  useEffect(() => {
    if (!clientId) return undefined;

    let cancelled = false;
    clientsApi
      .getById(clientId)
      .then((res) => {
        if (!cancelled) setState({ error: null, client: res.data });
      })
      .catch((err) => {
        if (!cancelled) setState({ error: getErrorMessage(err, 'No se pudo cargar el cliente'), client: null });
      });

    return () => {
      cancelled = true;
    };
  }, [clientId, refreshKey]);

  // Si se abre otro cliente mientras llega la respuesta, no se muestran los datos del anterior.
  const client = state.client && state.client.id === clientId ? state.client : null;

  return (
    <Modal
      title={client ? client.name : 'Cliente'}
      open={Boolean(clientId)}
      footer={null}
      destroyOnHidden
      width={720}
      onCancel={onClose}
    >
      {state.error && !client && <Alert type="error" showIcon title={state.error} />}

      {!client && !state.error && (
        <div className="flex justify-center py-10">
          <Spin />
        </div>
      )}

      {client && (
        <div className="flex flex-col gap-4">
          <Descriptions
            size="small"
            column={{ xs: 1, sm: 2 }}
            items={[
              { key: 'phone', label: 'Teléfono', children: formatPhone(client.phone) },
              { key: 'email', label: 'Correo', children: client.email ?? '—' },
              { key: 'birth', label: 'Cumpleaños', children: formatDate(client.birthDate) },
              {
                key: 'status',
                label: 'Estado',
                children: client.isActive ? <Tag color="green">Activo</Tag> : <Tag>Inactivo</Tag>,
              },
              { key: 'visits', label: 'Visitas', children: client.visitsCount },
              { key: 'last', label: 'Última visita', children: formatDateTime(client.lastVisitAt) },
            ]}
          />

          {(canWrite || isAdmin) && (
            <div className="flex flex-wrap gap-2">
              {canWrite && <Button onClick={() => onEdit(client)}>Editar datos</Button>}
              {isAdmin && (
                <Button danger={client.isActive} onClick={() => onToggleStatus(client)}>
                  {client.isActive ? 'Desactivar' : 'Reactivar'}
                </Button>
              )}
            </div>
          )}

          <Tabs
            items={[
              {
                key: 'notes',
                label: 'Notas',
                children: <ClientNotes clientId={client.id} isAdmin={isAdmin} />,
              },
              {
                key: 'history',
                label: 'Historial',
                children: <ClientHistory clientId={client.id} />,
              },
            ]}
          />
        </div>
      )}
    </Modal>
  );
}