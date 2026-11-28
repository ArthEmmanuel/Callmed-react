import { apiRequest } from "../api.js";

export function getUserSettings() {
  return apiRequest("/configuracoes-usuario");
}

export function createUserSetting(payload) {
  return apiRequest("/configuracoes-usuario", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateUserSetting(settingId, payload) {
  return apiRequest(`/configuracoes-usuario/${encodeURIComponent(settingId)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}
