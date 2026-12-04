import { useEffect, useState } from 'react';
import { App, Button, Empty, Input, Pagination, Spin, Typography } from 'antd';
import { DeleteOutlined } from '@ant-design/icons';
import { clientsApi } from '../../api/clients.api';
import { getErrorMessage } from '../../utils/errors';
import { formatDate } from '../../utils/format';

const { Text } = Typography;
const PAGE_SIZE = 5;

/** Notas del cliente. Cualquier rol escribe; solo el administrador borra (el servidor lo exige). */
export default function ClientNotes({ clientId, isAdmin }) {
  const { message, modal } = App.useApp();
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({ loading: true, error: null, items: [], total: 0 });
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false; // descarta respuestas viejas si ya se pidió otra página

    setState((prev) => ({ ...prev, loading: true }));
    clientsApi
      .notes(clientId, { page, limit: PAGE_SIZE })
      .then((res) => {
        if (!cancelled) setState({ loading: false, error: null, items: res.data, total: res.meta.total });
      })
      .catch((err) => {
        if (!cancelled) {
          setState((prev) => ({
            ...prev,
            loading: false,
            error: getErrorMessage(err, 'No se pudieron cargar las notas'),
          }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [clientId, page, version]);

  const trimmed = text.trim();

  const handleAdd = async () => {
    setSaving(true);
    try {
      await clientsApi.addNote(clientId, trimmed);
      message.success('Nota agregada');
      setText('');
      setPage(1); // la más reciente queda arriba, en la primera página
      setVersion((current) => current + 1);
    } catch (err) {
      message.error(getErrorMessage(err, 'No se pudo guardar la nota'));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = (note) =>
    modal.confirm({
      title: 'Eliminar nota',
      content: 'Esta nota se eliminará definitivamente.',
      okText: 'Eliminar',
      cancelText: 'Volver',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await clientsApi.deleteNote(clientId, note.id);
          message.success('Nota eliminada');
          // Si era la última de una página posterior, se vuelve a la anterior.
          if (state.items.length === 1 && page > 1) setPage(page - 1);
          else setVersion((current) => current + 1);
        } catch (err) {
          message.error(getErrorMessage(err, 'No se pudo eliminar la nota'));
          setVersion((current) => current + 1);
        }
      },
    });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <Input.TextArea
          rows={2}
          maxLength={1000}
          showCount
          placeholder="Ej. Degradado bajo, máquina 2. Prefiere poco producto."
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <div className="flex justify-end">
          <Button type="primary" disabled={!trimmed} loading={saving} onClick={handleAdd}>
            Agregar nota
          </Button>
        </div>
      </div>

      {state.error && <Text type="danger">{state.error}</Text>}

      {state.loading && state.items.length === 0 ? (
        <div className="flex justify-center py-6">
          <Spin />
        </div>
      ) : state.items.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Este cliente aún no tiene notas" />
      ) : (
        <div className="flex flex-col gap-2">
          {state.items.map((note) => (
            <div key={note.id} className="rounded-lg border border-gray-200 p-3">
              <div className="whitespace-pre-wrap break-words">{note.note}</div>
              <div className="mt-2 flex items-center justify-between gap-2">
                <Text type="secondary" className="text-xs">
                  {note.barberName ?? note.authorName ?? 'Sistema'} · {formatDate(note.createdAt)}
                </Text>
                {isAdmin && (
                  <Button
                    size="small"
                    type="text"
                    danger
                    icon={<DeleteOutlined />}
                    aria-label="Eliminar nota"
                    onClick={() => confirmDelete(note)}
                  />
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Pagination
        size="small"
        align="center"
        current={page}
        pageSize={PAGE_SIZE}
        total={state.total}
        showSizeChanger={false}
        hideOnSinglePage
        onChange={setPage}
      />
    </div>
  );
}