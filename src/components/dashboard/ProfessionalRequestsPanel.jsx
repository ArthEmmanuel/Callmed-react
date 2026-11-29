import { useEffect, useMemo, useRef, useState } from "react";
import {
  getDoctorAvailability,
  rescheduleAppointment,
  updateAppointmentStatus,
} from "../../services/appointments.js";
import { formatDate } from "../../utils/date.js";
import Button from "../ui/Button.jsx";
import Feedback from "../ui/Feedback.jsx";

const PENDING = new Set(["pendente", "pendente_confirmacao", "agendado"]);
const REFUSED = new Set(["recusado", "recusada"]);

function statusOf(item) {
  return String(item?.status || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
}

function todayISO() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export default function ProfessionalRequestsPanel({
  appointments,
  clinics = [],
  doctorId,
  loading,
  error: loadError,
  onChanged,
  onOpenInCalendar,
  onOpenAvailability,
}) {
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("appointment_date");
  const [statusTab, setStatusTab] = useState("pending");
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [refusalTarget, setRefusalTarget] = useState(null);
  const [refusalReason, setRefusalReason] = useState("");
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState(todayISO);
  const [rescheduleHour, setRescheduleHour] = useState("");
  const [rescheduleReason, setRescheduleReason] = useState("");
  const [availableSlots, setAvailableSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const busyRef = useRef(false);

  const clinicsById = useMemo(
    () => new Map(clinics.map((clinic) => [String(clinic.id), clinic])),
    [clinics],
  );

  const requests = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("pt-BR");
    const list = appointments
      .filter((item) => item?.isDemo !== true && item?.dataOrigin !== "demo")
      .filter((item) => {
        const st = statusOf(item);
        if (statusTab === "pending") return PENDING.has(st);
        if (statusTab === "refused") return REFUSED.has(st);
        return PENDING.has(st) || REFUSED.has(st) || st === "reagendado" || st === "reagendada";
      })
      .filter(
        (item) =>
          !query ||
          String(item.pacienteNome || "").toLocaleLowerCase("pt-BR").includes(query),
      )
      .map((item) => ({
        ...item,
        clinicaNome:
          item.clinicaNome ||
          clinicsById.get(String(item.clinicaId ?? item.clinica_id))?.nome ||
          clinicsById.get(String(item.clinicaId ?? item.clinica_id))?.name ||
          "",
      }));

    list.sort((left, right) => {
      if (sortBy === "recent") {
        const leftKey = left.criadoEm || String(left.id || 0).padStart(10, "0");
        const rightKey = right.criadoEm || String(right.id || 0).padStart(10, "0");
        return String(rightKey).localeCompare(String(leftKey));
      }
      return `${left.data || ""} ${left.hora || ""}`.localeCompare(
        `${right.data || ""} ${right.hora || ""}`,
      );
    });
    return list;
  }, [appointments, clinicsById, search, sortBy, statusTab]);

  const pendingCount = useMemo(
    () =>
      appointments.filter(
        (item) =>
          item?.isDemo !== true &&
          item?.dataOrigin !== "demo" &&
          PENDING.has(statusOf(item)),
      ).length,
    [appointments],
  );

  useEffect(() => {
    const targetDoctorId = rescheduleTarget?.medicoId || doctorId;
    if (!rescheduleTarget || !targetDoctorId || !rescheduleDate) {
      setAvailableSlots([]);
      return undefined;
    }
    let active = true;
    setSlotsLoading(true);
    getDoctorAvailability(targetDoctorId, rescheduleDate, {
      clinicId: rescheduleTarget.clinicaId || undefined,
    })
      .then((result) => {
        if (!active) return;
        const free = (result?.horarios || []).filter((slot) => slot.disponivel);
        setAvailableSlots(free);
        setRescheduleHour((current) =>
          free.some((slot) => slot.hora === current) ? current : (free[0]?.hora || ""),
        );
      })
      .catch(() => {
        if (active) setAvailableSlots([]);
      })
      .finally(() => {
        if (active) setSlotsLoading(false);
      });
    return () => { active = false; };
  }, [doctorId, rescheduleDate, rescheduleTarget]);

  async function confirmRequest(appointment) {
    if (!appointment?.id || busyRef.current) return;
    busyRef.current = true;
    setBusyId(appointment.id);
    setError("");
    setNotice("");
    try {
      await updateAppointmentStatus(appointment.id, "confirmado");
      setNotice("Solicitação confirmada. A agenda foi atualizada e o paciente notificado.");
      setSelectedRequest(null);
      await onChanged?.();
    } catch (requestError) {
      setError(requestError.message || "Não foi possível confirmar esta solicitação.");
    } finally {
      busyRef.current = false;
      setBusyId(null);
    }
  }

  async function submitRefusal(event) {
    event.preventDefault();
    if (!refusalTarget?.id || busyRef.current) return;
    busyRef.current = true;
    setBusyId(refusalTarget.id);
    setError("");
    setNotice("");
    try {
      await updateAppointmentStatus(refusalTarget.id, "recusado", {
        ...(refusalReason.trim() ? { motivoRecusa: refusalReason.trim() } : {}),
      });
      setNotice("Solicitação recusada. O horário foi liberado e o paciente notificado.");
      setRefusalTarget(null);
      setRefusalReason("");
      setSelectedRequest(null);
      await onChanged?.();
    } catch (requestError) {
      setError(requestError.message || "Não foi possível recusar esta solicitação.");
    } finally {
      busyRef.current = false;
      setBusyId(null);
    }
  }

  async function submitReschedule(event) {
    event.preventDefault();
    if (!rescheduleTarget?.id || !rescheduleDate || !rescheduleHour || busyRef.current) return;
    busyRef.current = true;
    setBusyId(rescheduleTarget.id);
    setError("");
    setNotice("");
    try {
      await rescheduleAppointment(rescheduleTarget.id, {
        date: rescheduleDate,
        hour: rescheduleHour,
        clinicId: rescheduleTarget.clinicaId,
        reason: rescheduleReason.trim(),
      });
      setNotice(`Solicitação reagendada para ${formatDate(rescheduleDate)} às ${rescheduleHour}.`);
      setRescheduleTarget(null);
      setRescheduleReason("");
      setSelectedRequest(null);
      await onChanged?.();
    } catch (requestError) {
      setError(requestError.message || "Não foi possível reagendar esta solicitação.");
    } finally {
      busyRef.current = false;
      setBusyId(null);
    }
  }

  return (
    <section className="panel professional-requests-panel">
      <div className="section-heading">
        <div>
          <p className="eyebrow">AGUARDANDO SUA DECISÃO</p>
          <h2>Solicitações de consulta</h2>
          <p>
            Analise cada pedido, consulte horários livres, confirme, recuse com registro ou proponha reagendamento.
          </p>
        </div>
        <span className="professional-count-badge" aria-label={`${pendingCount} solicitações pendentes`}>
          {loading ? "…" : pendingCount}
        </span>
      </div>

      <div className="professional-requests-toolbar">
        <div className="agenda-quick-filters" role="group" aria-label="Filtro de solicitações">
          {[
            ["pending", `Pendentes (${pendingCount})`],
            ["refused", "Recusadas"],
            ["all", "Histórico recente"],
          ].map(([value, label]) => (
            <button
              aria-pressed={statusTab === value}
              className={statusTab === value ? "active" : ""}
              key={value}
              onClick={() => setStatusTab(value)}
              type="button"
            >
              {label}
            </button>
          ))}
        </div>
        {onOpenAvailability && (
          <Button onClick={onOpenAvailability} type="button" variant="quiet-light">
            Consultar disponibilidade
          </Button>
        )}
      </div>

      <form className="professional-search professional-requests-filters" onSubmit={(event) => event.preventDefault()}>
        <label>
          Buscar por paciente
          <input
            autoComplete="off"
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Digite o nome do paciente"
            type="search"
            value={search}
          />
        </label>
        <label>
          Ordenar por
          <select onChange={(event) => setSortBy(event.target.value)} value={sortBy}>
            <option value="appointment_date">Data de atendimento</option>
            <option value="recent">Solicitações mais recentes</option>
          </select>
        </label>
      </form>

      <Feedback kind="error">{loadError || error}</Feedback>
      <Feedback>{notice}</Feedback>

      {loading ? (
        <div aria-live="polite" className="loading-inline">Carregando solicitações...</div>
      ) : requests.length ? (
        <div className="professional-request-list">
          {requests.map((item) => {
            const st = statusOf(item);
            const isPending = PENDING.has(st);
            const isRefused = REFUSED.has(st);
            return (
              <article className="professional-request-card" key={item.id}>
                <div className="professional-request-copy">
                  <span className={`status-pill ${isRefused ? "refused" : isPending ? "pending" : "rescheduled"}`}>
                    {isRefused ? "⊘ Recusada" : isPending ? "⏳ Pendente de confirmação" : "↻ Reagendada"}
                  </span>
                  <h3>{item.pacienteNome || "Paciente"}</h3>
                  <p>{formatDate(item.data)} às {item.hora || "Horário não informado"}</p>
                  <div className="professional-request-meta">
                    {item.medicoEspecialidade && <span>{item.medicoEspecialidade}</span>}
                    {item.clinicaNome && <span>{item.clinicaNome}</span>}
                    <span>{item.modalidade || "presencial"}</span>
                    {item.criadoEm && <span>Solicitada em {formatDate(item.criadoEm)}</span>}
                  </div>
                  {item.motivoRecusa && (
                    <p className="professional-request-note">Motivo da recusa: {item.motivoRecusa}</p>
                  )}
                </div>

                <div className="professional-request-actions">
                  <Button
                    onClick={() => setSelectedRequest(item)}
                    type="button"
                    variant="quiet-light"
                  >
                    Visualizar
                  </Button>
                  {isPending && (
                    <>
                      <Button
                        disabled={busyId === item.id}
                        onClick={() => confirmRequest(item)}
                        type="button"
                      >
                        {busyId === item.id ? "Atualizando..." : "Confirmar"}
                      </Button>
                      <Button
                        disabled={busyId === item.id}
                        onClick={() => {
                          setRescheduleTarget(item);
                          setRescheduleDate(item.data || todayISO());
                          setRescheduleReason("");
                          setRefusalTarget(null);
                        }}
                        type="button"
                        variant="quiet-light"
                      >
                        Sugerir horário
                      </Button>
                      <Button
                        disabled={busyId === item.id}
                        onClick={() => {
                          setRefusalTarget(item);
                          setRefusalReason("");
                          setRescheduleTarget(null);
                        }}
                        type="button"
                        variant="quiet-light"
                      >
                        Recusar
                      </Button>
                    </>
                  )}
                  {onOpenInCalendar && (
                    <Button
                      onClick={() => onOpenInCalendar(item)}
                      type="button"
                      variant="quiet-light"
                    >
                      Abrir na agenda
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : loadError ? null : (
        <div className="empty-state">
          {search
            ? "Nenhuma solicitação corresponde a essa busca."
            : statusTab === "pending"
              ? "Você não tem solicitações aguardando resposta."
              : "Nenhuma solicitação encontrada neste filtro."}
        </div>
      )}

      {refusalTarget && (
        <form className="professional-inline-dialog" onSubmit={submitRefusal}>
          <h3>Recusar solicitação de {refusalTarget.pacienteNome || "paciente"}</h3>
          <p>
            Horário solicitado: {formatDate(refusalTarget.data)} às {refusalTarget.hora}. O registro será mantido no histórico e o horário será liberado.
          </p>
          <label>
            Motivo da recusa (opcional)
            <input
              onChange={(event) => setRefusalReason(event.target.value)}
              placeholder="Ex.: conflito de agenda ou necessidade de atendimento presencial"
              value={refusalReason}
            />
          </label>
          <div className="agenda-detail-actions">
            <Button disabled={busyId === refusalTarget.id} type="submit">
              {busyId === refusalTarget.id ? "Recusando..." : "Confirmar recusa"}
            </Button>
            <Button onClick={() => setRefusalTarget(null)} type="button" variant="quiet-light">
              Cancelar
            </Button>
          </div>
        </form>
      )}

      {rescheduleTarget && (
        <form className="professional-inline-dialog" onSubmit={submitReschedule}>
          <h3>Sugerir novo horário / Reagendar</h3>
          <p>
            Paciente: <strong>{rescheduleTarget.pacienteNome || "Paciente"}</strong> · Atual: {formatDate(rescheduleTarget.data)} às {rescheduleTarget.hora}
          </p>
          <div className="professional-reschedule-fields">
            <label>
              Nova data
              <input
                min={todayISO()}
                onChange={(event) => setRescheduleDate(event.target.value)}
                required
                type="date"
                value={rescheduleDate}
              />
            </label>
            <label>
              Horário disponível
              <select
                disabled={slotsLoading || availableSlots.length === 0}
                onChange={(event) => setRescheduleHour(event.target.value)}
                required
                value={rescheduleHour}
              >
                {slotsLoading ? (
                  <option value="">Consultando agenda...</option>
                ) : availableSlots.length === 0 ? (
                  <option value="">Sem horários livres nesta data</option>
                ) : (
                  availableSlots.map((slot) => (
                    <option key={`${slot.hora}-${slot.clinicaId || "g"}`} value={slot.hora}>
                      {slot.hora}{slot.clinicaNome ? ` · ${slot.clinicaNome}` : ""}
                    </option>
                  ))
                )}
              </select>
            </label>
            <label>
              Motivo / observação
              <input
                onChange={(event) => setRescheduleReason(event.target.value)}
                placeholder="Ex.: sugestão de horário mais próximo"
                value={rescheduleReason}
              />
            </label>
          </div>
          <div className="agenda-detail-actions">
            <Button
              disabled={busyId === rescheduleTarget.id || slotsLoading || !rescheduleHour}
              type="submit"
            >
              {busyId === rescheduleTarget.id ? "Reagendando..." : "Confirmar reagendamento"}
            </Button>
            <Button onClick={() => setRescheduleTarget(null)} type="button" variant="quiet-light">
              Cancelar
            </Button>
          </div>
        </form>
      )}

      {selectedRequest && (
        <aside className="agenda-event-detail" aria-label="Detalhes da solicitação">
          <div className="agenda-detail-heading">
            <h3>Detalhes da solicitação</h3>
            <Button onClick={() => setSelectedRequest(null)} type="button" variant="quiet-light">
              Fechar
            </Button>
          </div>
          <p><strong>Paciente:</strong> {selectedRequest.pacienteNome || "Paciente"}</p>
          <p><strong>Especialidade:</strong> {selectedRequest.medicoEspecialidade || "Não informada"}</p>
          <p><strong>Data solicitada:</strong> {formatDate(selectedRequest.data)} às {selectedRequest.hora}</p>
          <p><strong>Modalidade:</strong> {selectedRequest.modalidade || "presencial"}</p>
          {selectedRequest.clinicaNome && <p><strong>Clínica:</strong> {selectedRequest.clinicaNome}</p>}
          {selectedRequest.criadoEm && <p><strong>Solicitada em:</strong> {formatDate(selectedRequest.criadoEm)}</p>}
          {selectedRequest.observacoes && <p><strong>Observações:</strong> {selectedRequest.observacoes}</p>}
        </aside>
      )}
    </section>
  );
}
