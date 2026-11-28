import {
  createContext,
  useCallback,
  useContext,
  useEffect,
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
import { speechReader } from "./SpeechReader.js";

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
  const [speechSnapshot, setSpeechSnapshot] = useState(() =>
    speechReader.snapshot(),
  );
  const preferencesRef = useRef(preferences);
  const accountIdRef = useRef(null);
  const generationRef = useRef(0);
  const preferencesVersionRef = useRef(0);
  const saveTimerRef = useRef(null);
  const accountWriteRef = useRef(Promise.resolve());

  preferencesRef.current = preferences;

  useEffect(
    () => speechReader.subscribe(setSpeechSnapshot),
    [],
  );

  useLayoutEffect(() => {
    applyAccessibilityPreferences(preferences);
  }, [preferences]);

  const persistAccount = useCallback((next, ownerId) => {
    const generation = generationRef.current;
    if (!ownerId || String(accountIdRef.current) !== String(ownerId)) {
      return Promise.resolve();
    }
    const write = accountWriteRef.current.catch(() => {}).then(async () => {
      if (
        generation !== generationRef.current ||
        String(accountIdRef.current) !== String(ownerId)
      ) return;
      setSyncStatus("syncing");
      setSyncError("");
      try {
        await apiRequest("/preferencias/acessibilidade", {
          method: "PUT",
          body: JSON.stringify({ preferences: next }),
        });
        if (
          generation !== generationRef.current ||
          String(accountIdRef.current) !== String(ownerId)
        ) return;
        setSyncStatus("saved");
      } catch (error) {
        if (
          generation !== generationRef.current ||
          String(accountIdRef.current) !== String(ownerId)
        ) return;
        setSyncError(error.message);
        setSyncStatus("error");
      }
    });
    accountWriteRef.current = write;
    return write;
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
      preferencesVersionRef.current += 1;
      setPreferences(next);
      persistDevice(next);
      const ownerId = accountIdRef.current;
      if (ownerId) {
        setSyncStatus("pending");
        if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = window.setTimeout(
          () => {
            saveTimerRef.current = null;
            void persistAccount(next, ownerId);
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

  const syncAccount = useCallback(async (ownerId) => {
    const generation = ++generationRef.current;
    const normalizedOwnerId = ownerId == null ? null : String(ownerId);
    const previousOwnerId = accountIdRef.current;
    if (
      saveTimerRef.current &&
      String(previousOwnerId) !== String(normalizedOwnerId)
    ) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    accountIdRef.current = normalizedOwnerId;
    if (!ownerId) {
      setSyncStatus("device");
      setSyncError("");
      speechReader.stop();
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
            window.clearTimeout(saveTimerRef.current);
            saveTimerRef.current = null;
          }
          await persistAccount(preferencesRef.current, normalizedOwnerId);
          return;
        }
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
        await persistAccount(preferencesRef.current, normalizedOwnerId);
      }
    } catch (error) {
      if (generation !== generationRef.current) return;
      setSyncError(error.message);
      setSyncStatus("error");
    }
  }, [persistAccount]);

  const startSpeech = useCallback((text) => {
    return speechReader.start(text);
  }, []);
  const pauseSpeech = useCallback(() => speechReader.pause(), []);
  const resumeSpeech = useCallback(() => speechReader.resume(), []);
  const stopSpeech = useCallback(() => speechReader.stop(), []);

  const flushAccountPreferences = useCallback(async () => {
    const ownerId = accountIdRef.current;
    if (!ownerId) return;
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
      await persistAccount(preferencesRef.current, ownerId);
      return;
    }
    await accountWriteRef.current;
  }, [persistAccount]);

  useLayoutEffect(
    () => () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      speechReader.stop();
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
      flushAccountPreferences,
      speechSnapshot,
      startSpeech,
      pauseSpeech,
      resumeSpeech,
      stopSpeech,
    }),
    [
      preferences,
      syncStatus,
      syncError,
      updatePreferences,
      resetPreferences,
      syncAccount,
      flushAccountPreferences,
      speechSnapshot,
      startSpeech,
      pauseSpeech,
      resumeSpeech,
      stopSpeech,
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
