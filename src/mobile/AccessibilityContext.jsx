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
  const generationRef = useRef(0);
  const preferencesVersionRef = useRef(0);
  const saveTimerRef = useRef(null);
  const accountWriteRef = useRef(Promise.resolve());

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

  const persistAccount = useCallback((
    next,
    ownerId,
    expectedGeneration = generationRef.current,
  ) => {
    if (!ownerId || String(ownerIdRef.current) !== String(ownerId)) {
      return Promise.resolve();
    }
    const write = accountWriteRef.current.catch(() => {}).then(async () => {
      if (
        expectedGeneration !== generationRef.current ||
        String(ownerIdRef.current) !== String(ownerId)
      ) return;
      setSyncStatus("syncing");
      setSyncError("");
      try {
        await apiRequest("/preferencias/acessibilidade", {
          method: "PUT",
          body: JSON.stringify({ preferences: next }),
        });
        if (
          expectedGeneration !== generationRef.current ||
          String(ownerIdRef.current) !== String(ownerId)
        ) return;
        setSyncStatus("saved");
      } catch (error) {
        if (
          expectedGeneration !== generationRef.current ||
          String(ownerIdRef.current) !== String(ownerId)
        ) return;
        setSyncError(error.message);
        setSyncStatus("error");
      }
    });
    accountWriteRef.current = write;
    return write;
  }, []);

  const updatePreferences = useCallback(
    (updates) => {
      const next = normalizeAccessibilityPreferences({
        ...preferencesRef.current,
        ...updates,
      });
      preferencesRef.current = next;
      preferencesVersionRef.current += 1;
      setPreferences(next);
      persistDevice(next);
      const ownerId = ownerIdRef.current;
      if (ownerId) {
        const generation = generationRef.current;
        setSyncStatus("pending");
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        saveTimerRef.current = setTimeout(
          () => {
            saveTimerRef.current = null;
            void persistAccount(next, ownerId, generation);
          },
          350,
        );
      }
    },
    [persistAccount, persistDevice],
  );

  const resetPreferences = useCallback(() => {
    updatePreferences({ ...DEFAULT_ACCESSIBILITY_PREFERENCES });
  }, [updatePreferences]);

  const flushAccountPreferences = useCallback(async () => {
    const ownerId = ownerIdRef.current;
    if (!ownerId) return;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
      await persistAccount(
        preferencesRef.current,
        ownerId,
        generationRef.current,
      );
      return;
    }
    await accountWriteRef.current;
  }, [persistAccount]);

  const syncAccount = useCallback(
    async (ownerId) => {
      const generation = ++generationRef.current;
      const normalizedOwnerId = ownerId == null ? null : String(ownerId);
      if (
        saveTimerRef.current &&
        String(ownerIdRef.current) !== String(normalizedOwnerId)
      ) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      ownerIdRef.current = normalizedOwnerId;
      if (!normalizedOwnerId) {
        setSyncStatus("device");
        setSyncError("");
        return;
      }
      const preferencesVersion = preferencesVersionRef.current;
      setSyncStatus("syncing");
      setSyncError("");
      try {
        const result = await apiRequest("/preferencias/acessibilidade");
        if (generation !== generationRef.current) return;
        if (result?.preferences) {
          if (preferencesVersionRef.current !== preferencesVersion) {
            if (saveTimerRef.current) {
              clearTimeout(saveTimerRef.current);
              saveTimerRef.current = null;
            }
            await persistAccount(
              preferencesRef.current,
              normalizedOwnerId,
              generation,
            );
            return;
          }
          const fromAccount = normalizeAccessibilityPreferences(
            result.preferences,
          );
          preferencesRef.current = fromAccount;
          setPreferences(fromAccount);
          const deviceSaved = await persistDevice(fromAccount);
          if (generation === generationRef.current) {
            setSyncStatus(deviceSaved ? "saved" : "device-error");
          }
        } else {
          await persistAccount(
            preferencesRef.current,
            normalizedOwnerId,
            generation,
          );
        }
      } catch (error) {
        if (generation !== generationRef.current) return;
        setSyncError(error.message);
        setSyncStatus("error");
      }
    },
    [persistAccount, persistDevice],
  );

  useEffect(() => {
    let active = true;
    readDevicePreferences().then((stored) => {
      if (active && ownerIdRef.current === null) {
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
      flushAccountPreferences,
    }),
    [
      preferences,
      syncStatus,
      syncError,
      updatePreferences,
      resetPreferences,
      flushAccountPreferences,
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
