import Brand from "../Brand.jsx";
import Button from "../ui/Button.jsx";
import { roleLabel } from "../../utils/user.js";
import { useEffect, useRef, useState } from "react";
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
  const [loading, setLoading] = useState(true);
  const [unread, setUnread] = useState(0);
  const [notificationError, setNotificationError] = useState("");
  const centerRef = useRef(null);

  async function loadNotifications() {
    setNotificationError("");
    setLoading(true);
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
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadNotifications();
    const interval = window.setInterval(loadNotifications, 60000);
    return () => window.clearInterval(interval);
  }, [notificationRefreshKey, user?.id]);

  useEffect(() => {
    if (!open) return undefined;
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setOpen(false);
        centerRef.current?.querySelector("button")?.focus();
      }
    }
    function handlePointerDown(event) {
      if (!centerRef.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [open]);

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
      <Brand symbol />
      <div className="account">
        <div className="notification-center" ref={centerRef}>
          <Button
            aria-controls="notification-popover"
            aria-expanded={open}
            id="notifications-button"
            onClick={() => setOpen((current) => !current)}
            type="button"
            variant="quiet"
          >
            Notificações{unread > 0 ? ` (${unread})` : ""}
            <span className="sr-only">
              {unread > 0 ? `, ${unread} não lidas` : ", nenhuma não lida"}
            </span>
          </Button>
          {open && (
            <div
              aria-busy={loading}
              aria-label="Central de notificações"
              className="notification-popover"
              id="notification-popover"
              role="region"
            >
              <div className="notification-heading">
                <strong>Notificações</strong>
                {unread > 0 && (
                  <Button onClick={markAll} type="button" variant="quiet-light">
                    Marcar todas como lidas
                  </Button>
                )}
              </div>
              {notificationError && (
                <p className="notification-error" role="alert">
                  {notificationError}
                </p>
              )}
              {loading ? (
                <p className="notification-empty">Carregando notificações...</p>
              ) : notifications.length === 0 ? (
                <p className="notification-empty">
                  Você não possui notificações no momento.
                </p>
              ) : (
                <div className="notification-list">
                  {notifications.map((notification) => (
                    <button
                      className={
                        notification.lida
                          ? "notification-read"
                          : "notification-unread"
                      }
                      key={notification.id}
                      onClick={() => markRead(notification)}
                      type="button"
                    >
                      <strong>{notification.titulo}</strong>
                      <span>{notification.mensagem}</span>
                      {!notification.lida && (
                        <span className="sr-only">, não lida</span>
                      )}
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
