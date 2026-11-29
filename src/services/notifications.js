import { apiRequest } from "../api.js";

export function getNotifications({ category = "" } = {}) {
  const query = new URLSearchParams();
  if (category) query.set("categoria", category);
  const suffix = query.toString() ? `?${query}` : "";
  return apiRequest(`/notificacoes${suffix}`);
}

export function getUnreadNotificationsCount() {
  return apiRequest("/notificacoes/nao-lidas");
}

export function markNotificationRead(notificationId) {
  return apiRequest(
    `/notificacoes/${encodeURIComponent(notificationId)}/lida`,
    { method: "PATCH" },
  );
}

export function markAllNotificationsRead() {
  return apiRequest("/notificacoes", { method: "PUT" });
}
