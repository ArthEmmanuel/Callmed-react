import { apiRequest } from "../api.js";

export function getNotifications() {
  return apiRequest("/notificacoes");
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
