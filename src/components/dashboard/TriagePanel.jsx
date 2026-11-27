import { useEffect, useState } from "react";
import { getTriageConversations, sendTriageMessage, startTriageConversation } from "../../services/triage.js";
import Button from "../ui/Button.jsx";
import Feedback from "../ui/Feedback.jsx";

const TERMINAL_STATES = new Set(["urgent_referral", "pending_matchmaking"]);

export default function TriagePanel({ onOpenMatchmaking }) {
  const [conversation, setConversation] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getTriageConversations()
      .then((conversations) => {
        if (active) setConversation(conversations[0] || null);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleStart() {
    setError("");
    setBusy(true);
    try {
      setConversation(await startTriageConversation());
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleSend(event) {
    event.preventDefault();
    if (!conversation?.id || !message.trim()) return;
    setError("");
    setBusy(true);
    try {
      const updated = await sendTriageMessage(conversation.id, message.trim());
      setConversation(updated);
      setMessage("");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  const finished = TERMINAL_STATES.has(conversation?.estado);

  return (
    <section className="panel triage-panel">
      <div className="section-heading">
        <div>
          <p className="eyebrow">PRÉ-TRIAGEM</p>
          <h2>Organize o que você está sentindo</h2>
          <p>
            O assistente segue regras clínicas conservadoras; não é diagnóstico
            nem substitui um profissional de saúde.
          </p>
        </div>
        <span aria-hidden="true" className="heading-icon">
          ✦
        </span>
      </div>

      <Feedback kind="error">{error}</Feedback>
      {loading ? (
        <div className="loading-inline" aria-live="polite">
          Carregando sua conversa...
        </div>
      ) : conversation ? (
        <>
          {conversation.estado === "urgent_referral" && (
            <Feedback kind="error" role="alert">
              A conversa identificou um possível sinal de urgência. Siga a
              orientação exibida pelo assistente e procure atendimento imediato
              se necessário.
            </Feedback>
          )}
          <div aria-live="polite" className="triage-messages">
            {(conversation.mensagens || []).map((item, index) => (
              <article
                className={`triage-message ${item.papel === "user" ? "from-user" : "from-assistant"}`}
                key={`${item.criadoEm || "message"}-${index}`}
              >
                <strong>
                  {item.papel === "user" ? "Você" : "Assistente CallMed"}
                </strong>
                <p>{item.conteudo}</p>
              </article>
            ))}
          </div>
          {!finished ? (
            <form className="triage-form" onSubmit={handleSend}>
              <label>
                Sua resposta
                <textarea
                  maxLength={2000}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder="Escreva com suas palavras..."
                  required
                  rows={3}
                  value={message}
                />
              </label>
              <Button disabled={busy || !message.trim()} type="submit">
                {busy ? "Enviando..." : "Enviar resposta"}
              </Button>
            </form>
          ) : (
            <div className="triage-finished-actions">
              <p>
                Esta conversa chegou a um estado final. Se precisar, inicie uma
                nova conversa.
              </p>
              <Button disabled={busy} onClick={handleStart} type="button">
                Iniciar nova triagem
              </Button>
              {conversation.estado === "pending_matchmaking" && (
                <Button
                  onClick={onOpenMatchmaking}
                  type="button"
                  variant="quiet-light"
                >
                  Ver profissionais
                </Button>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="triage-start">
          <p>
            A conversa é salva na sua conta para que você possa continuar
            depois. Você pode responder “não sei” ou interromper a qualquer
            momento.
          </p>
          <Button disabled={busy} onClick={handleStart} type="button">
            {busy ? "Iniciando..." : "Iniciar pré-triagem"}
          </Button>
        </div>
      )}
    </section>
  );
}
