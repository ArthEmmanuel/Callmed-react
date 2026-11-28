import { useEffect, useMemo, useState } from "react";
import { apiRequest } from "../../api.js";
import Button from "../ui/Button.jsx";
import Feedback from "../ui/Feedback.jsx";

const STATUS_LABELS = {
  pendente_confirmacao: "Solicitação pendente",
  pendente: "Solicitação pendente",
  agendado: "Solicitação pendente",
  confirmado: "Consulta confirmada",
  confirmada: "Consulta confirmada",
  recusado: "Solicitação recusada",
  recusada: "Solicitação recusada",
  cancelado: "Consulta cancelada",
  cancelada: "Consulta cancelada",
  reagendado: "Consulta reagendada",
  reagendada: "Consulta reagendada",
  concluido: "Consulta concluída",
  concluida: "Consulta concluída",
};

function toISO(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function fromISO(value) {
  const [year, month, day] = String(value).split("-").map(Number);
  return new Date(year, month - 1, day);
}

function periodFor(view, date) {
  const start = new Date(date);
  const end = new Date(date);
  if (view === "month") {
    start.setDate(1);
    end.setMonth(end.getMonth() + 1, 0);
  } else if (view === "week") {
    const offset = (start.getDay() + 6) % 7;
    start.setDate(start.getDate() - offset);
    end.setDate(start.getDate() + 6);
  }
  return { start: toISO(start), end: toISO(end) };
}

function shiftDate(date, view, direction) {
  const next = new Date(date);
  if (view === "month") next.setMonth(next.getMonth() + direction);
  else if (view === "week") next.setDate(next.getDate() + direction * 7);
  else next.setDate(next.getDate() + direction);
  return next;
}

function statusLabel(status) {
  return STATUS_LABELS[String(status || "").toLowerCase()] || "Status não informado";
}

export default function AgendaCalendar({
  role,
  doctors = [],
  clinics = [],
}) {
  const [view, setView] = useState("month");
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [doctorId, setDoctorId] = useState("");
  const [clinicId, setClinicId] = useState("");
  const [status, setStatus] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [includeDemo, setIncludeDemo] = useState(false);
  const [events, setEvents] = useState([]);
  const [blocks, setBlocks] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [notice, setNotice] = useState("");
  const [changingId, setChangingId] = useState(null);
  const [blockDate, setBlockDate] = useState("");
  const [blockStart, setBlockStart] = useState("08:00");
  const [blockEnd, setBlockEnd] = useState("09:00");
  const [blockReason, setBlockReason] = useState("");
  const [blockDoctorId, setBlockDoctorId] = useState("");
  const [savingBlock, setSavingBlock] = useState(false);

  const period = useMemo(
    () => periodFor(view, selectedDate),
    [view, selectedDate],
  );

  async function loadCalendar() {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        dataInicial: period.start,
        dataFinal: period.end,
      });
      if (role === "admin" && doctorId) params.set("medicoId", doctorId);
      if (role === "admin" && clinicId) params.set("clinicaId", clinicId);
      if (status) params.set("status", status);
      if (specialty) params.set("especialidade", specialty);
      if (includeDemo) params.set("incluirDemonstracao", "true");
      const result = await apiRequest(`/agenda/calendario?${params}`);
      setEvents(Array.isArray(result?.eventos) ? result.eventos : []);
      setBlocks(Array.isArray(result?.bloqueios) ? result.bloqueios : []);
      setSummary(result?.resumo || {});
    } catch (requestError) {
      setError(requestError.message);
      setEvents([]);
      setBlocks([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCalendar();
  }, [
    period.start,
    period.end,
    doctorId,
    clinicId,
    status,
    specialty,
    includeDemo,
  ]);

  async function changeAppointment(nextStatus) {
    if (!selectedEvent?.id) return;
    setChangingId(selectedEvent.id);
    setError("");
    setNotice("");
    try {
      await apiRequest(
        `/agendamentos/${encodeURIComponent(selectedEvent.id)}`,
        {
          method: "PUT",
          body: JSON.stringify({ status: nextStatus }),
        },
      );
      setNotice(
        nextStatus === "confirmado"
          ? "Consulta confirmada."
          : "Consulta atualizada.",
      );
      setSelectedEvent(null);
      await loadCalendar();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setChangingId(null);
    }
  }

  async function saveBlock(event) {
    event.preventDefault();
    if (!blockDate) return;
    setSavingBlock(true);
    setError("");
    setNotice("");
    try {
      await apiRequest("/agenda/bloqueios", {
        method: "POST",
        body: JSON.stringify({
          data: blockDate,
          inicio: blockStart,
          fim: blockEnd,
          motivo: blockReason,
          ...(role === "admin" && blockDoctorId
            ? { medicoId: blockDoctorId }
            : {}),
        }),
      });
      setNotice("Horário bloqueado com sucesso.");
      await loadCalendar();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSavingBlock(false);
    }
  }

  const monthDays = useMemo(() => {
    if (view !== "month") return [];
    const first = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1);
    const startOffset = (first.getDay() + 6) % 7;
    const start = new Date(first);
    start.setDate(first.getDate() - startOffset);
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      return date;
    });
  }, [view, selectedDate]);

  function eventsForDate(date) {
    const iso = toISO(date);
    return events.filter((event) => event.data === iso);
  }

  function blocksForDate(date) {
    const iso = toISO(date);
    return blocks.filter((block) => block.data === iso);
  }

  function navigate(direction) {
    setSelectedDate((current) => shiftDate(current, view, direction));
  }

  function goToday() {
    setSelectedDate(new Date());
  }

  function periodLabel() {
    if (view === "month") {
      return selectedDate.toLocaleDateString("pt-BR", {
        month: "long",
        year: "numeric",
      });
    }
    return `${fromISO(period.start).toLocaleDateString("pt-BR")} — ${fromISO(period.end).toLocaleDateString("pt-BR")}`;
  }

  const specialties = useMemo(
    () =>
      [...new Set(
        doctors
          .map((doctor) => doctor.especialidade)
          .filter(Boolean),
      )].sort((left, right) => left.localeCompare(right, "pt-BR")),
    [doctors],
  );

  return (
    <section className="panel agenda-calendar-panel">
      <div className="section-heading">
        <div>
          <p className="eyebrow">AGENDA</p>
          <h2>
            {role === "admin"
              ? "Calendário geral"
              : role === "medico"
                ? "Minha agenda"
                : "Minhas consultas"}
          </h2>
          <p>
            {role === "admin"
              ? "Acompanhe os atendimentos autorizados de todos os profissionais."
              : role === "medico"
                ? "Consulte e gerencie apenas os atendimentos vinculados à sua conta."
                : "Acompanhe suas solicitações, consultas e histórico."}
          </p>
        </div>

        {(role === "medico" || role === "admin") && (
          <form className="agenda-block-form" onSubmit={saveBlock}>
            <strong>Bloquear período</strong>
            {role === "admin" && (
              <label>
                Profissional
                <select
                  onChange={(event) => setBlockDoctorId(event.target.value)}
                  value={blockDoctorId}
                >
                  <option value="">Selecione</option>
                  {doctors.map((doctor) => (
                    <option key={doctor.id} value={String(doctor.id)}>
                      {doctor.nome}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Data
              <input
                min={toISO(new Date())}
                onChange={(event) => setBlockDate(event.target.value)}
                required
                type="date"
                value={blockDate}
              />
            </label>
            <label>
              Início
              <input
                onChange={(event) => setBlockStart(event.target.value)}
                required
                type="time"
                value={blockStart}
              />
            </label>
            <label>
              Fim
              <input
                onChange={(event) => setBlockEnd(event.target.value)}
                required
                type="time"
                value={blockEnd}
              />
            </label>
            <label>
              Motivo
              <input
                onChange={(event) => setBlockReason(event.target.value)}
                placeholder="Ex.: compromisso pessoal"
                value={blockReason}
              />
            </label>
            <Button disabled={savingBlock} type="submit">
              {savingBlock ? "Bloqueando..." : "Bloquear horário"}
            </Button>
          </form>
        )}
        <span aria-hidden="true" className="heading-icon">▦</span>
      </div>

      <div className="agenda-toolbar" aria-label="Navegação da agenda">
        <div className="agenda-view-switch">
          {[
            ["month", "Mês"],
            ["week", "Semana"],
            ["day", "Dia"],
            ["list", "Lista"],
          ].map(([value, label]) => (
            <button
              aria-pressed={view === value}
              className={view === value ? "active" : ""}
              key={value}
              onClick={() => setView(value)}
              type="button"
            >
              {label}
            </button>
          ))}
        </div>
        <div className="agenda-date-nav">
          <Button onClick={() => navigate(-1)} type="button" variant="quiet-light">
            Anterior
          </Button>
          <Button onClick={goToday} type="button" variant="quiet-light">
            Hoje
          </Button>
          <strong>{periodLabel()}</strong>
          <Button onClick={() => navigate(1)} type="button" variant="quiet-light">
            Próximo
          </Button>
        </div>
      </div>

      <div className="agenda-filters">
        {role === "admin" && (
          <>
            <label>
              Profissional
              <select
                onChange={(event) => setDoctorId(event.target.value)}
                value={doctorId}
              >
                <option value="">Todos</option>
                {doctors.map((doctor) => (
                  <option key={doctor.id} value={String(doctor.id)}>
                    {doctor.nome}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Clínica
              <select
                onChange={(event) => setClinicId(event.target.value)}
                value={clinicId}
              >
                <option value="">Todas</option>
                {clinics.map((clinic) => (
                  <option key={clinic.id} value={String(clinic.id)}>
                    {clinic.nome || clinic.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Especialidade
              <select
                onChange={(event) => setSpecialty(event.target.value)}
                value={specialty}
              >
                <option value="">Todas</option>
                {specialties.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </label>
            <label className="check-label">
              <input
                checked={includeDemo}
                onChange={(event) => setIncludeDemo(event.target.checked)}
                type="checkbox"
              />
              Incluir dados de demonstração
            </label>
          </>
        )}
        <label>
          Status
          <select
            onChange={(event) => setStatus(event.target.value)}
            value={status}
          >
            <option value="">Todos</option>
            <option value="pendente_confirmacao">Pendente</option>
            <option value="confirmado">Confirmado</option>
            <option value="cancelado">Cancelado</option>
            <option value="reagendado">Reagendado</option>
            <option value="concluido">Concluído</option>
          </select>
        </label>
      </div>

      {includeDemo && (
        <Feedback kind="attention">
          DADO FICTÍCIO — DEMONSTRAÇÃO. Estes registros não representam usuários ou consultas reais.
        </Feedback>
      )}
      <Feedback kind="error">{error}</Feedback>
      <Feedback>{notice}</Feedback>

      <div className="agenda-summary" aria-label="Resumo da agenda">
        <span><strong>{summary.total || 0}</strong> consultas</span>
        <span><strong>{summary.pendentes || 0}</strong> pendentes</span>
        <span><strong>{summary.confirmadas || 0}</strong> confirmadas</span>
        <span><strong>{summary.canceladas || 0}</strong> canceladas</span>
        <span><strong>{summary.bloqueios || 0}</strong> bloqueios</span>
      </div>

      {loading ? (
        <div className="loading-inline" aria-live="polite">
          Carregando agenda...
        </div>
      ) : view === "month" ? (
        <div className="agenda-month-grid" role="grid" aria-label="Calendário mensal">
          {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((day) => (
            <div className="agenda-weekday" key={day}>{day}</div>
          ))}
          {monthDays.map((date) => {
            const dayEvents = eventsForDate(date);
            const dayBlocks = blocksForDate(date);
            const outside = date.getMonth() !== selectedDate.getMonth();
            return (
              <button
                aria-label={`${toISO(date)}, ${dayEvents.length} consultas, ${dayBlocks.length} bloqueios`}
                className={`agenda-month-day ${outside ? "outside" : ""}`}
                key={toISO(date)}
                onClick={() => {
                  setSelectedDate(date);
                  setView("day");
                }}
                type="button"
              >
                <strong>{date.getDate()}</strong>
                {dayEvents.slice(0, 3).map((event) => (
                  <span className={`agenda-event-status ${event.status}`} key={event.id}>
                    {event.hora} · {event.profissionalNome || event.pacienteNome || "Consulta"}
                    {event.isDemo ? " · DEMO" : ""}
                  </span>
                ))}
                {dayBlocks.length > 0 && (
                  <span className="agenda-block-marker">
                    {dayBlocks.length} bloqueio(s)
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ) : view === "week" ? (
        <div className="agenda-week-grid" role="grid" aria-label="Calendário semanal">
          {Array.from({ length: 7 }, (_, index) => {
            const date = fromISO(period.start);
            date.setDate(date.getDate() + index);
            const dayEvents = eventsForDate(date);
            const dayBlocks = blocksForDate(date);
            return (
              <section className="agenda-week-column" key={toISO(date)}>
                <button onClick={() => {
                  setSelectedDate(date);
                  setView("day");
                }} type="button">
                  {date.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit" })}
                </button>
                {dayBlocks.map((block) => (
                  <div className="agenda-block-event" key={block.id}>
                    {block.inicio}–{block.fim} · Bloqueado
                  </div>
                ))}
                {dayEvents.map((event) => (
                  <button
                    className={`agenda-list-event ${event.status}`}
                    key={event.id}
                    onClick={() => setSelectedEvent(event)}
                    type="button"
                  >
                    {event.hora} · {statusLabel(event.status)}
                    <small>{role === "admin" ? event.profissionalNome : event.pacienteNome || event.profissionalNome}</small>
                    {event.isDemo && <small>DADO FICTÍCIO — DEMONSTRAÇÃO</small>}
                  </button>
                ))}
              </section>
            );
          })}
        </div>
      ) : view === "day" ? (
        <div className="agenda-day-view">
          <h3>{selectedDate.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" })}</h3>
          {blocksForDate(selectedDate).map((block) => (
            <div className="agenda-block-event" key={block.id}>
              {block.inicio}–{block.fim} · Bloqueado · {block.motivo}
            </div>
          ))}
          {eventsForDate(selectedDate).map((event) => (
            <button
              className={`agenda-list-event ${event.status}`}
              key={event.id}
              onClick={() => setSelectedEvent(event)}
              type="button"
            >
              <strong>{event.hora} · {statusLabel(event.status)}</strong>
              <span>{event.profissionalNome || event.pacienteNome || "Consulta"}</span>
              {event.clinicaNome && <span>{event.clinicaNome}</span>}
              {event.isDemo && <small>DADO FICTÍCIO — DEMONSTRAÇÃO</small>}
            </button>
          ))}
          {eventsForDate(selectedDate).length === 0 && blocksForDate(selectedDate).length === 0 && (
            <div className="empty-state">Nenhuma consulta ou bloqueio neste dia.</div>
          )}
        </div>
      ) : (
        <div className="agenda-list-view">
          {events.map((event) => (
            <button
              className={`agenda-list-event ${event.status}`}
              key={event.id}
              onClick={() => setSelectedEvent(event)}
              type="button"
            >
              <strong>{event.data} às {event.hora}</strong>
              <span>{statusLabel(event.status)}</span>
              {role === "admin" && <span>{event.profissionalNome}</span>}
              {event.clinicaNome && <span>{event.clinicaNome}</span>}
              {event.isDemo && <small>DADO FICTÍCIO — DEMONSTRAÇÃO</small>}
            </button>
          ))}
          {events.length === 0 && (
            <div className="empty-state">Nenhuma consulta encontrada no período.</div>
          )}
        </div>
      )}

      {selectedEvent && (
        <aside className="agenda-event-detail" aria-label="Detalhes da consulta">
          <div className="agenda-detail-heading">
            <h3>Detalhes da consulta</h3>
            <Button onClick={() => setSelectedEvent(null)} type="button" variant="quiet-light">
              Fechar
            </Button>
          </div>
          <p><strong>Status:</strong> {statusLabel(selectedEvent.status)}</p>
          <p><strong>Data:</strong> {selectedEvent.data} às {selectedEvent.hora}</p>
          {selectedEvent.profissionalNome && (
            <p><strong>Profissional:</strong> {selectedEvent.profissionalNome}</p>
          )}
          {role !== "paciente" && selectedEvent.pacienteNome && (
            <p><strong>Paciente:</strong> {selectedEvent.pacienteNome}</p>
          )}
          {selectedEvent.clinicaNome && (
            <p><strong>Clínica:</strong> {selectedEvent.clinicaNome}</p>
          )}
          {selectedEvent.modalidade && (
            <p><strong>Modalidade:</strong> {selectedEvent.modalidade}</p>
          )}
          {selectedEvent.isDemo && (
            <Feedback kind="attention">
              DADO FICTÍCIO — DEMONSTRAÇÃO
            </Feedback>
          )}
          {(role === "admin" || role === "medico") &&
            ["pendente_confirmacao", "pendente", "agendado"].includes(
              String(selectedEvent.status || "").toLowerCase(),
            ) && (
              <div className="agenda-detail-actions">
                <Button
                  disabled={changingId === selectedEvent.id}
                  onClick={() => changeAppointment("confirmado")}
                  type="button"
                >
                  Confirmar consulta
                </Button>
                <Button
                  disabled={changingId === selectedEvent.id}
                  onClick={() => changeAppointment("cancelado")}
                  type="button"
                  variant="quiet-light"
                >
                  Recusar/cancelar
                </Button>
              </div>
            )}
        </aside>
      )}
    </section>
  );
}
