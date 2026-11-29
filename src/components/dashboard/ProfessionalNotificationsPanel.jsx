import { useCallback, useEffect, useState } from "react";
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../../services/notifications.js";
import { formatDate } from "../../utils/date.js";
import Button from "../ui/Button.jsx";
import Feedback from "../ui/Feedback.jsx";

const CATEGORY_FILTERS = [
  ["", "Todas"],
  ["solicitacao", "Solicitações"],
  ["confirmacao", "Confirmações"],
  ["reagendamento", "Reagendamentos"],
  ["cancelamento", "Cancelamentos"],
  ["recusa", "Recusas"],
  ["lembrete", "Lembretes"],
  ["bloqueio", "Bloqueios / Agenda"],
];

const CATEGORY_LABELS = {
  solicitacao: "Nova solicitação",
  confirmacao: "Confirmação",
  reagendamento: "Reagendamento",
  cancelamento: "Cancelamento",
  recusa: "Recusa",
  lembrete: "Lembrete",
  bloqueio: "Bloqueio",
  agenda: "Agenda",
};

function formatDateTime(value) {
  if (!value) return "";
  const datePart = String(value).slice(0, 10);
  const timePart = String(value).slice(11, 16);
  return timePart ? `${formatDate(datePart)} às ${timePart}` : formatDate(datePart);
}

export default function ProfessionalNotificationsPanel({
  onOpenNotification,
  onNotificationsChanged,
  refreshKey = 0,
}) {
  const [category, setCategory] = useState("");
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const items = await getNotifications({ category });
      setNotifications(Array.isArray(items) ? items : []);
    } catch (requestError) {
      setError(requestError.message || "Não foi possível carregar as notificações.");
      setNotifications([]);
    } finally {
      setLoading(false);
    }
  }, [category]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const unreadCount = notifications.filter((item) => item.lida !== true).length;

  async function handleMarkRead(notification) {
    if (!notification?.id || notification.lida) return;
    setBusyId(notification.id);
    setError("");
    try {
      await markNotificationRead(notification.id);
      await load();
      onNotificationsChanged?.();
    } catch (requestError) {
      setError(requestError.message || "Não foi possível marcar como lida.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleMarkAll() {
    setMarkingAll(true);
    setError("");
    try {
      await markAllNotificationsRead();
      await load();
      onNotificationsChanged?.();
    } catch (requestError) {
      setError(requestError.message || "Não foi possível marcar todas como lidas.");
    } finally {
      setMarkingAll(false);
    }
  }

  async function openRelated(notification) {
    if (notification && !notification.lida) {
      await handleMarkRead(notification);
    }
    onOpenNotification?.(notification);
  }

  return (
    <section className="panel professional-notifications-panel">
      <div className="section-heading">
        <div>
          <p className="eyebrow">CENTRAL DE AVISOS</p>
          <h2>Notificações profissionais</h2>
          <p>
            Acompanhe novas solicitações, confirmações, cancelamentos, reagendamentos e lembretes da sua agenda.
          </p>
        </div>
        <div className="professional-notifications-header-actions">
          <span className="professional-count-badge" aria-label={`${unreadCount} não lidas`}>
            {unreadCount}
          </span>
          {unreadCount > 0 && (
            <Button
              disabled={markingAll}
              onClick={handleMarkAll}
              type="button"
              variant="quiet-light"
            >
              {markingAll ? "Marcando..." : "Marcar todas como lidas"}
            </Button>
          )}
        </div>
      </div>

      <div className="agenda-quick-filters" role="group" aria-label="Filtrar notificações por categoria">
        {CATEGORY_FILTERS.map(([value, label]) => (
          <button
            aria-pressed={category === value}
            className={category === value ? "active" : ""}
            key={label}
            onClick={() => setCategory(value)}
            type="button"
          >
            {label}
          </button>
        ))}
      </div>

      <Feedback kind="error">{error}</Feedback>

      {loading ? (
        <div aria-live="polite" className="loading-inline">Carregando notificações...</div>
      ) : notifications.length ? (
        <div className="professional-notification-list">
          {notifications.map((item) => {
            const categoryKey = String(item.categoria || item.tipo || "geral").toLowerCase();
            const categoryLabel = CATEGORY_LABELS[categoryKey] || categoryKey;
            const isUnread = item.lida !== true;
            return (
              <article
                className={`professional-notification-card ${isUnread ? "unread" : "read"}`}
                key={item.id}
              >
                <div className="professional-notification-copy">
                  <div className="professional-notification-meta">
                    <span className={`status-pill ${isUnread ? "pending" : "completed"}`}>
                      {isUnread ? "● Não lida" : "✓ Lida"}
                    </span>
                    <span className="professional-category-tag">{categoryLabel}</span>
                    {item.criadoEm && <time>{formatDateTime(item.criadoEm)}</time>}
                  </div>
                  <h3>{item.titulo}</h3>
                  <p>{item.mensagem}</p>
                </div>
                <div className="professional-notification-actions">
                  {item.referenciaId != null && (
                    <Button
                      onClick={() => openRelated(item)}
                      type="button"
                    >
                      {item.referenciaTipo === "agendamento" ? "Ver consulta" : "Abrir agenda"}
                    </Button>
                  )}
                  {isUnread && (
                    <Button
                      disabled={busyId === item.id}
                      onClick={() => handleMarkRead(item)}
                      type="button"
                      variant="quiet-light"
                    >
                      {busyId === item.id ? "Marcando..." : "Marcar como lida"}
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="empty-state">
          Nenhuma notificação encontrada nesta categoria.
        </div>
      )}
    </section>
  );
}
