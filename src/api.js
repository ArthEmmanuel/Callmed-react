const API_URL = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV
    ? "http://127.0.0.1:5000/api"
    : "https://callmed-backend.onrender.com/api")
).replace(/\/+$/, "");

export async function apiRequest(path, options = {}) {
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
  try {
    response = await fetch(`${API_URL}${path}`, { ...options, headers });
  } catch {
    throw new Error(
      "Não foi possível conectar à API. Verifique a URL do backend e sua conexão.",
    );
  }

  const data =
    response.status === 204 ? null : await response.json().catch(() => null);
  if (response.status === 401) {
    if (token) {
      localStorage.removeItem("callmed_token");
      localStorage.removeItem("callmed_user");
      window.dispatchEvent(new Event("callmed:unauthorized"));
    }
    throw new Error(data?.erro || "Sessão expirada. Entre novamente.");
  }
  if (!response.ok) {
    throw new Error(data?.erro || "Não foi possível concluir a solicitação.");
  }
  return data;
}

export function saveSession(result) {
  if (!result?.token || !result?.usuario) {
    throw new Error("A API não retornou os dados necessários para iniciar a sessão.");
  }
  localStorage.setItem("callmed_token", result.token);
  localStorage.setItem("callmed_user", JSON.stringify(result.usuario));
  return result.usuario;
}

export function clearSession() {
  localStorage.removeItem("callmed_token");
  localStorage.removeItem("callmed_user");
}
