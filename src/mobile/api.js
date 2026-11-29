import * as SecureStore from "expo-secure-store";
import { DeviceEventEmitter } from "react-native";

const API_URL = (
  process.env.EXPO_PUBLIC_API_URL ||
  (__DEV__
    ? "http://10.0.2.2:5000/api"
    : "https://callmed-backend.up.railway.app/api")
).replace(/\/+$/, "");
const TOKEN_KEY = "callmed_token";
const USER_KEY = "callmed_user";
const API_TIMEOUT_MS = 15000;

export async function apiRequest(path, options = {}) {
  const token = await SecureStore.getItemAsync(TOKEN_KEY);
  const headers = {
    Accept: "application/json",
    "Content-Type": "application/json",
    ...options.headers,
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    });
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new Error("A API demorou para responder. Tente novamente.");
    }
    throw new Error(
      "Não foi possível conectar à API. Verifique a URL do backend e a conexão de rede.",
    );
  } finally {
    clearTimeout(timeout);
  }

  const data =
    response.status === 204 ? null : await response.json().catch(() => null);
  if (response.status === 401) {
    await clearSession();
    DeviceEventEmitter.emit("callmed:unauthorized");
    const error = new Error(data?.erro || "Sessão expirada. Entre novamente.");
    error.status = response.status;
    throw error;
  }
  if (!response.ok) {
    const error = new Error(
      data?.erro || "Não foi possível concluir a solicitação.",
    );
    error.status = response.status;
    throw error;
  }
  return data;
}

export async function saveSession(result) {
  if (!result?.token || !result?.usuario) {
    throw new Error("A API não retornou os dados necessários para iniciar a sessão.");
  }
  await SecureStore.setItemAsync(TOKEN_KEY, result.token);
  await SecureStore.setItemAsync(USER_KEY, JSON.stringify(result.usuario));
  return result.usuario;
}

export async function getStoredSession() {
  const [token, serializedUser] = await Promise.all([
    SecureStore.getItemAsync(TOKEN_KEY),
    SecureStore.getItemAsync(USER_KEY),
  ]);
  if (!token) return null;
  try {
    return { token, user: serializedUser ? JSON.parse(serializedUser) : null };
  } catch {
    return { token, user: null };
  }
}

export async function saveUserProfile(user) {
  if (!user || typeof user !== "object") return;
  await SecureStore.setItemAsync(USER_KEY, JSON.stringify(user));
}

export async function getCurrentProfile(legacyUserId) {
  try {
    return await apiRequest("/auth/me");
  } catch (error) {
    if (error.status !== 404 || legacyUserId == null) throw error;
    return apiRequest(`/perfil/${encodeURIComponent(legacyUserId)}`);
  }
}

export async function clearSession() {
  await Promise.all([
    SecureStore.deleteItemAsync(TOKEN_KEY),
    SecureStore.deleteItemAsync(USER_KEY),
  ]);
}
