import {
  apiRequest,
  clearSession,
  isDemoSession,
  saveSession,
} from "../api.js";

export { isDemoSession };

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

export async function authenticate(email, password, apiBaseUrl, demoRole) {
  clearSession();
  try {
    const loginPath = demoRole
      ? `/demo-login/${encodeURIComponent(demoRole)}`
      : "/login";
    const result = await apiRequest(loginPath, {
      method: "POST",
      body: JSON.stringify(demoRole ? {} : { email, senha: password }),
      ...(apiBaseUrl ? { apiBaseUrl } : {}),
    });
    const user = saveSession(result, apiBaseUrl);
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
