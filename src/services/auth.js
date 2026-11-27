import { apiRequest, clearSession, saveSession } from "../api.js";

export function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("callmed_user") || "null");
  } catch {
    clearSession();
    return null;
  }
}

export async function getCurrentProfile(userId) {
  return apiRequest(`/perfil/${encodeURIComponent(userId)}`);
}

export async function authenticate(email, password) {
  clearSession();
  try {
    const result = await apiRequest("/login", {
      method: "POST",
      body: JSON.stringify({ email, senha: password }),
    });
    const user = saveSession(result);
    const profile = await getCurrentProfile(user.id);
    return { ...user, ...profile };
  } catch (error) {
    clearSession();
    throw error;
  }
}

export async function registerAccount(payload) {
  try {
    await apiRequest("/cadastro", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return await authenticate(payload.email, payload.senha);
  } catch (error) {
    clearSession();
    throw error;
  }
}

export function logout() {
  clearSession();
}
