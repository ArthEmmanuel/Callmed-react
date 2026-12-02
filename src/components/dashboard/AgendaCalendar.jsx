import { useEffect, useMemo, useRef, useState } from "react";
import { apiRequest } from "../../api.js";
import {
  deleteCalendarBlock,
  getDoctorAvailability,
  rescheduleAppointment,
  updateAppointmentStatus,
} from "../../services/appointments.js";
import { formatDate } from "../../utils/date.js";
import Button from "../ui/Button.jsx";
import Feedback from "../ui/Feedback.jsx";

const STATUS_META = {
  pendente_confirmacao: { label: "Solicitação pendente", icon: "⏳", pill: "pending" },
  pendente: { label: "Solicitação pendente", icon: "⏳", pill: "pending" },
  agendado: { label: "Solicitação pendente", icon: "⏳", pill: "pending" },
  confirmado: { label: "Consulta confirmada", icon: "✓", pill: "confirmed" },
  confirmada: { label: "Consulta confirmada", icon: "✓", pill: "confirmed" },
  recusado: { label: "Solicitação recusada", icon: "⊘", pill: "refused" },
  recusada: { label: "Solicitação recusada", icon: "⊘", pill: "refused" },
  cancelado: { label: "Consulta cancelada", icon: "✕", pill: "cancelled" },
  cancelada: { label: "Consulta cancelada", icon: "✕", pill: "cancelled" },
  reagendado: { label: "Consulta reagendada", icon: "↻", pill: "rescheduled" },
  reagendada: { label: "Consulta reagendada", icon: "↻", pill: "rescheduled" },
  concluido: { label: "Consulta concluída", icon: "✔", pill: "completed" },
  concluida: { label: "Consulta concluída", icon: "✔", pill: "completed" },
  completed: { label: "Consulta concluída", icon: "✔", pill: "completed" },
};

const BLOCK_CATEGORIES = [
  ["intervalo", "Intervalo"],
  ["almoco", "Almoço"],
  ["compromisso", "Compromisso"],
  ["reuniao", "Reunião"],
  ["ausencia", "Ausência"],
  ["ferias", "Férias"],
  ["indisponibilidade_temporaria", "Indisponibilidade temporária"],
];

const QUICK_STATUS_FILTERS = [
  ["", "Todos"],
  ["pendente_confirmacao", "Pendências"],
  ["confirmado", "Confirmadas"],
  ["reagendado", "Reagendadas"],
  ["concluido", "Concluídas"],
  ["cancelado", "Canceladas"],
  ["recusado", "Recusadas"],
];

function toISO(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function fromISO(value) {
  const [year, month, day] = String(value).slice(0, 10).split("-").map(Number);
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
  } else if (view === "list") {
    start.setDate(start.getDate() - 7);
    end.setDate(end.getDate() + 30);
  }
  return { start: toISO(start), end: toISO(end) };
}

function shiftDate(date, view, direction) {
  const next = new Date(date);
  if (view === "month") next.setMonth(next.getMonth() + direction);
  else if (view === "week") next.setDate(next.getDate() + direction * 7);
  else if (view === "list") next.setDate(next.getDate() + direction * 30);
  else next.setDate(next.getDate() + direction);
  return next;
}

function statusMeta(status) {
  const key = String(status || "").trim().toLowerCase();
  return STATUS_META[key] || { label: status || "Status não informado", icon: "•", pill: "default" };
}

function statusLabel(status) {
  return statusMeta(status).label;
}

