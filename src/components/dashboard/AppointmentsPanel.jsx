import { formatDate } from "../../utils/date.js";
import Button from "../ui/Button.jsx";
import Feedback from "../ui/Feedback.jsx";

export default function AppointmentsPanel({
  appointments,
  appointmentsLoading,
  appointmentsError,
  onRetry,
  role,
}) {
  const patientView = role === "paciente";
  const statusLabel = (status) => {
    const normalized = String(status || "").toLocaleLowerCase("pt-BR");
    if (["pendente_confirmacao", "agendado", "pendente"].includes(normalized)) {
      return "Aguardando confirmação";
    }
    if (["confirmado", "confirmada"].includes(normalized)) return "Consulta confirmada";
    if (["cancelado", "cancelada"].includes(normalized)) return "Consulta cancelada";
    if (["reagendado", "reagendada"].includes(normalized)) return "Consulta reagendada";
    if (["concluido", "concluida", "concluído", "concluída"].includes(normalized)) {
      return "Consulta concluída";
    }
    return status || "Status não informado";
  };

  return (
    <section className="panel appointments-panel">
      <div className="section-heading">
        <div>
          <p className="eyebrow">AGENDA</p>
          <h2>
            {patientView
              ? "Minhas consultas"
              : "Consultas vinculadas à sua conta"}
          </h2>
          <p>
            A agenda CallMed verifica conflitos registrados. Confirme os
            detalhes do atendimento com a clínica.
          </p>
        </div>
        <span className="heading-icon" aria-hidden="true">
          ▦
        </span>
      </div>

      {appointmentsError && (
        <>
          <Feedback kind="error">{appointmentsError}</Feedback>
          <Button onClick={onRetry} type="button" variant="quiet-light">
            Tentar novamente
          </Button>
        </>
      )}
      {appointmentsLoading ? (
        <div aria-live="polite" className="loading-inline">
          Carregando consultas...
        </div>
      ) : !appointmentsError && appointments.length === 0 ? (
        <div className="empty-state">
          <span aria-hidden="true">✳</span>
          <p>Você ainda não tem consultas agendadas.</p>
        </div>
      ) : appointments.length > 0 ? (
        <div className="appointment-list">
          {appointments.map((appointment) => (
            <article className="appointment-row" key={appointment.id}>
              <div className="appointment-date">
                <strong>{formatDate(appointment.data)}</strong>
                <span>{appointment.hora}</span>
              </div>
              <div className="appointment-copy">
                <strong>
                  {patientView
                    ? appointment.medicoNome
                    : appointment.pacienteNome}
                </strong>
                <span>
                  {patientView
                    ? appointment.medicoEspecialidade
                    : "Consulta de paciente"}
                </span>
                {appointment.triagemId && (
                  <span>Pré-triagem associada</span>
                )}
              </div>
              <span className="status-pill">
                {statusLabel(appointment.status)}
              </span>
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}
