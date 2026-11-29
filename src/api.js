const API_URL = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV
    ? "http://127.0.0.1:5000/api"
    : "https://callmed-backend.up.railway.app/api")
).replace(/\/+$/, "");
const API_URL_STORAGE_KEY = "callmed_api_url";
const DEMO_SESSION_STORAGE_KEY = "callmed_demo_session";
const API_TIMEOUT_MS = 15000;

export async function apiRequest(path, options = {}) {
  const { apiBaseUrl, ...requestOptions } = options;
  const headers = {
    Accept: "application/json",
    "Content-Type": "application/json",
    ...options.headers,
  };
  const token = localStorage.getItem("callmed_token");
  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
    const activeApiUrl =
      apiBaseUrl || localStorage.getItem(API_URL_STORAGE_KEY) || API_URL;
    response = await fetch(`${activeApiUrl}${path}`, {
      ...requestOptions,
      headers,
      signal: controller.signal,
    });
  } catch (error) {
    clearTimeout(timeout);
    if (error?.name === "AbortError") {
      const timeoutError = new Error(
        "A API demorou para responder. Tente novamente.",
      );
      timeoutError.code = "API_TIMEOUT";
      throw timeoutError;
    }
    const connectionError = new Error(
      "Não foi possível conectar à API. Verifique a URL do backend e sua conexão.",
    );
    connectionError.code = "API_CONNECTION_ERROR";
    throw connectionError;
  } finally {
    clearTimeout(timeout);
  }

  const data =
    response.status === 204 ? null : await response.json().catch(() => null);
  if (response.status === 401) {
    if (token) {
      clearSession();
      window.dispatchEvent(new Event("callmed:unauthorized"));
    }
    const error = new Error(data?.erro || "Sessão expirada. Entre novamente.");
    error.status = response.status;
    error.code = "API_AUTH_ERROR";
    throw error;
  }
  if (response.status === 403) {
    const error = new Error(data?.erro || "Acesso não autorizado.");
    error.status = response.status;
    error.code = "API_FORBIDDEN";
    throw error;
  }
  if (response.status === 404) {
    const error = new Error(data?.erro || "Recurso não encontrado.");
    error.status = response.status;
    error.code = "API_NOT_FOUND";
    throw error;
  }
  if (!response.ok) {
    const error = new Error(
      data?.erro || "Não foi possível concluir a solicitação.",
    );
    error.status = response.status;
    error.code = "API_ERROR";
    throw error;
  }
  return data;
}

export function saveSession(result, apiBaseUrl) {
  if (!result?.token || !result?.usuario) {
    throw new Error("A API não retornou os dados necessários para iniciar a sessão.");
  }
  localStorage.setItem("callmed_token", result.token);
  localStorage.setItem("callmed_user", JSON.stringify(result.usuario));
  if (apiBaseUrl) {
    localStorage.setItem(API_URL_STORAGE_KEY, apiBaseUrl);
  } else {
    localStorage.removeItem(API_URL_STORAGE_KEY);
  }
  return result.usuario;
}

export function clearSession() {
  localStorage.removeItem("callmed_token");
  localStorage.removeItem("callmed_user");
  localStorage.removeItem(API_URL_STORAGE_KEY);
  localStorage.removeItem(DEMO_SESSION_STORAGE_KEY);
}