export default function AgendaCalendar({
  role,
  doctors = [],
  clinics = [],
  focusAppointment = null,
  onClearFocusAppointment,
  onAppointmentsChanged,
}) {
  const [view, setView] = useState("month");
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [clinicId, setClinicId] = useState("");
  const [status, setStatus] = useState("");
  const [modality, setModality] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [patientSearch, setPatientSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [includeDemo, setIncludeDemo] = useState(false);

  const [events, setEvents] = useState([]);
  const [blocks, setBlocks] = useState([]);
  const [availableByDay, setAvailableByDay] = useState({});
  const [calendarClinics, setCalendarClinics] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [selectedEvent, setSelectedEvent] = useState(null);
  const [changingId, setChangingId] = useState(null);
  const [refusalReason, setRefusalReason] = useState("");
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleHour, setRescheduleHour] = useState("");
  const [rescheduleReason, setRescheduleReason] = useState("");
  const [rescheduleSlots, setRescheduleSlots] = useState([]);
  const [rescheduleLoading, setRescheduleLoading] = useState(false);

  const [blockDate, setBlockDate] = useState("");
  const [blockEndDate, setBlockEndDate] = useState("");
  const [blockStart, setBlockStart] = useState("08:00");
  const [blockEnd, setBlockEnd] = useState("09:00");
  const [blockCategory, setBlockCategory] = useState("intervalo");
  const [blockReason, setBlockReason] = useState("");
  const [blockDoctorId, setBlockDoctorId] = useState("");
  const [blockConflictPrompt, setBlockConflictPrompt] = useState("");
  const [savingBlock, setSavingBlock] = useState(false);
  const [removingBlockId, setRemovingBlockId] = useState(null);

  const loadRequestIdRef = useRef(0);
  const actionBusyRef = useRef(false);

  const period = useMemo(() => {
    const base = periodFor(view, selectedDate);
    if (customStart && customEnd && customEnd >= customStart) {
      return { start: customStart, end: customEnd };
    }
    return base;
  }, [customEnd, customStart, selectedDate, view]);

  useEffect(() => {
    if (!focusAppointment) return;
    if (focusAppointment.data) {
      setSelectedDate(fromISO(focusAppointment.data));
      setView("day");
    }
    setSelectedEvent(focusAppointment);
    setRescheduleOpen(false);
    setRefusalReason("");
    onClearFocusAppointment?.();
  }, [focusAppointment, onClearFocusAppointment]);

  async function loadCalendar() {
    const requestId = ++loadRequestIdRef.current;
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        dataInicial: period.start,
        dataFinal: period.end,
      });
      if (role === "admin" && doctorId) params.set("medicoId", doctorId);
      if ((role === "admin" || role === "medico") && clinicId) params.set("clinicaId", clinicId);
      if (status) params.set("status", status);
      if (modality) params.set("modalidade", modality);
      if (role === "admin" && specialty) params.set("especialidade", specialty);
      if ((role === "admin" || role === "medico") && appliedSearch.trim()) {
        params.set("busca", appliedSearch.trim());
      }
      if (includeDemo) params.set("incluirDemonstracao", "true");
      const result = await apiRequest(`/agenda/calendario?${params}`);
      if (requestId !== loadRequestIdRef.current) return;
      setEvents(Array.isArray(result?.eventos) ? result.eventos : []);
      setBlocks(Array.isArray(result?.bloqueios) ? result.bloqueios : []);
      setAvailableByDay(result?.horariosDisponiveis || {});
      setCalendarClinics(Array.isArray(result?.clinicas) ? result.clinicas : []);
      setSummary(result?.resumo || {});
    } catch (requestError) {
      if (requestId !== loadRequestIdRef.current) return;
      setError(requestError.message);
      setEvents([]);
      setBlocks([]);
      setAvailableByDay({});
    } finally {
      if (requestId === loadRequestIdRef.current) setLoading(false);
    }
  }

  useEffect(() => {
    loadCalendar();
    return () => { loadRequestIdRef.current += 1; };
  }, [
    period.start,
    period.end,
    doctorId,
    clinicId,
    status,
    modality,
    specialty,
    appliedSearch,
    includeDemo,
  ]);

  useEffect(() => {
    if (!rescheduleOpen || !selectedEvent?.medicoId || !rescheduleDate) {
      setRescheduleSlots([]);
      return undefined;
    }
    let active = true;
    setRescheduleLoading(true);
    getDoctorAvailability(selectedEvent.medicoId, rescheduleDate, {
      clinicId: selectedEvent.clinicaId || undefined,
    })
      .then((result) => {
        if (!active) return;
        const free = (result?.horarios || []).filter((slot) => slot.disponivel);
        setRescheduleSlots(free);
        setRescheduleHour((current) =>
          free.some((item) => item.hora === current) ? current : (free[0]?.hora || ""),
        );
      })
      .catch(() => {
        if (active) setRescheduleSlots([]);
      })
      .finally(() => {
        if (active) setRescheduleLoading(false);
      });
    return () => { active = false; };
  }, [rescheduleDate, rescheduleOpen, selectedEvent?.clinicaId, selectedEvent?.medicoId]);

  async function changeAppointment(nextStatus, extra = {}) {
    if (!selectedEvent?.id || actionBusyRef.current) return;
    actionBusyRef.current = true;
    setChangingId(selectedEvent.id);
    setError("");
    setNotice("");
    try {
      await updateAppointmentStatus(selectedEvent.id, nextStatus, extra);
      const messages = {
        confirmado: "Consulta confirmada e paciente notificado.",
        recusado: "Solicitação recusada e horário liberado.",
        cancelado: "Consulta cancelada.",
        concluido: "Consulta marcada como concluída.",
      };
      setNotice(messages[nextStatus] || "Consulta atualizada.");
      setSelectedEvent(null);
      setRefusalReason("");
      setRescheduleOpen(false);
      await loadCalendar();
      await onAppointmentsChanged?.();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      actionBusyRef.current = false;
      setChangingId(null);
    }
  }

  async function submitReschedule(event) {
    event.preventDefault();
    if (!selectedEvent?.id || !rescheduleDate || !rescheduleHour || actionBusyRef.current) return;
    actionBusyRef.current = true;
    setChangingId(selectedEvent.id);
    setError("");
    setNotice("");
    try {
      await rescheduleAppointment(selectedEvent.id, {
        date: rescheduleDate,
        hour: rescheduleHour,
        clinicId: selectedEvent.clinicaId,
        reason: rescheduleReason.trim(),
      });
      setNotice(`Consulta reagendada para ${formatDate(rescheduleDate)} às ${rescheduleHour}.`);
      setSelectedEvent(null);
      setRescheduleOpen(false);
      setRescheduleReason("");
      await loadCalendar();
      await onAppointmentsChanged?.();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      actionBusyRef.current = false;
      setChangingId(null);
    }
  }

  async function removeBlock(block) {
    if (!block?.id || role !== "medico" || actionBusyRef.current) return;
    if (!window.confirm(`Remover o bloqueio de ${formatDate(block.data)}, das ${block.inicio || "00:00"} às ${block.fim || "23:59"}?`)) return;
    actionBusyRef.current = true;
    setRemovingBlockId(block.id);
    setError("");
    setNotice("");
    try {
      await deleteCalendarBlock(block.id);
      setNotice("Bloqueio removido. O período voltou a seguir sua disponibilidade semanal.");
      await loadCalendar();
      await onAppointmentsChanged?.();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      actionBusyRef.current = false;
      setRemovingBlockId(null);
    }
  }

  async function saveBlock(event, confirmConflict = false) {
    event?.preventDefault();
    if (!blockDate || savingBlock) return;
    setSavingBlock(true);
    setError("");
    setNotice("");
    setBlockConflictPrompt("");
    try {
      const response = await apiRequest("/agenda/bloqueios", {
        method: "POST",
        body: JSON.stringify({
          data: blockDate,
          ...(blockEndDate && blockEndDate > blockDate ? { dataFim: blockEndDate } : {}),
          inicio: blockStart,
          fim: blockEnd,
          categoria: blockCategory,
          motivo: blockReason.trim(),
          confirmarConflito: confirmConflict,
          ...(role === "admin" && blockDoctorId ? { medicoId: blockDoctorId } : {}),
        }),
      });
      setNotice(response?.mensagem || "Horário bloqueado com sucesso.");
      setBlockReason("");
      setBlockEndDate("");
      await loadCalendar();
      await onAppointmentsChanged?.();
    } catch (requestError) {
      if (requestError.status === 409 && /Há uma consulta ativa/.test(requestError.message)) {
        setBlockConflictPrompt(requestError.message);
      } else {
        setError(requestError.message);
      }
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

  function freeSlotsForDate(date) {
    const iso = toISO(date);
    return (availableByDay[iso] || []).filter((slot) => slot.disponivel);
  }

  function navigate(direction) {
    setCustomStart("");
    setCustomEnd("");
    setSelectedDate((current) => shiftDate(current, view, direction));
  }

  function goToday() {
    setCustomStart("");
    setCustomEnd("");
    setSelectedDate(new Date());
  }

  function capitalizeFirst(text) {
    if (!text) return "";
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  function periodLabel() {
    if (customStart && customEnd && customEnd >= customStart) {
      return `${fromISO(customStart).toLocaleDateString("pt-BR")} — ${fromISO(customEnd).toLocaleDateString("pt-BR")}`;
    }
    if (view === "month") {
      return capitalizeFirst(
        selectedDate.toLocaleDateString("pt-BR", {
          month: "long",
          year: "numeric",
        }),
      );
    }
    if (view === "day") {
      return capitalizeFirst(
        selectedDate.toLocaleDateString("pt-BR", {
          weekday: "long",
          day: "2-digit",
          month: "long",
        }),
      );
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

  const clinicFilterOptions = role === "admin" ? clinics : calendarClinics;
  const todayIso = toISO(new Date());
  const selectedStatusKey = String(selectedEvent?.status || "").toLowerCase();
  const canConfirmOrRefuse =
    (role === "admin" || role === "medico") &&
    ["pendente_confirmacao", "pendente", "agendado"].includes(selectedStatusKey);
  const canManageConfirmed =
    (role === "admin" || role === "medico") &&
    ["confirmado", "confirmada", "reagendado", "reagendada"].includes(selectedStatusKey);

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
                ? "Visualize exclusivamente seus atendimentos, horários livres e bloqueios."
                : "Acompanhe suas solicitações, consultas e histórico."}
          </p>
        </div>
        <span aria-hidden="true" className="heading-icon">▦</span>
      </div>

      {(role === "medico" || role === "admin") && (
        <form className="agenda-block-form" onSubmit={(event) => saveBlock(event, false)}>
          <strong>Bloquear período ou registrar ausência</strong>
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
            Tipo de bloqueio
            <select
              onChange={(event) => setBlockCategory(event.target.value)}
              value={blockCategory}
            >
              {BLOCK_CATEGORIES.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label>
            Data inicial
            <input
              min={todayIso}
              onChange={(event) => setBlockDate(event.target.value)}
              required
              type="date"
              value={blockDate}
            />
          </label>
          <label>
            Data final (opcional)
            <input
              min={blockDate || todayIso}
              onChange={(event) => setBlockEndDate(event.target.value)}
              type="date"
              value={blockEndDate}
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
            Motivo administrativo
            <input
              onChange={(event) => setBlockReason(event.target.value)}
              placeholder="Ex.: reunião clínica ou almoço"
              value={blockReason}
            />
          </label>
          <Button disabled={savingBlock} type="submit">
            {savingBlock ? "Bloqueando..." : "Bloquear horário"}
          </Button>
          {blockConflictPrompt && (
            <div className="agenda-block-conflict" role="alert">
              <p>{blockConflictPrompt}</p>
              <Button
                disabled={savingBlock}
                onClick={() => saveBlock(null, true)}
                type="button"
                variant="quiet-light"
              >
                Bloquear preservando consultas existentes
              </Button>
            </div>
          )}
        </form>
      )}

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

      {role === "medico" && (
        <div className="agenda-quick-filters" aria-label="Filtros rápidos por status">
          {QUICK_STATUS_FILTERS.map(([value, label]) => (
            <button
              aria-pressed={status === value}
              className={status === value ? "active" : ""}
              key={label}
              onClick={() => setStatus(value)}
              type="button"
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <div className="agenda-filters">
        {role !== "paciente" && (
          <form
            className="agenda-patient-search"
            onSubmit={(event) => {
              event.preventDefault();
              setAppliedSearch(patientSearch.trim());
            }}
          >
            <label>
              Pesquisar paciente
              <input
                autoComplete="off"
                onChange={(event) => {
                  setPatientSearch(event.target.value);
                  if (!event.target.value.trim()) setAppliedSearch("");
                }}
                placeholder="Nome do paciente"
                type="search"
                value={patientSearch}
              />
            </label>
            <Button type="submit" variant="quiet-light">Buscar</Button>
          </form>
        )}

        <label>
          Data inicial (período)
          <input
            onChange={(event) => setCustomStart(event.target.value)}
            type="date"
            value={customStart}
          />
        </label>
        <label>
          Data final (período)
          <input
            min={customStart}
            onChange={(event) => setCustomEnd(event.target.value)}
            type="date"
            value={customEnd}
          />
        </label>
        {(customStart || customEnd) && (
          <Button
            onClick={() => { setCustomStart(""); setCustomEnd(""); }}
            type="button"
            variant="quiet-light"
          >
            Limpar período
          </Button>
        )}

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

        {clinicFilterOptions.length > 0 && (
          <label>
            Clínica
            <select
              onChange={(event) => setClinicId(event.target.value)}
              value={clinicId}
            >
              <option value="">Todas</option>
              {clinicFilterOptions.map((clinic) => (
                <option key={clinic.id} value={String(clinic.id)}>
                  {clinic.nome || clinic.name}
                </option>
              ))}
            </select>
          </label>
        )}

        <label>
          Modalidade
          <select
            onChange={(event) => setModality(event.target.value)}
            value={modality}
          >
            <option value="">Todas</option>
            <option value="PRESENCIAL">Presencial</option>
            <option value="ONLINE">Online</option>
          </select>
        </label>

        <label>
          Status
          <select
            onChange={(event) => setStatus(event.target.value)}
            value={status}
          >
            <option value="">Todos</option>
            <option value="pendente_confirmacao">Solicitação pendente</option>
            <option value="confirmado">Consulta confirmada</option>
            <option value="reagendado">Consulta reagendada</option>
            <option value="concluido">Consulta concluída</option>
            <option value="recusado">Solicitação recusada</option>
            <option value="cancelado">Consulta cancelada</option>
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
        <span><strong>{summary.reagendadas || 0}</strong> reagendadas</span>
        <span><strong>{summary.concluidas || 0}</strong> concluídas</span>
        <span><strong>{summary.canceladas || 0}</strong> canceladas</span>
        <span><strong>{summary.bloqueios || 0}</strong> bloqueios</span>
        {role === "medico" && (
          <span><strong>{summary.horariosLivres || 0}</strong> horários livres</span>
        )}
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
            const iso = toISO(date);
            const dayEvents = eventsForDate(date);
            const dayBlocks = blocksForDate(date);
            const dayFree = freeSlotsForDate(date);
            const outside = date.getMonth() !== selectedDate.getMonth();
            const isToday = iso === todayIso;
            return (
              <button
                aria-label={`${iso}, ${dayEvents.length} consultas, ${dayBlocks.length} bloqueios${role === "medico" ? `, ${dayFree.length} horários livres` : ""}`}
                className={`agenda-month-day ${outside ? "outside" : ""} ${isToday ? "today" : ""}`}
                key={iso}
                onClick={() => {
                  setSelectedDate(date);
                  setView("day");
                }}
                type="button"
              >
                <strong>{date.getDate()}</strong>
                {dayEvents.slice(0, 3).map((event) => {
                  const meta = statusMeta(event.status);
                  return (
                    <span className={`agenda-event-status ${event.status}`} key={event.id}>
                      <span aria-hidden="true">{meta.icon} </span>
                      {event.hora} · {role === "admin" ? event.profissionalNome : (event.pacienteNome || event.profissionalNome || "Consulta")}
                      {event.isDemo ? " · DEMO" : ""}
                    </span>
                  );
                })}
                {dayEvents.length > 3 && (
                  <span className="agenda-more-marker">+{dayEvents.length - 3} consulta(s)</span>
                )}
                {dayBlocks.length > 0 && (
                  <span className="agenda-block-marker">
                    ⛔ {dayBlocks.length} bloqueio(s)
                  </span>
                )}
                {role === "medico" && dayFree.length > 0 && !outside && (
                  <span className="agenda-free-marker">
                    ○ {dayFree.length} livre(s)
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
            const iso = toISO(date);
            const dayEvents = eventsForDate(date);
            const dayBlocks = blocksForDate(date);
            const dayFree = freeSlotsForDate(date);
            return (
              <section className={`agenda-week-column ${iso === todayIso ? "today" : ""}`} key={iso}>
                <button
                  onClick={() => {
                    setSelectedDate(date);
                    setView("day");
                  }}
                  type="button"
                >
                  {date.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit" })}
                </button>
                {role === "medico" && (
                  <span className="agenda-week-free-count">
                    {dayFree.length} horário(s) livre(s)
                  </span>
                )}
                {dayBlocks.map((block) => (
                  <div className="agenda-block-event" key={block.id}>
                    ⛔ {block.inicio}–{block.fim} · {block.motivo || "Bloqueado"}
                  </div>
                ))}
                {dayEvents.map((event) => {
                  const meta = statusMeta(event.status);
                  return (
                    <button
                      className={`agenda-list-event ${event.status}`}
                      key={event.id}
                      onClick={() => {
                        setSelectedEvent(event);
                        setRescheduleOpen(false);
                        setRefusalReason("");
                      }}
                      type="button"
                    >
                      <strong>{meta.icon} {event.hora} · {meta.label}</strong>
                      <small>{role === "admin" ? event.profissionalNome : event.pacienteNome || event.profissionalNome}</small>
                      <small>{event.modalidade || "PRESENCIAL"}{event.duracaoMinutos ? ` · ${event.duracaoMinutos} min` : ""}</small>
                      {event.isDemo && <small>DADO FICTÍCIO — DEMONSTRAÇÃO</small>}
                    </button>
                  );
                })}
              </section>
            );
          })}
        </div>
      ) : view === "day" ? (
        <div className="agenda-day-view">
          <h3>{selectedDate.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" })}</h3>
          {blocksForDate(selectedDate).map((block) => (
            <div className="agenda-block-event agenda-block-event-manage" key={block.id}>
              <span>⛔ {block.inicio}–{block.fim} · Bloqueado · {block.motivo}</span>
              {role === "medico" && /^\d+$/.test(String(block.id)) && (
                <Button
                  disabled={removingBlockId === block.id}
                  onClick={() => removeBlock(block)}
                  type="button"
                  variant="quiet-light"
                >
                  {removingBlockId === block.id ? "Removendo..." : "Remover bloqueio"}
                </Button>
              )}
            </div>
          ))}
          {eventsForDate(selectedDate).map((event) => {
            const meta = statusMeta(event.status);
            return (
              <button
                className={`agenda-list-event ${event.status}`}
                key={event.id}
                onClick={() => {
                  setSelectedEvent(event);
                  setRescheduleOpen(false);
                  setRefusalReason("");
                }}
                type="button"
              >
                <strong>{meta.icon} {event.hora} · {meta.label}</strong>
                <span>{role === "admin" ? `${event.profissionalNome} · ${event.pacienteNome || ""}` : (event.pacienteNome || event.profissionalNome || "Consulta")}</span>
                <span>
                  {event.modalidade || "PRESENCIAL"}
                  {event.duracaoMinutos ? ` · ${event.duracaoMinutos} min` : ""}
                  {event.clinicaNome ? ` · ${event.clinicaNome}` : ""}
                </span>
                {event.isDemo && <small>DADO FICTÍCIO — DEMONSTRAÇÃO</small>}
              </button>
            );
          })}
          {eventsForDate(selectedDate).length === 0 && blocksForDate(selectedDate).length === 0 && (
            <div className="empty-state">Nenhuma consulta ou bloqueio registrado neste dia.</div>
          )}
          {role === "medico" && freeSlotsForDate(selectedDate).length > 0 && (
            <div className="agenda-day-free-slots">
              <h4>Horários livres disponíveis neste dia</h4>
              <div className="agenda-free-chip-list">
                {freeSlotsForDate(selectedDate).map((slot) => (
                  <span className="agenda-free-chip" key={`${slot.hora}-${slot.clinicaId || "global"}`}>
                    ○ {slot.hora}{slot.fim ? `–${slot.fim}` : ""}{slot.clinicaNome ? ` (${slot.clinicaNome})` : ""}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="agenda-list-view">
          {events.map((event) => {
            const meta = statusMeta(event.status);
            return (
              <button
                className={`agenda-list-event ${event.status}`}
                key={event.id}
                onClick={() => {
                  setSelectedEvent(event);
                  setRescheduleOpen(false);
                  setRefusalReason("");
                }}
                type="button"
              >
                <strong>{meta.icon} {formatDate(event.data)} às {event.hora} · {meta.label}</strong>
                <span>{role === "admin" ? `${event.profissionalNome} · ${event.pacienteNome || ""}` : (event.pacienteNome || event.profissionalNome || "Consulta")}</span>
                <span>
                  {event.modalidade || "PRESENCIAL"}
                  {event.duracaoMinutos ? ` · ${event.duracaoMinutos} min` : ""}
                  {event.clinicaNome ? ` · ${event.clinicaNome}` : ""}
                </span>
                {event.isDemo && <small>DADO FICTÍCIO — DEMONSTRAÇÃO</small>}
              </button>
            );
          })}
          {events.length === 0 && (
            <div className="empty-state">Nenhuma consulta encontrada no período.</div>
          )}
        </div>
      )}

      {selectedEvent && (
        <aside className="agenda-event-detail" aria-label="Detalhes da consulta">
          <div className="agenda-detail-heading">
            <h3>Detalhes do atendimento</h3>
            <Button
              onClick={() => {
                setSelectedEvent(null);
                setRescheduleOpen(false);
                setRefusalReason("");
              }}
              type="button"
              variant="quiet-light"
            >
              Fechar
            </Button>
          </div>
          <p>
            <strong>Estado:</strong> {statusMeta(selectedEvent.status).icon} {statusLabel(selectedEvent.status)}
          </p>
          <p>
            <strong>Data e horário:</strong> {formatDate(selectedEvent.data)} às {selectedEvent.hora}
            {selectedEvent.duracaoMinutos ? ` (${selectedEvent.duracaoMinutos} min)` : ""}
          </p>
          {selectedEvent.profissionalNome && role !== "medico" && (
            <p><strong>Profissional:</strong> {selectedEvent.profissionalNome}</p>
          )}
          {role !== "paciente" && selectedEvent.pacienteNome && (
            <p><strong>Paciente:</strong> {selectedEvent.pacienteNome}</p>
          )}
          {selectedEvent.modalidade && (
            <p><strong>Modalidade:</strong> {selectedEvent.modalidade}</p>
          )}
          {(selectedEvent.clinicaNome || selectedEvent.clinicaEndereco) && (
            <p>
              <strong>Local:</strong>{" "}
              {[selectedEvent.clinicaNome, selectedEvent.clinicaEndereco].filter(Boolean).join(" — ")}
            </p>
          )}
          {selectedEvent.observacoes && (
            <p><strong>Observações administrativas:</strong> {selectedEvent.observacoes}</p>
          )}
          {selectedEvent.motivoRecusa && (
            <p><strong>Motivo da recusa:</strong> {selectedEvent.motivoRecusa}</p>
          )}
          {role !== "paciente" && selectedEvent.resumoTriagem && (
            <div className="agenda-triage-summary">
              <strong>Contexto autorizado da pré-triagem</strong>
              {selectedEvent.resumoTriagem.queixaPrincipal && (
                <p>Queixa informada: {selectedEvent.resumoTriagem.queixaPrincipal}</p>
              )}
              {selectedEvent.resumoTriagem.duracao && (
                <p>Duração relatada: {selectedEvent.resumoTriagem.duracao}</p>
              )}
              {selectedEvent.resumoTriagem.localizacao && (
                <p>Região: {selectedEvent.resumoTriagem.localizacao}</p>
              )}
            </div>
          )}
          {Array.isArray(selectedEvent.historicoReagendamentos) && selectedEvent.historicoReagendamentos.length > 0 && (
            <div className="agenda-reschedule-history">
              <strong>Histórico de reagendamentos</strong>
              {selectedEvent.historicoReagendamentos.map((entry, idx) => (
                <p key={`${entry.alteradoEm || idx}`}>
                  Anterior: {formatDate(entry.dataAnterior)} às {entry.horaAnterior} → {formatDate(entry.novaData)} às {entry.novaHora}
                  {entry.motivo ? ` (${entry.motivo})` : ""}
                </p>
              ))}
            </div>
          )}
          {selectedEvent.isDemo && (
            <Feedback kind="attention">
              DADO FICTÍCIO — DEMONSTRAÇÃO
            </Feedback>
          )}

          {canConfirmOrRefuse && (
            <div className="agenda-detail-decision">
              <label>
                Motivo (opcional ao recusar)
                <input
                  onChange={(event) => setRefusalReason(event.target.value)}
                  placeholder="Ex.: indisponibilidade clínica neste horário"
                  value={refusalReason}
                />
              </label>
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
                  onClick={() =>
                    changeAppointment(
                      role === "medico" ? "recusado" : "cancelado",
                      refusalReason.trim() ? { motivoRecusa: refusalReason.trim() } : {},
                    )
                  }
                  type="button"
                  variant="quiet-light"
                >
                  {role === "medico" ? "Recusar solicitação" : "Cancelar consulta"}
                </Button>
                <Button
                  disabled={changingId === selectedEvent.id}
                  onClick={() => {
                    setRescheduleOpen((prev) => !prev);
                    setRescheduleDate(selectedEvent.data || todayIso);
                  }}
                  type="button"
                  variant="quiet-light"
                >
                  Reagendar
                </Button>
              </div>
            </div>
          )}

          {canManageConfirmed && (
            <div className="agenda-detail-actions">
              {role === "medico" && (
                <Button
                  disabled={changingId === selectedEvent.id}
                  onClick={() => changeAppointment("concluido")}
                  type="button"
                >
                  Marcar concluída
                </Button>
              )}
              <Button
                disabled={changingId === selectedEvent.id}
                onClick={() => {
                  setRescheduleOpen((prev) => !prev);
                  setRescheduleDate(selectedEvent.data || todayIso);
                }}
                type="button"
                variant="quiet-light"
              >
                Reagendar
              </Button>
              <Button
                disabled={changingId === selectedEvent.id}
                onClick={() => changeAppointment("cancelado")}
                type="button"
                variant="quiet-light"
              >
                Cancelar
              </Button>
            </div>
          )}

          {rescheduleOpen && (
            <form className="agenda-reschedule-form" onSubmit={submitReschedule}>
              <strong>Reagendar consulta</strong>
              <label>
                Nova data
                <input
                  min={todayIso}
                  onChange={(event) => setRescheduleDate(event.target.value)}
                  required
                  type="date"
                  value={rescheduleDate}
                />
              </label>
              <label>
                Horário disponível
                <select
                  disabled={rescheduleLoading || rescheduleSlots.length === 0}
                  onChange={(event) => setRescheduleHour(event.target.value)}
                  required
                  value={rescheduleHour}
                >
                  {rescheduleLoading ? (
                    <option value="">Consultando agenda...</option>
                  ) : rescheduleSlots.length === 0 ? (
                    <option value="">Sem horários livres nesta data</option>
                  ) : (
                    rescheduleSlots.map((slot) => (
                      <option key={`${slot.hora}-${slot.clinicaId || "g"}`} value={slot.hora}>
                        {slot.hora}{slot.clinicaNome ? ` · ${slot.clinicaNome}` : ""}
                      </option>
                    ))
                  )}
                </select>
              </label>
              <label>
                Motivo do reagendamento
                <input
                  onChange={(event) => setRescheduleReason(event.target.value)}
                  placeholder="Ex.: ajuste de escala"
                  value={rescheduleReason}
                />
              </label>
              <Button
                disabled={changingId === selectedEvent.id || rescheduleLoading || !rescheduleHour}
                type="submit"
              >
                {changingId === selectedEvent.id ? "Reagendando..." : "Salvar novo horário"}
              </Button>
            </form>
          )}
        </aside>
      )}
    </section>
  );
}
