export async function markNotificationRead({
  apiRequest,
  notification,
  setError,
  setNotifications,
  setNotificationCount,
}) {
  if (notification?.lida) return;
  setError("");
  try {
    await apiRequest(
      `/notificacoes/${encodeURIComponent(notification.id)}/lida`,
      { method: "PATCH" },
    );
    setNotifications((current) =>
      current.map((item) =>
        item.id === notification.id
          ? { ...item, lida: true, lidaEm: new Date().toISOString() }
          : item,
      ),
    );
    setNotificationCount((current) => Math.max(0, current - 1));
  } catch (error) {
    setError(error.message);
  }
}

export async function markAllNotifications({
  apiRequest,
  setError,
  setNotifications,
  setNotificationCount,
  setNotice,
}) {
  setError("");
  try {
    await apiRequest("/notificacoes", { method: "PUT" });
    setNotifications((current) =>
      current.map((item) => ({ ...item, lida: true })),
    );
    setNotificationCount(0);
    setNotice("Todas as notificações foram marcadas como lidas.");
  } catch (error) {
    setError(error.message);
  }
}
