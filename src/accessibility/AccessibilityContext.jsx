import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { apiRequest } from "../api.js";
import {
  ACCESSIBILITY_STORAGE_KEY,
  DEFAULT_ACCESSIBILITY_PREFERENCES,
  applyAccessibilityPreferences,
  normalizeAccessibilityPreferences,
} from "../utils/accessibility.js";

const AccessibilityContext = createContext(null);

function readDevicePreferences() {
  try {
    return normalizeAccessibilityPreferences(
      JSON.parse(
        window.localStorage.getItem(ACCESSIBILITY_STORAGE_KEY) || "null",
      ),
    );
  } catch {
    return { ...DEFAULT_ACCESSIBILITY_PREFERENCES };
  }
}

export function AccessibilityProvider({ children }) {
  const [preferences, setPreferences] = useState(readDevicePreferences);
  const [syncStatus, setSyncStatus] = useState("device");
  const [syncError, setSyncError] = useState("");
  const [accountId, setAccountId] = useState(null);
  const preferencesRef = useRef(preferences);
  const accountIdRef = useRef(null);
  const generationRef = useRef(0);
  const saveTimerRef = useRef(null);

  preferencesRef.current = preferences;

  useLayoutEffect(() => {
    applyAccessibilityPreferences(preferences);
  }, [preferences]);

  const persistAccount = useCallback(async (next, ownerId) => {
    if (!ownerId) return;
    setSyncStatus("syncing");
    setSyncError("");
    try {
      await apiRequest("/preferencias/acessibilidade", {
        method: "PUT",
        body: JSON.stringify({ preferences: next }),
      });
      setSyncStatus("saved");
    } catch (error) {
      setSyncError(error.message);
      setSyncStatus("error");
    }
  }, []);

  const persistDevice = useCallback((next) => {
    try {
      window.localStorage.setItem(
        ACCESSIBILITY_STORAGE_KEY,
        JSON.stringify(next),
      );
      return true;
    } catch {
      setSyncError(
        "As preferências foram aplicadas, mas não puderam ser salvas neste dispositivo.",
      );
      setSyncStatus("device-error");
      return false;
    }
  }, []);

  const updatePreferences = useCallback(
    (updates) => {
      const next = normalizeAccessibilityPreferences({
        ...preferencesRef.current,
        ...updates,
      });
      preferencesRef.current = next;
      setPreferences(next);
      persistDevice(next);
      const ownerId = accountIdRef.current;
      if (ownerId) {
        setSyncStatus("pending");
        if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = window.setTimeout(
          () => persistAccount(next, ownerId),
          350,
        );
      }
    },
    [persistAccount, persistDevice],
  );

  const resetPreferences = useCallback(() => {
    updatePreferences({ ...DEFAULT_ACCESSIBILITY_PREFERENCES });
  }, [updatePreferences]);

  const syncAccount = useCallback(async (ownerId) => {
    const generation = ++generationRef.current;
    if (!ownerId) {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      accountIdRef.current = null;
      setAccountId(null);
      setSyncStatus("device");
      setSyncError("");
      return;
    }

    accountIdRef.current = ownerId;
    setAccountId(ownerId);
    setSyncStatus("syncing");
    setSyncError("");
    try {
      const result = await apiRequest("/preferencias/acessibilidade");
      if (generation !== generationRef.current) return;
      if (result?.preferences) {
        const fromAccount = normalizeAccessibilityPreferences(result.preferences);
        preferencesRef.current = fromAccount;
        setPreferences(fromAccount);
        try {
          window.localStorage.setItem(
            ACCESSIBILITY_STORAGE_KEY,
            JSON.stringify(fromAccount),
          );
          setSyncStatus("saved");
        } catch {
          setSyncError(
            "As preferências da conta foram aplicadas, mas não puderam ser salvas neste dispositivo.",
          );
          setSyncStatus("device-error");
        }
      } else {
        await persistAccount(preferencesRef.current, ownerId);
      }
    } catch (error) {
      if (generation !== generationRef.current) return;
      setSyncError(error.message);
      setSyncStatus("error");
    }
  }, [persistAccount]);

  useLayoutEffect(
    () => () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    },
    [],
  );

  useLayoutEffect(() => {
    function retryAfterReconnect() {
      if (accountIdRef.current) {
        persistAccount(preferencesRef.current, accountIdRef.current);
      }
    }
    window.addEventListener("online", retryAfterReconnect);
    return () => window.removeEventListener("online", retryAfterReconnect);
  }, [persistAccount]);

  const value = useMemo(
    () => ({
      preferences,
      syncStatus,
      syncError,
      updatePreferences,
      resetPreferences,
      syncAccount,
    }),
    [
      preferences,
      syncStatus,
      syncError,
      updatePreferences,
      resetPreferences,
      syncAccount,
    ],
  );
  return (
    <AccessibilityContext.Provider value={value}>
      {children}
    </AccessibilityContext.Provider>
  );
}

export function useAccessibility() {
  const context = useContext(AccessibilityContext);
  if (!context) {
    throw new Error(
      "useAccessibility deve ser usado dentro de AccessibilityProvider.",
    );
  }
  return context;
}
