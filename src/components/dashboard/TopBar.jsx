import Brand from "../Brand.jsx";
import Button from "../ui/Button.jsx";
import { roleLabel } from "../../utils/user.js";
import { useEffect, useState } from "react";
import {
  getNotifications,
  getUnreadNotificationsCount,
  markAllNotificationsRead,
  markNotificationRead,
} from "../../services/notifications.js";

export default function TopBar({
  user,
  role,
  onLogout,
  notificationRefreshKey = 0,
  onOpenNotification,
  onNotificationsChanged,
}) {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const [notificationError, setNotificationError] = useState("");

  async function loadNotifications() {
    setNotificationError("");
    try {
      const [records, count] = await Promise.all([
        getNotifications(),
        getUnreadNotificationsCount(),
      ]);
      if (!Array.isArray(records)) {
        throw new Error("A API retornou notificações inválidas.");
      }
      setNotifications(records);
      setUnread(Number(count?.nao_lidas || 0));
    } catch (error) {
      setNotificationError(error.message);
    }
  }

  useEffect(() => {
    loadNotifications();
    const interval = window.setInterval(loadNotifications, 60000);
    return () => window.clearInterval(interval);
  }, [notificationRefreshKey, user?.id]);

  async function markRead(notification) {
    if (!notification.lida) {
      try {
        await markNotificationRead(notification.id);
        await loadNotifications();
        onNotificationsChanged?.();
      } catch (error) {
        setNotificationError(error.message);
      }
    }
    if (onOpenNotification && notification?.referenciaId != null) {
      setOpen(false);
      onOpenNotification(notification);
    }
  }

  async function markAll() {
    try {
      await markAllNotificationsRead();
      await loadNotifications();
      onNotificationsChanged?.();
    } catch (error) {
      setNotificationError(error.message);
    }
  }

  return (
    <header className="topbar">
      <Brand />
      <div className="account">
        <div className="notification-center">
          <Button
            aria-expanded={open}
            aria-label={`Notificações, ${unread} não lidas`}
            onClick={() => setOpen((current) => !current)}
            variant="quiet"
            type="button"
          >
            Notificações{unread > 0 ? ` (${unread})` : ""}
          </Button>
          {open && (
            <div className="notification-popover" role="region" aria-label="Central de notificações">
              <div className="notification-heading">
                <strong>Notificações</strong>
                {unread > 0 && (
                  <Button onClick={markAll} type="button" variant="quiet-light">
                    Marcar todas como lidas
                  </Button>
                )}
              </div>
              {notificationError && (
                <p className="notification-error">{notificationError}</p>
              )}
              {notifications.length === 0 ? (
                <p className="notification-empty">
                  Você não possui notificações no momento.
                </p>
              ) : (
                <div className="notification-list">
                  {notifications.map((notification) => (
                    <button
                      aria-label={notification.lida ? notification.titulo : `${notification.titulo}, não lida`}
                      className={notification.lida ? "notification-read" : "notification-unread"}
                      key={notification.id}
                      onClick={() => markRead(notification)}
                      type="button"
                    >
                      <strong>{notification.titulo}</strong>
                      <span>{notification.mensagem}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
        <div className="account-copy">
          <strong>{user.nome}</strong>
          <span>{roleLabel(role)}</span>
        </div>
        <Button onClick={onLogout} variant="quiet" type="button">
          Sair
        </Button>
      </div>
    </header>
  );
}
