import {
  apiRequest,
  clearSession,
  saveSession,
} from "../api.js";

export function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("callmed_user") || "null");
  } catch {
    clearSession();
    return null;
  }
}

export async function getCurrentProfile(legacyUserId) {
  try {
    return await apiRequest("/auth/me");
  } catch (error) {
    if (error.status !== 404 || legacyUserId == null) throw error;
    return apiRequest(`/perfil/${encodeURIComponent(legacyUserId)}`);
  }
}

const PROFILE_RETRY_CODES = new Set([
  "API_CONNECTION_ERROR",
  "API_TIMEOUT",
  "API_NOT_FOUND",
]);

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
    const user = saveSession(result);

    let profile = user;
    try {
      profile = (await getCurrentProfile(user.id)) || user;
    } catch (error) {
      // O login já devolveu um usuário válido. Falhas transitórias na consulta
      // de perfil não devem desfazer uma autenticação bem-sucedida.
      if (!PROFILE_RETRY_CODES.has(error.code)) throw error;
    }
    localStorage.setItem("callmed_user", JSON.stringify(profile));
    return profile;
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
