import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { DeviceEventEmitter } from "react-native";
import {
  apiRequest,
  clearSession,
  getCurrentProfile,
  getStoredSession,
  saveUserProfile,
  saveSession,
} from "./api";
import { useMobileAccessibility } from "./AccessibilityContext";

const SessionContext = createContext(null);

export function SessionProvider({ children }) {
  const { flushAccountPreferences } = useMobileAccessibility();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const subscription = DeviceEventEmitter.addListener(
      "callmed:unauthorized",
      () => setUser(null),
    );
    getStoredSession()
      .then(async (stored) => {
        if (!stored?.token) return;
        const profile = await getCurrentProfile(stored.user?.id);
        if (active) {
          await saveUserProfile(profile);
          setUser(profile);
          DeviceEventEmitter.emit(
            "callmed:accessibility-account",
            profile.usuarioId || profile.id,
          );
        }
      })
      .catch(async (error) => {
        if (!active) return;
        const stored = await getStoredSession();
        const transient =
          error?.code === "API_CONNECTION_ERROR" ||
          error?.code === "API_TIMEOUT";
        if (stored?.user && transient) {
          setUser(stored.user);
          return;
        }
        await clearSession();
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  async function login(email, password) {
    await clearSession();
    const result = await apiRequest("/login", {
      method: "POST",
      body: JSON.stringify({ email: email.trim(), senha: password }),
    });
    await saveSession(result);
    let profile = result.usuario;
    try {
      profile = (await getCurrentProfile(result.usuario?.id)) || profile;
    } catch (error) {
      const retryable =
        error?.code === "API_CONNECTION_ERROR" ||
        error?.code === "API_TIMEOUT" ||
        error?.code === "API_NOT_FOUND";
      if (!retryable) {
        await clearSession();
        throw error;
      }
    }
    await saveUserProfile(profile);
    setUser(profile);
    DeviceEventEmitter.emit(
      "callmed:accessibility-account",
      profile.usuarioId || profile.id,
    );
    return profile;
  }

  async function register(payload) {
    await apiRequest("/cadastro", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return login(payload.email, payload.senha);
  }

  async function logout() {
    try {
      await flushAccountPreferences();
    } catch {}
    await clearSession();
    setUser(null);
    DeviceEventEmitter.emit("callmed:accessibility-account", null);
  }

  const value = useMemo(
    () => ({ user, loading, login, register, logout }),
    [user, loading, flushAccountPreferences],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession deve ser usado dentro de SessionProvider.");
  return session;
}
