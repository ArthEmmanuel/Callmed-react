import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { DeviceEventEmitter } from "react-native";
import * as SecureStore from "expo-secure-store";
import { apiRequest } from "./api";
import {
  DEFAULT_ACCESSIBILITY_PREFERENCES,
  normalizeAccessibilityPreferences,
} from "../utils/accessibility.js";

const MOBILE_ACCESSIBILITY_KEY = "callmed_mobile_accessibility_preferences";
const MobileAccessibilityContext = createContext(null);

async function readDevicePreferences() {
  try {
    const stored = await SecureStore.getItemAsync(MOBILE_ACCESSIBILITY_KEY);
    return normalizeAccessibilityPreferences(
      stored ? JSON.parse(stored) : null,
    );
  } catch {
    return { ...DEFAULT_ACCESSIBILITY_PREFERENCES };
  }
}

export function MobileAccessibilityProvider({ children }) {
  const [preferences, setPreferences] = useState({
    ...DEFAULT_ACCESSIBILITY_PREFERENCES,
  });
  const [syncStatus, setSyncStatus] = useState("device");
  const [syncError, setSyncError] = useState("");
  const preferencesRef = useRef(preferences);
  const ownerIdRef = useRef(null);
  const saveTimerRef = useRef(null);

  preferencesRef.current = preferences;

  const persistDevice = useCallback(async (next) => {
    try {
      await SecureStore.setItemAsync(
        MOBILE_ACCESSIBILITY_KEY,
        JSON.stringify(next),
      );
      return true;
    } catch {
      setSyncStatus("device-error");
      setSyncError(
        "As preferências foram aplicadas, mas não puderam ser salvas neste dispositivo.",
      );
      return false;
    }
  }, []);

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

  const updatePreferences = useCallback(
    (updates) => {
      const next = normalizeAccessibilityPreferences({
        ...preferencesRef.current,
        ...updates,
      });
      preferencesRef.current = next;
      setPreferences(next);
      persistDevice(next);
      if (ownerIdRef.current) {
        setSyncStatus("pending");
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        saveTimerRef.current = setTimeout(
          () => persistAccount(next, ownerIdRef.current),
          350,
        );
      }
    },
    [persistAccount, persistDevice],
  );

  const resetPreferences = useCallback(() => {
    updatePreferences({ ...DEFAULT_ACCESSIBILITY_PREFERENCES });
  }, [updatePreferences]);

  const syncAccount = useCallback(
    async (ownerId) => {
      ownerIdRef.current = ownerId;
      if (!ownerId) {
        setSyncStatus("device");
        setSyncError("");
        return;
      }
      setSyncStatus("syncing");
      setSyncError("");
      try {
        const result = await apiRequest("/preferencias/acessibilidade");
        if (result?.preferences) {
          const fromAccount = normalizeAccessibilityPreferences(
            result.preferences,
          );
          preferencesRef.current = fromAccount;
          setPreferences(fromAccount);
          await persistDevice(fromAccount);
          setSyncStatus("saved");
        } else {
          await persistAccount(preferencesRef.current, ownerId);
        }
      } catch (error) {
        setSyncError(error.message);
        setSyncStatus("error");
      }
    },
    [persistAccount, persistDevice],
  );

  useEffect(() => {
    let active = true;
    readDevicePreferences().then((stored) => {
      if (active) {
        preferencesRef.current = stored;
        setPreferences(stored);
      }
    });
    const accountSubscription = DeviceEventEmitter.addListener(
      "callmed:accessibility-account",
      (ownerId) => syncAccount(ownerId),
    );
    const logoutSubscription = DeviceEventEmitter.addListener(
      "callmed:unauthorized",
      () => syncAccount(null),
    );
    return () => {
      active = false;
      accountSubscription.remove();
      logoutSubscription.remove();
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [syncAccount]);

  const value = useMemo(
    () => ({
      preferences,
      syncStatus,
      syncError,
      updatePreferences,
      resetPreferences,
    }),
    [
      preferences,
      syncStatus,
      syncError,
      updatePreferences,
      resetPreferences,
    ],
  );

  return (
    <MobileAccessibilityContext.Provider value={value}>
      {children}
    </MobileAccessibilityContext.Provider>
  );
}

export function useMobileAccessibility() {
  const context = useContext(MobileAccessibilityContext);
  if (!context) {
    throw new Error(
      "useMobileAccessibility deve ser usado dentro de MobileAccessibilityProvider.",
    );
  }
  return context;
}
