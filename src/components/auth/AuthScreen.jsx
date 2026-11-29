import { useCallback, useEffect, useRef, useState } from "react";
import Brand from "../Brand.jsx";
import Button from "../ui/Button.jsx";
import Feedback from "../ui/Feedback.jsx";
import AccessibilityPanel from "../accessibility/AccessibilityPanel.jsx";
import DoctorFields from "./DoctorFields.jsx";
import {
  DEMO_ACCOUNTS,
  DEMO_API_URL,
  DEMO_MODE,
} from "../../constants/demoAccounts.js";

export default function AuthScreen({
  mode,
  setMode,
  error,
  notice,
  busy,
  demoLoginEnabled = false,
  onLogin,
  onRegistrationDirtyChange,
  onRegister,
}) {
  const registering = mode === "cadastro";
  const demoAccounts = demoLoginEnabled ? DEMO_ACCOUNTS : [];
  const [accountType, setAccountType] = useState("paciente");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [registrationDirty, setRegistrationDirty] = useState(false);
  const [accessibilityOpen, setAccessibilityOpen] = useState(false);
  const accessibilityTriggerRef = useRef(null);

  const closeAccessibility = useCallback(() => {
    setAccessibilityOpen(false);
    window.requestAnimationFrame(() => accessibilityTriggerRef.current?.focus());
  }, []);

  useEffect(() => {
    if (!registering) {
      setRegistrationDirty(false);
      onRegistrationDirtyChange(false);
    }
  }, [onRegistrationDirtyChange, registering]);

  useEffect(() => {
    if (!registering || !registrationDirty) return undefined;
    function warnBeforeUnload(event) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [registering, registrationDirty]);

  function changeMode(nextMode) {
    if (
      registering &&
      registrationDirty &&
      nextMode === "login" &&
      !window.confirm("Há dados de cadastro não salvos. Deseja descartá-los?")
    ) {
      return;
    }
    if (registering) {
      setRegistrationDirty(false);
      onRegistrationDirtyChange(false);
    }
    setMode(nextMode);
  }

  return (
    <main className="auth-layout" id="conteudo" tabIndex={-1}>
      <section className="auth-aside">
        <Brand light />
        <div className="aside-copy">
          <p className="eyebrow">CUIDADO CONECTADO, SEMPRE PERTO</p>
          <h1>Conectando pessoas ao cuidado ideal.</h1>
          <p>
            Mais praticidade para cuidar da sua saúde e estar sempre perto de
            quem cuida de você.
          </p>
        </div>
        <p className="aside-note">Sua saúde merece cuidado em cada detalhe.</p>
      </section>

      <section className="auth-content">
        <div className="auth-card">
          <h2>{registering ? "Crie sua conta" : "Faça login na sua conta"}</h2>
          <p className="auth-intro">
            {registering
              ? "Escolha seu perfil para começar."
              : "Bem-vindo de volta! Estamos felizes em ter você por aqui."}
          </p>
          <button
            aria-haspopup="dialog"
            className="auth-accessibility-link"
            onClick={() => setAccessibilityOpen(true)}
            ref={accessibilityTriggerRef}
            type="button"
          >
            Acessibilidade
          </button>
          <Feedback>{notice}</Feedback>
          <Feedback kind="error">{error}</Feedback>

          {registering ? (
            <form
              key="register"
              className="auth-form"
              onChange={() => {
                if (!registrationDirty) {
                  setRegistrationDirty(true);
                  onRegistrationDirtyChange(true);
                }
              }}
              onSubmit={onRegister}
            >
              <label>
                Perfil
                <select
                  name="accountType"
                  onChange={(event) => setAccountType(event.target.value)}
                  value={accountType}
                >
                  <option value="paciente">Sou paciente</option>
                  <option value="medico">Sou médico(a)</option>
                </select>
              </label>
              <label>
                Nome completo
                <input
                  autoComplete="name"
                  name="name"
                  placeholder="Seu nome"
                  required
                />
              </label>
              <label>
                E-mail
                <input
                  autoComplete="email"
                  name="email"
                  placeholder="Digite seu e-mail"
                  required
                  type="email"
                />
              </label>
              <label>
                Senha
                <input
                  autoComplete="new-password"
                  minLength="8"
                  name="password"
                  placeholder="Mínimo de 8 caracteres"
                  required
                  type="password"
                />
              </label>
              {accountType === "medico" && <DoctorFields />}
              <Button className="full-width" disabled={busy} type="submit">
                {busy ? "Criando conta..." : "Criar conta"}
              </Button>
            </form>
          ) : (
            <form key="login" className="auth-form" onSubmit={onLogin}>
              <label>
                E-mail
                <input
                  autoComplete="email"
                  name="email"
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="Digite seu e-mail"
                  required
                  type="email"
                  value={email}
                />
              </label>
              <label>
                Senha
                <input
                  autoComplete="current-password"
                  name="password"
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Digite sua senha"
                  required
                  type="password"
                  value={password}
                />
              </label>
              <Button className="full-width" disabled={busy} type="submit">
                {busy ? "Entrando..." : "Entrar"}
              </Button>
            </form>
          )}

          <div className="auth-switch">
            {registering ? "Já tem uma conta?" : "Ainda não tem conta?"}
            <button
              onClick={() =>
                changeMode(registering ? "login" : "cadastro")
              }
              type="button"
            >
              {registering ? "Entrar" : "Criar conta"}
            </button>
          </div>
          {!registering && (
            <div className="demo-info">
              <h3>
                {demoAccounts.length
                  ? "Contas de demonstração"
                  : "Comece a usar CallMed"}
              </h3>
              {demoAccounts.length ? (
                <>
                  <p>
                    {DEMO_MODE === "database"
                      ? "Contas de exemplo conectadas ao banco do projeto. Alterações feitas por elas ficam salvas."
                      : "Demonstração local com dados fictícios em memória; as alterações são temporárias."}
                  </p>
                  <div className="demo-account-list">
                    {demoAccounts.map((account) => (
                      <button
                        className="demo-account"
                        disabled={busy}
                        key={account.id}
                        onClick={() => {
                          onLogin({
                            demoRole: account.id,
                            apiBaseUrl: DEMO_API_URL,
                          });
                        }}
                        type="button"
                      >
                        <span className="demo-account-avatar" aria-hidden="true">
                          {account.initials}
                        </span>
                        <span className="demo-account-copy">
                          <strong>{account.label} · {account.name}</strong>
                          <span>
                            {DEMO_MODE === "database"
                              ? "Banco do projeto · alterações persistentes"
                              : "Demonstração local · dados temporários"}
                          </span>
                        </span>
                        <span aria-hidden="true" className="demo-account-arrow">
                          →
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <p>
                    Entre com sua conta ou crie um perfil de paciente ou
                    profissional.
                  </p>
                  <p>Sua senha é protegida pela API e não fica salva neste navegador.</p>
                </>
              )}
            </div>
          )}
        </div>
      </section>
      {accessibilityOpen && (
        <div className="accessibility-overlay">
          <div
            aria-labelledby="accessibility-title"
            aria-modal="true"
            className="accessibility-dialog"
            role="dialog"
          >
            <Button
              className="accessibility-dialog-close"
              onClick={closeAccessibility}
              type="button"
              variant="quiet"
            >
              Fechar acessibilidade
            </Button>
            <AccessibilityPanel onClose={closeAccessibility} />
          </div>
        </div>
      )}
    </main>
  );
}
