import {
  LOCAL_API_URL,
  PRODUCTION_API_URL,
  apiHost,
  resolveApiUrl,
} from "./config/apiUrl.js";

export const API_URL = resolveApiUrl(
  import.meta.env.VITE_API_URL,
  import.meta.env.DEV ? LOCAL_API_URL : PRODUCTION_API_URL,
);
const LEGACY_API_URL_STORAGE_KEY = "callmed_api_url";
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
  const activeApiUrl = apiBaseUrl || API_URL;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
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
      timeoutError.apiUrl = activeApiUrl;
      timeoutError.cause = error;
      throw timeoutError;
    }
    const host = apiHost(activeApiUrl);
    const connectionError = new Error(
      `Não foi possível conectar à API${host ? ` (${host})` : ""}. Verifique a URL do backend e sua conexão.`,
    );
    connectionError.code = "API_CONNECTION_ERROR";
    connectionError.apiUrl = activeApiUrl;
    connectionError.cause = error;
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

export function saveSession(result) {
  if (!result?.token || !result?.usuario) {
    throw new Error("A API não retornou os dados necessários para iniciar a sessão.");
  }
  localStorage.setItem("callmed_token", result.token);
  localStorage.setItem("callmed_user", JSON.stringify(result.usuario));
  // A URL da API é configurada no build; nunca persistir um override antigo
  // que poderia sobreviver a um novo deploy e apontar para backend obsoleto.
  localStorage.removeItem(LEGACY_API_URL_STORAGE_KEY);
  return result.usuario;
}

export function clearSession() {
  localStorage.removeItem("callmed_token");
  localStorage.removeItem("callmed_user");
  localStorage.removeItem(LEGACY_API_URL_STORAGE_KEY);
  localStorage.removeItem(DEMO_SESSION_STORAGE_KEY);
}
