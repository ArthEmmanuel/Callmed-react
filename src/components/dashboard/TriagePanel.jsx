import { useEffect, useRef, useState } from "react";
import { getTriageConversations, sendTriageMessage, startTriageConversation } from "../../services/triage.js";
import Button from "../ui/Button.jsx";
import Feedback from "../ui/Feedback.jsx";
import { createRequestId } from "../../utils/requestId.js";

const TERMINAL_STATES = new Set(["urgent_referral", "pending_matchmaking", "completed"]);

export default function TriagePanel({
  onOpenMatchmaking,
  message,
  setMessage,
}) {
  const [conversation, setConversation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const requestInFlightRef = useRef(false);
  const pendingMessageRequestRef = useRef({ text: "", id: "" });
  const messagesListRef = useRef(null);

  useEffect(() => {
    if (messagesListRef.current) {
      messagesListRef.current.scrollTop = messagesListRef.current.scrollHeight;
    }
  }, [conversation?.mensagens?.length, busy]);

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
    if (requestInFlightRef.current) return;
    requestInFlightRef.current = true;
    setError("");
    setBusy(true);
    try {
      setConversation(await startTriageConversation());
      setMessage("");
      pendingMessageRequestRef.current = { text: "", id: "" };
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      requestInFlightRef.current = false;
      setBusy(false);
    }
  }

  async function handleSend(event) {
    event.preventDefault();
    if (
      requestInFlightRef.current ||
      !conversation?.id ||
      !message.trim()
    ) return;
    requestInFlightRef.current = true;
    setError("");
    setBusy(true);
    const messageText = message.trim();
    if (pendingMessageRequestRef.current.text !== messageText) {
      pendingMessageRequestRef.current = {
        text: messageText,
        id: createRequestId(),
      };
    }
    try {
      const updated = await sendTriageMessage(
        conversation.id,
        messageText,
        pendingMessageRequestRef.current.id,
      );
      setConversation(updated);
      setMessage("");
      pendingMessageRequestRef.current = { text: "", id: "" };
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      requestInFlightRef.current = false;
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
            O backend usa o mecanismo habilitado para organizar seu relato. As
            regras de segurança e as recomendações continuam sob controle do
            CallMed; isto não é diagnóstico nem substitui um profissional.
          </p>
          <p>
            Você pode responder com suas palavras, acrescentar sintomas ou
            corrigir algo que contou antes.
          </p>
        </div>
        <span aria-hidden="true" className="heading-icon">
          ✦
        </span>
      </div>

      <Feedback kind="error">{error}</Feedback>
      {error && !conversation && (
        <Button
          onClick={() => onOpenMatchmaking(null)}
          type="button"
          variant="quiet-light"
        >
          Continuar pela busca manual
        </Button>
      )}
      {loading ? (
        <div className="loading-inline" aria-live="polite">
          Carregando sua conversa...
        </div>
      ) : conversation ? (
        <div className="triage-chat-shell">
          <div className="triage-chat-header">
            <div className="triage-chat-identity">
              <span aria-hidden="true" className="triage-chat-avatar">✦</span>
              <div>
                <strong>Assistente CallMed</strong>
                {conversation?.motor_interpretacao && (
                  <p className="triage-engine-note">
                    {conversation.motor_interpretacao.provedor === "aguardando_consentimento"
                      ? "Interpretação externa aguarda seu consentimento"
                      : conversation.motor_interpretacao.provedor === "regras_locais"
                        ? "Triagem por regras locais · sem IA externa"
                        : `Interpretação externa ativa: ${conversation.motor_interpretacao.provedor}`}
                    {conversation.motor_interpretacao.modelo
                      ? ` · ${conversation.motor_interpretacao.modelo}`
                      : ""}
                  </p>
                )}
              </div>
            </div>
            {(error || conversation?.motor_interpretacao?.provedor === "regras_locais") && (
              <Button
                onClick={() => onOpenMatchmaking(null)}
                type="button"
                variant="quiet-light"
              >
                Continuar pela busca manual
              </Button>
            )}
          </div>
          {conversation.estado === "urgent_referral" && (
            <Feedback kind="error" role="alert">
              A conversa identificou um possível sinal de urgência. Siga a
              orientação exibida pelo assistente e procure atendimento imediato
              se necessário.
            </Feedback>
          )}
          <div aria-live="polite" className="triage-messages" ref={messagesListRef}>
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
            {busy && (
              <article aria-label="Assistente analisando" className="triage-message from-assistant triage-typing">
                <strong>Assistente CallMed</strong>
                <p>Organizando sua resposta...</p>
              </article>
            )}
          </div>
          {!finished ? (
            <form className="triage-form" onSubmit={handleSend}>
              <label>
                Sua resposta
                <textarea
                  maxLength={2000}
                  onChange={(event) => setMessage(event.target.value)}
                  onKeyDown={(event) => {
                    if (
                      event.key === "Enter" &&
                      !event.shiftKey &&
                      !event.nativeEvent.isComposing
                    ) {
                      event.preventDefault();
                      event.currentTarget.form?.requestSubmit();
                    }
                  }}
                  placeholder="Escreva com suas palavras..."
                  required
                  rows={3}
                  value={message}
                />
              </label>
              <Button
                disabled={busy || !message.trim()}
                type="submit"
              >
                {busy
                  ? "Enviando..."
                  : error
                    ? "Tentar novamente"
                    : "Enviar resposta"}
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
                  type="button"
                  variant="quiet-light"
                  onClick={() => onOpenMatchmaking(conversation)}
                >
                  Ver profissionais
                </Button>
              )}
            </div>
          )}
        </div>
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
