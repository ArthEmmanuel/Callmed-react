import { useCallback, useEffect, useRef, useState } from "react";
import AuthScreen from "./components/auth/AuthScreen.jsx";
import AdminDashboard from "./components/admin/AdminDashboard.jsx";
import CarePortal from "./components/dashboard/CarePortal.jsx";
import Button from "./components/ui/Button.jsx";
import Feedback from "./components/ui/Feedback.jsx";
import { useAccessibility } from "./accessibility/AccessibilityContext.jsx";
import { callmedIcon } from "./brandAssets.js";
import {
  clearAppExitConfirmation,
  confirmAppExit,
  continueConfirmedAppExit,
  getCallMedHistoryEntry,
  initializeCallMedHistory,
  pushCallMedHistoryEntry,
  replaceCallMedHistoryEntry,
} from "./utils/browserHistory.js";
import {
  authenticate,
  getCurrentProfile,
  getStoredUser,
  logout,
  registerAccount,
} from "./services/auth.js";
import { userRole } from "./utils/user.js";
import { apiRequest } from "./api.js";

export default function App() {
  const { syncAccount, flushAccountPreferences } = useAccessibility();
  const [session, setSession] = useState(null);
  const [booting, setBooting] = useState(
    Boolean(localStorage.getItem("callmed_token")),
  );
  const [authMode, setAuthMode] = useState("login");
  const [authError, setAuthError] = useState("");
  const [authNotice, setAuthNotice] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [demoLoginEnabled, setDemoLoginEnabled] = useState(false);
  const registrationDirtyRef = useRef(false);
  const authModeRef = useRef(authMode);
  authModeRef.current = authMode;

  const reportRegistrationDirty = useCallback((dirty) => {
    registrationDirtyRef.current = dirty;
  }, []);

  useEffect(() => {
    if (booting || session) return undefined;

    initializeCallMedHistory("auth", "anonymous", "login");
    setAuthMode("login");

    function handlePopState(event) {
      if (continueConfirmedAppExit()) return;

      const entry = getCallMedHistoryEntry(event.state);
      if (
        entry?.area === "auth" &&
        entry.identity === "anonymous" &&
        ["login", "cadastro"].includes(entry.mode)
      ) {
        if (
          entry.kind === "root" &&
          entry.mode === "login" &&
          authModeRef.current === "login"
        ) {
          if (window.confirm("Deseja sair do CallMed?")) {
            confirmAppExit();
          } else {
            clearAppExitConfirmation();
            pushCallMedHistoryEntry({
              area: "auth",
              identity: "anonymous",
              mode: "login",
              kind: "guard",
            });
          }
          return;
        }

        if (
          authModeRef.current === "cadastro" &&
          entry.mode === "login" &&
          registrationDirtyRef.current &&
          !window.confirm(
            "Há dados de cadastro não salvos. Deseja descartá-los?",
          )
        ) {
          window.history.forward();
          return;
        }
        if (entry.mode === "login") registrationDirtyRef.current = false;
        clearAppExitConfirmation();
        setAuthMode(entry.mode);
        return;
      }

      initializeCallMedHistory("auth", "anonymous", "login");
      registrationDirtyRef.current = false;
      setAuthMode("login");
    }

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [booting, session]);

  useEffect(() => {
    const handleUnauthorized = () => {
      setSession(null);
      setAuthMode("login");
      setAuthNotice("Sua sessão expirou. Entre novamente para continuar.");
    };
    window.addEventListener("callmed:unauthorized", handleUnauthorized);
    return () =>
      window.removeEventListener("callmed:unauthorized", handleUnauthorized);
  }, []);

  useEffect(() => {
    let active = true;
    apiRequest("/public-config")
      .then((config) => {
        if (active) setDemoLoginEnabled(config?.demoLoginEnabled === true);
      })
      .catch(() => {
        if (active) setDemoLoginEnabled(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!localStorage.getItem("callmed_token")) {
      setBooting(false);
      return undefined;
    }

    let legacyUserId = null;
    try {
      legacyUserId = JSON.parse(
        localStorage.getItem("callmed_user") || "null",
      )?.id;
    } catch {}

    let active = true;
    getCurrentProfile(legacyUserId)
      .then((profile) => {
        if (active) {
          localStorage.setItem("callmed_user", JSON.stringify(profile));
          setSession({ user: profile });
        }
      })
      .catch((error) => {
        if (!active) return;
        const storedUser = getStoredUser();
        const transient =
          error?.code === "API_CONNECTION_ERROR" ||
          error?.code === "API_TIMEOUT";
        if (storedUser && transient) {
          setSession({ user: storedUser });
          setAuthNotice(
            "Não foi possível validar sua sessão agora. Exibindo os dados salvos; tente novamente em instantes.",
          );
          return;
        }
        logout();
        setAuthNotice(
          error?.message || "Não foi possível validar sua sessão. Entre novamente.",
        );
      })
      .finally(() => {
        if (active) setBooting(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleLogin(eventOrCredentials) {
    const isDemoLogin =
      typeof eventOrCredentials?.demoRole === "string" &&
      typeof eventOrCredentials?.apiBaseUrl === "string";
    const isQuickLogin =
      isDemoLogin ||
      typeof eventOrCredentials?.email === "string" &&
        typeof eventOrCredentials?.password === "string";
    if (!isQuickLogin) eventOrCredentials.preventDefault();
    setAuthError("");
    setAuthNotice("");
    setAuthBusy(true);
    const form = isQuickLogin
      ? null
      : new FormData(eventOrCredentials.currentTarget);
    const email = String(
      isDemoLogin
        ? ""
        : isQuickLogin
          ? eventOrCredentials.email
          : form.get("email") || "",
    ).trim();
    const password = String(
      isDemoLogin
        ? ""
        : isQuickLogin
          ? eventOrCredentials.password
          : form.get("password") || "",
    );
    const apiBaseUrl = isQuickLogin ? eventOrCredentials.apiBaseUrl : undefined;
    const demoRole = isDemoLogin ? eventOrCredentials.demoRole : undefined;
    try {
      setSession({
        user: await authenticate(email, password, apiBaseUrl, demoRole),
      });
    } catch (error) {
      setAuthError(error.message);
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleRegistration(event) {
    event.preventDefault();
    setAuthError("");
    setAuthNotice("");
    setAuthBusy(true);
    const form = new FormData(event.currentTarget);
    const accountType = String(form.get("accountType") || "paciente");
    const payload = {
      nome: String(form.get("name") || "").trim(),
      email: String(form.get("email") || "").trim(),
      senha: String(form.get("password") || ""),
      tipo: accountType === "medico" ? "clinica" : "paciente",
    };

    if (accountType === "medico") {
      payload.tipoClinica = "medico";
      payload.especialidade = String(form.get("specialty") || "");
      payload.crm = String(form.get("crm") || "").trim();
    }

    try {
      setSession({ user: await registerAccount(payload) });
    } catch (error) {
      setAuthError(error.message);
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleLogout() {
    try {
      await flushAccountPreferences();
    } catch {}
    clearAppExitConfirmation();
    logout();
    setSession(null);
    setAuthMode("login");
    setAuthNotice("Você saiu da sua conta.");
  }

  function handleUserUpdate(user) {
    setSession({ user });
    localStorage.setItem("callmed_user", JSON.stringify(user));
  }

  const handleAuthModeChange = useCallback(
    (mode) => {
      if (!["login", "cadastro"].includes(mode) || mode === authMode) return;
      clearAppExitConfirmation();
      const entry = {
        area: "auth",
        identity: "anonymous",
        mode,
        kind: "mode",
      };
      if (authMode === "cadastro" && mode === "login") {
        replaceCallMedHistoryEntry(entry);
        registrationDirtyRef.current = false;
      } else {
        pushCallMedHistoryEntry(entry);
      }
      setAuthMode(mode);
      setAuthError("");
      setAuthNotice("");
    },
    [authMode],
  );

  const role = session ? userRole(session.user) : null;
  useEffect(() => {
    syncAccount(session?.user?.usuarioId || session?.user?.id || null);
  }, [session?.user?.id, session?.user?.usuarioId, syncAccount]);

  useEffect(() => {
    const route = session
      ? {
          paciente: "/paciente",
          medico: "/profissional",
          admin: "/admin",
        }[role] || "/"
      : "/";
    if (window.location.pathname !== route) {
      window.history.replaceState(window.history.state, "", route);
    }
  }, [role, session]);

  if (booting) {
    return (
      <main className="loading-screen" aria-live="polite" id="conteudo" tabIndex={-1}>
        <img aria-hidden="true" alt="" className="brand-mark" src={callmedIcon} />
        <p>Conectando à sua conta...</p>
      </main>
    );
  }

  if (!session) {
    return (
      <AuthScreen
        busy={authBusy}
        demoLoginEnabled={demoLoginEnabled}
        error={authError}
        mode={authMode}
        notice={authNotice}
        onLogin={handleLogin}
        onRegistrationDirtyChange={reportRegistrationDirty}
        onRegister={handleRegistration}
        setMode={handleAuthModeChange}
      />
    );
  }

  if (role === "admin") {
    return <AdminDashboard onLogout={handleLogout} user={session.user} />;
  }
  if (role !== "paciente" && role !== "medico") {
    return (
      <main className="loading-screen" aria-live="polite" id="conteudo" tabIndex={-1}>
        <p>Não foi possível identificar o perfil desta conta. Entre novamente ou fale com o suporte.</p>
        <Feedback kind="error">
          O painel foi bloqueado porque o tipo de conta não foi reconhecido.
        </Feedback>
        <Button onClick={handleLogout} type="button">
          Sair da conta
        </Button>
      </main>
    );
  }

  return (
    <CarePortal
      onLogout={handleLogout}
      onUserUpdate={handleUserUpdate}
      role={role}
      user={session.user}
    />
  );
}
