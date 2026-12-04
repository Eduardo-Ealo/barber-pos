import { useCallback, useEffect, useRef, useState } from 'react';
import { App, Badge, Button, Empty, Popover, Spin, Typography } from 'antd';
import { BellOutlined, ReloadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { notificationsApi } from '../api/notifications.api';
import { getErrorMessage } from '../utils/errors';

const POLL_INTERVAL_MS = 15_000;
const { Text } = Typography;

export default function NotificationBell() {
  const { message, notification } = App.useApp();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const hasLoaded = useRef(false);
  const loadingRef = useRef(false);
  const seenIds = useRef(new Set());

  const refresh = useCallback(
    async (showNew = false) => {
      if (loadingRef.current) return;
      loadingRef.current = true;

      try {
        const response = await notificationsApi.list({ limit: 20 });
        const nextItems = response.data.items;
        const unreadItems = hasLoaded.current
          ? nextItems.filter((item) => !item.readAt && !seenIds.current.has(item.id))
          : [];

        if (showNew) {
          unreadItems.slice(0, 3).forEach((item) => {
            notification.info({
              message: item.title,
              description: item.message,
              placement: 'topRight',
            });
          });
        }

        seenIds.current = new Set(nextItems.map((item) => item.id));
        hasLoaded.current = true;
        setItems(nextItems);
        setUnreadCount(response.data.unreadCount);
        setError(null);
      } catch (err) {
        setError(getErrorMessage(err, 'No se pudieron cargar las notificaciones'));
      } finally {
        loadingRef.current = false;
        setLoading(false);
      }
    },
    [notification]
  );

  useEffect(() => {
    const initialLoad = setTimeout(() => refresh(), 0);
    const timer = setInterval(() => refresh(true), POLL_INTERVAL_MS);
    return () => {
      clearTimeout(initialLoad);
      clearInterval(timer);
    };
  }, [refresh]);

  const markRead = async (item) => {
    try {
      await notificationsApi.markRead(item.id);
      setItems((current) =>
        current.map((notificationItem) =>
          notificationItem.id === item.id
            ? { ...notificationItem, readAt: notificationItem.readAt ?? 'read' }
            : notificationItem
        )
      );
      if (!item.readAt) setUnreadCount((count) => Math.max(0, count - 1));
    } catch (err) {
      message.error(getErrorMessage(err, 'No se pudo marcar la notificación como leída'));
    }
  };

  const markAllRead = async () => {
    try {
      await notificationsApi.markAllRead();
      setItems((current) =>
        current.map((item) => ({ ...item, readAt: item.readAt ?? 'read' }))
      );
      setUnreadCount(0);
    } catch (err) {
      message.error(getErrorMessage(err, 'No se pudieron marcar las notificaciones como leídas'));
    }
  };

  const handleOpenChange = (nextOpen) => {
    setOpen(nextOpen);
    if (nextOpen) refresh();
  };

  const content = (
    <div style={{ width: 'min(88vw, 360px)' }}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <Text strong>Notificaciones</Text>
        <div className="flex items-center gap-1">
          <Button
            type="text"
            size="small"
            icon={<ReloadOutlined />}
            aria-label="Actualizar notificaciones"
            onClick={() => refresh()}
            loading={loading}
          />
          <Button type="link" size="small" disabled={unreadCount === 0} onClick={markAllRead}>
            Marcar todas leídas
          </Button>
        </div>
      </div>

      {error && (
        <div className="mb-3 flex items-center justify-between gap-2">
          <Text type="danger" className="text-xs">
            {error}
          </Text>
          <Button size="small" onClick={() => refresh()}>
            Reintentar
          </Button>
        </div>
      )}

      {loading && items.length === 0 ? (
        <div className="flex justify-center py-6">
          <Spin />
        </div>
      ) : items.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No tienes notificaciones" />
      ) : (
        <div className="max-h-96 overflow-y-auto">
          {items.map((item) => (
            <div
              key={item.id}
              className={`border-t border-gray-200 py-3 ${item.readAt ? '' : 'bg-gray-50'}`}
            >
              <div className="flex items-start gap-2">
                {!item.readAt && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-teal-600" />}
                <div className="min-w-0 flex-1">
                  <Text strong={!item.readAt}>{item.title}</Text>
                  <div>
                    <Text type="secondary" className="break-words text-xs">
                      {item.message}
                    </Text>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <Text type="secondary" className="text-xs">
                      {dayjs(item.createdAt).format('DD/MM/YYYY HH:mm')}
                    </Text>
                    {!item.readAt && (
                      <Button type="link" size="small" onClick={() => markRead(item)}>
                        Marcar leída
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <Popover
      content={content}
      trigger="click"
      placement="bottomRight"
      open={open}
      onOpenChange={handleOpenChange}
    >
      <Badge count={unreadCount} overflowCount={99}>
        <Button
          type="text"
          aria-label={unreadCount ? `Notificaciones, ${unreadCount} sin leer` : 'Notificaciones'}
          icon={<BellOutlined />}
        />
      </Badge>
    </Popover>
  );
}
