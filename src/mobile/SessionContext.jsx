import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { DeviceEventEmitter } from "react-native";
import {
  apiRequest,
  clearSession,
  getStoredSession,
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
        if (!stored?.user?.id) return;
        const profile = await apiRequest(
          `/perfil/${encodeURIComponent(stored.user.id)}`,
        );
        if (active) {
          const restored = { ...stored.user, ...profile };
          setUser(restored);
          DeviceEventEmitter.emit(
            "callmed:accessibility-account",
            restored.usuarioId || restored.id,
          );
        }
      })
      .catch(async () => {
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
    const authenticatedUser = await saveSession(result);
    try {
      const profile = await apiRequest(
        `/perfil/${encodeURIComponent(authenticatedUser.id)}`,
      );
      const userWithProfile = { ...authenticatedUser, ...profile };
      setUser(userWithProfile);
      DeviceEventEmitter.emit(
        "callmed:accessibility-account",
        userWithProfile.usuarioId || userWithProfile.id,
      );
      return userWithProfile;
    } catch (error) {
      await clearSession();
      throw error;
    }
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
