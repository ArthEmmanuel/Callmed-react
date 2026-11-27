import { useEffect, useState } from "react";
import AuthScreen from "./components/auth/AuthScreen.jsx";
import AdminDashboard from "./components/admin/AdminDashboard.jsx";
import CarePortal from "./components/dashboard/CarePortal.jsx";
import { DEMO_MODE } from "./constants/demoAccounts.js";
import {
  authenticate,
  getCurrentProfile,
  getStoredUser,
  isDemoSession,
  logout,
  registerAccount,
} from "./services/auth.js";
import { userRole } from "./utils/user.js";

export default function App() {
  const [session, setSession] = useState(null);
  const [booting, setBooting] = useState(
    Boolean(localStorage.getItem("callmed_token")),
  );
  const [authMode, setAuthMode] = useState("login");
  const [authError, setAuthError] = useState("");
  const [authNotice, setAuthNotice] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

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
    const storedUser = getStoredUser();
    if (!localStorage.getItem("callmed_token") || !storedUser?.id) {
      setBooting(false);
      return undefined;
    }

    let active = true;
    getCurrentProfile(storedUser.id)
      .then((profile) => {
        if (active) setSession({ user: { ...storedUser, ...profile } });
      })
      .catch(() => {
        if (active) {
          logout();
          setAuthNotice("Não foi possível validar sua sessão. Entre novamente.");
        }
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

  function handleLogout() {
    logout();
    setSession(null);
    setAuthMode("login");
    setAuthNotice("Você saiu da sua conta.");
  }

  function handleUserUpdate(user) {
    setSession({ user });
    localStorage.setItem("callmed_user", JSON.stringify(user));
  }

  if (booting) {
    return (
      <main className="loading-screen" aria-live="polite">
        <div aria-hidden="true" className="brand-mark">
          C
        </div>
        <p>Conectando à sua conta...</p>
      </main>
    );
  }

  if (!session) {
    return (
      <AuthScreen
        busy={authBusy}
        error={authError}
        mode={authMode}
        notice={authNotice}
        onLogin={handleLogin}
        onRegister={handleRegistration}
        setMode={(mode) => {
          setAuthMode(mode);
          setAuthError("");
          setAuthNotice("");
        }}
      />
    );
  }

  const role = userRole(session.user);
  const demoSession = isDemoSession();
  const demoNotice =
    DEMO_MODE === "database"
      ? "Conta de exemplo conectada ao banco do projeto; alterações são persistentes."
      : "Demonstração local com dados fictícios; alterações são temporárias.";
  if (role === "admin") {
    return (
      <>
        {demoSession && (
          <aside className="sandbox-session-banner" role="status">
            {demoNotice}
          </aside>
        )}
        <AdminDashboard onLogout={handleLogout} user={session.user} />
      </>
    );
  }

  return (
    <>
      {demoSession && (
        <aside className="sandbox-session-banner" role="status">
          {demoNotice}
        </aside>
      )}
      <CarePortal
        onLogout={handleLogout}
        onUserUpdate={handleUserUpdate}
        role={role}
        user={session.user}
      />
    </>
  );
}
