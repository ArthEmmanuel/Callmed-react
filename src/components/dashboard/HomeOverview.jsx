import { useCallback, useEffect, useRef, useState } from "react";
import { getProfessionalSummary } from "../../services/appointments.js";
import { formatDate } from "../../utils/date.js";
import Button from "../ui/Button.jsx";
import Feedback from "../ui/Feedback.jsx";

function getAppointmentDate(value) {
  if (!value) return null;
  const [year, month, day] = value.slice(0, 10).split("-");
  return new Date(Number(year), Number(month) - 1, Number(day));
}

export default function HomeOverview({
  user,
  role,
  appointments,
  appointmentsError,
  appointmentsLoading,
  appointmentsReloadKey = 0,
  doctors,
  clinics,
  specialties,
  directoryErrors,
  directoryLoading,
  onNavigate,
  onOpenAppointment,
}) {
  const isPatient = role === "paciente";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const nextAppointment = appointments
    .filter((appointment) => {
      const date = getAppointmentDate(appointment.data);
      return date && date >= today && !/cancelad|recusad|concluid/i.test(appointment.status || "");
    })
    .sort((left, right) =>
      `${left.data} ${left.hora}`.localeCompare(
        `${right.data} ${right.hora}`,
      ),
    )[0];
  const greetingName =
    user?.nome
      ?.trim()
      ?.replace(/^(dr(a)?\.?\s+)/i, "")
      ?.split(/\s+/)[0] || "bem-vindo(a)";

  if (role === "medico") {
    return (
      <ProfessionalHome
        appointments={appointments}
        appointmentsError={appointmentsError}
        appointmentsLoading={appointmentsLoading}
        appointmentsReloadKey={appointmentsReloadKey}
        greetingName={greetingName}
        onNavigate={onNavigate}
        onOpenAppointment={onOpenAppointment}
        user={user}
      />
    );
  }

  const cards = [
    {
      label: "Profissionais",
      value: directoryLoading ? "…" : directoryErrors.doctors ? "—" : doctors.length,
      icon: "✚",
      section: "professionals",
    },
    {
      label: "Clínicas",
      value: directoryLoading ? "…" : directoryErrors.clinics ? "—" : clinics.length,
      icon: "⌂",
      section: "professionals",
    },
    {
      label: "Especialidades",
      value: directoryLoading
        ? "…"
        : directoryErrors.specialties
          ? "—"
          : specialties.length,
      icon: "✳",
      section: "professionals",
    },
    {
      label: isPatient ? "Minhas consultas" : "Minha agenda",
      value: appointmentsLoading
        ? "…"
        : appointmentsError
          ? "—"
          : appointments.length,
      icon: "▦",
      section: "appointments",
    },
  ];

  return (
    <>
      <section className="welcome">
        <div>
          <p className="eyebrow">CUIDADO CONECTADO</p>
          <h1>Olá, {greetingName}.</h1>
          <p>
            {role === "paciente"
              ? "Encontre atendimento, organize sua agenda e acompanhe seu cuidado em um só lugar."
              : "Acompanhe seus atendimentos e mantenha seu perfil profissional atualizado."}
          </p>
        </div>
        <div aria-hidden="true" className="welcome-icon">
          ✳
        </div>
      </section>

      <section aria-label="Resumo da sua conta" className="overview-grid">
        {cards.map((card) => (
          <button
            className="overview-card"
            key={card.label}
            onClick={() => onNavigate(card.section)}
            type="button"
          >
            <span aria-hidden="true" className="overview-icon">
              {card.icon}
            </span>
            <span className="overview-card-copy">
              <span>{card.label}</span>
              <strong>{card.value}</strong>
            </span>
            <span aria-hidden="true" className="overview-arrow">
              →
            </span>
          </button>
        ))}
      </section>

      <section className="home-feature-grid">
        <article className="panel home-feature home-feature-primary">
          <p className="eyebrow">{isPatient ? "ENCONTRE CUIDADO" : "SUA PRÁTICA"}</p>
          <h2>
            {isPatient
              ? "Um caminho simples até o atendimento"
              : "Acompanhe seus atendimentos"}
          </h2>
          <p>
            {isPatient
              ? "Pesquise profissionais e clínicas ou use o matchmaking para receber recomendações baseadas no que você procura."
              : "Acesse sua agenda, consulte a rede profissional e mantenha seus dados atualizados."}
          </p>
          <div className="home-actions">
            <Button
              onClick={() => onNavigate(isPatient ? "professionals" : "appointments")}
              type="button"
            >
              {isPatient ? "Buscar profissionais" : "Ver minha agenda"}
            </Button>
            <Button
              onClick={() => onNavigate(isPatient ? "matchmaking" : "professionals")}
              type="button"
              variant="quiet-light"
            >
              {isPatient ? "Iniciar matchmaking" : "Explorar profissionais"}
            </Button>
          </div>
        </article>

        <article className="panel next-appointment-card">
          <p className="eyebrow">PRÓXIMO ATENDIMENTO</p>
          {appointmentsLoading ? (
            <>
              <h2>Carregando agenda...</h2>
              <p>Buscando seus próximos atendimentos.</p>
            </>
          ) : appointmentsError ? (
            <>
              <h2>Agenda indisponível</h2>
              <p>Não foi possível carregar suas consultas agora.</p>
              <Button
                onClick={() => onNavigate("appointments")}
                type="button"
                variant="quiet-light"
              >
                Ver consultas
              </Button>
            </>
          ) : nextAppointment ? (
            <>
              <h2>{formatDate(nextAppointment.data)}</h2>
              <p>
                {nextAppointment.hora} ·{" "}
                {role === "paciente"
                  ? nextAppointment.medicoNome || "Profissional"
                  : nextAppointment.pacienteNome || "Paciente"}
              </p>
              <p className="next-appointment-status">
                <span className="status-pill">
                  {/pendente|agendad/i.test(nextAppointment.status || "")
                    ? "Solicitação pendente"
                    : /confirmad/i.test(nextAppointment.status || "")
                      ? "Consulta confirmada"
                      : nextAppointment.status || "Agendado"}
                </span>
              </p>
              <Button
                onClick={() => onNavigate("appointments")}
                type="button"
                variant="quiet-light"
              >
                Ver agenda
              </Button>
            </>
          ) : (
            <>
              <h2>Nenhuma consulta próxima</h2>
              <p>Quando houver um agendamento, ele aparecerá aqui.</p>
              <Button
                onClick={() =>
                  onNavigate(role === "paciente" ? "matchmaking" : "appointments")
                }
                type="button"
                variant="quiet-light"
              >
                {role === "paciente" ? "Encontrar profissional" : "Ver agenda"}
              </Button>
            </>
          )}
        </article>
      </section>

      {role === "paciente" && (
        <section className="home-shortcuts">
          <button onClick={() => onNavigate("triage")} type="button">
            <span aria-hidden="true">✦</span>
            <span>
              <strong>Pré-triagem guiada</strong>
              <small>Organize informações para conversar com um profissional.</small>
            </span>
            <span aria-hidden="true">→</span>
          </button>
          <button onClick={() => onNavigate("profile")} type="button">
            <span aria-hidden="true">◉</span>
            <span>
              <strong>Meu perfil</strong>
              <small>Mantenha seus dados de contato atualizados.</small>
            </span>
            <span aria-hidden="true">→</span>
          </button>
        </section>
      )}
    </>
  );
}

function localDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function statusOf(appointment) {
  return String(appointment?.status || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
}

function appointmentDateTime(appointment) {
  const date = String(appointment?.data || "").slice(0, 10);
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = String(appointment?.hora || "00:00").split(":").map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day, hour || 0, minute || 0);
}

const APPOINTMENT_STATUS_TEXT = {
  pendente_confirmacao: "Aguardando confirmação",
  pendente: "Pendente",
  agendado: "Aguardando confirmação",
  confirmado: "Confirmada",
  confirmada: "Confirmada",
  reagendado: "Reagendada",
  reagendada: "Reagendada",
  cancelado: "Cancelada",
  cancelada: "Cancelada",
  recusado: "Recusada",
  recusada: "Recusada",
  concluido: "Concluída",
  concluida: "Concluída",
  completed: "Concluída",
};

function labelStatus(status) {
  return APPOINTMENT_STATUS_TEXT[statusOf(status ? { status } : {})] || status || "Não informado";
}

function ProfessionalHome({
  appointments,
  appointmentsError,
  appointmentsLoading,
  appointmentsReloadKey,
  greetingName,
  onNavigate,
  onOpenAppointment,
  user,
}) {
  const [summaryData, setSummaryData] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState("");
  const [reportPeriod, setReportPeriod] = useState("mes");
  const [customStart, setCustomStart] = useState(() => localDateKey(new Date()));
  const [customEnd, setCustomEnd] = useState(() => localDateKey(new Date()));
  const summaryRequestRef = useRef(0);

  const loadSummary = useCallback(async () => {
    if (reportPeriod === "personalizado" && (!customStart || !customEnd || customEnd < customStart)) {
      return;
    }
    const reqId = ++summaryRequestRef.current;
    setSummaryLoading(true);
    setSummaryError("");
    try {
      const result = await getProfessionalSummary({
        period: reportPeriod,
        dateFrom: customStart,
        dateTo: customEnd,
      });
      if (reqId === summaryRequestRef.current) {
        setSummaryData(result);
      }
    } catch (requestError) {
      if (reqId === summaryRequestRef.current) {
        setSummaryError(requestError.message || "Não foi possível carregar o resumo profissional.");
      }
    } finally {
      if (reqId === summaryRequestRef.current) setSummaryLoading(false);
    }
  }, [customEnd, customStart, reportPeriod]);

  useEffect(() => {
    loadSummary();
    return () => { summaryRequestRef.current += 1; };
  }, [appointmentsReloadKey, loadSummary, user?.id]);

  const now = new Date();
  const todayKey = localDateKey(now);
  const monthKey = todayKey.slice(0, 7);
  const realAppointments = appointments.filter(
    (item) => item?.isDemo !== true && item?.dataOrigin !== "demo",
  );
  const pending = realAppointments.filter((item) =>
    ["pendente", "pendente_confirmacao", "agendado"].includes(statusOf(item)),
  );
  const todayAppointments = realAppointments
    .filter(
      (item) =>
        String(item.data || "").slice(0, 10) === todayKey &&
        !["cancelado", "cancelada", "recusado", "recusada"].includes(statusOf(item)),
    )
    .sort((left, right) => String(left.hora || "").localeCompare(String(right.hora || "")));
  const monthAppointments = realAppointments.filter(
    (item) => String(item.data || "").slice(0, 7) === monthKey,
  );
  const completedThisMonth = monthAppointments.filter((item) =>
    ["concluido", "concluida", "completed"].includes(statusOf(item)),
  ).length;
  const cancelledThisMonth = monthAppointments.filter((item) =>
    ["cancelado", "cancelada", "recusado", "recusada"].includes(statusOf(item)),
  ).length;
  const fallbackNext = realAppointments
    .filter((item) => {
      const time = appointmentDateTime(item);
      return time && time > now && ![
        "cancelado", "cancelada", "recusado", "recusada", "concluido", "concluida", "completed",
      ].includes(statusOf(item));
    })
    .sort((left, right) => appointmentDateTime(left) - appointmentDateTime(right))[0];

  const todayInfo = summaryData?.hoje || {
    total: todayAppointments.length,
    concluidas: todayAppointments.filter((item) => ["concluido", "concluida"].includes(statusOf(item))).length,
    pendentes: todayAppointments.filter((item) => ["pendente", "pendente_confirmacao", "agendado"].includes(statusOf(item))).length,
    timeline: todayAppointments.map((item) => ({
      tipo: "consulta",
      hora: item.hora || "",
      id: item.id,
      titulo: item.pacienteNome || "Paciente",
      subtitulo: `${item.modalidade || "presencial"} · ${labelStatus(item.status)}`,
      status: item.status,
      consulta: item,
    })),
  };
  const requestsInfo = summaryData?.solicitacoes || {
    novas: pending.length,
    pendentesConfirmacao: pending.length,
    aguardandoResposta: pending.length,
    recusadas: 0,
  };
  const nextAppt = summaryData ? summaryData.proximaConsulta : fallbackNext;
  const agendaInfo = summaryData?.agenda || {
    horariosDisponiveisHoje: 0,
    horariosOcupadosHoje: 0,
    periodosBloqueadosHoje: 0,
    horariosDisponiveisAmanha: 0,
    proximoDiaDisponivel: null,
  };
  const monthInfo = summaryData?.mes || {
    total: monthAppointments.length,
    concluidas: completedThisMonth,
    canceladas: cancelledThisMonth,
    reagendamentos: 0,
  };
  const smartMessages = summaryData?.mensagensInteligentes || [];
  const report = summaryData?.relatorio || null;

  const isLoading = appointmentsLoading && summaryLoading;
  const hasLoadError = Boolean(appointmentsError && summaryError);

  const cards = [
    {
      label: "Consultas de hoje",
      value: isLoading ? "…" : hasLoadError ? "—" : todayInfo.total,
      detail: `${todayInfo.concluidas} concluída(s) · ${todayInfo.pendentes} pendente(s)`,
      icon: "◷",
      section: "appointments",
    },
    {
      label: "Solicitações",
      value: isLoading ? "…" : hasLoadError ? "—" : requestsInfo.pendentesConfirmacao,
      detail: requestsInfo.recusadas
        ? `${requestsInfo.aguardandoResposta} aguardando · ${requestsInfo.recusadas} recusada(s)`
        : `${requestsInfo.aguardandoResposta} aguardando resposta`,
      icon: "!",
      section: "requests",
    },
    {
      label: "Agenda de hoje",
      value: summaryLoading ? "…" : summaryError ? "—" : agendaInfo.horariosDisponiveisHoje,
      detail: `${agendaInfo.horariosOcupadosHoje} ocupado(s) · ${agendaInfo.periodosBloqueadosHoje} bloqueado(s)`,
      icon: "▦",
      section: "availability",
    },
    {
      label: "Resumo do mês",
      value: isLoading ? "…" : hasLoadError ? "—" : monthInfo.total,
      detail: `${monthInfo.concluidas} concluída(s) · ${monthInfo.canceladas} cancel. · ${monthInfo.reagendamentos} reagend.`,
      icon: "✓",
      section: "appointments",
    },
  ];

  return (
    <>
      <section className="welcome professional-welcome">
        <div>
          <p className="eyebrow">ROTINA PROFISSIONAL</p>
          <h1>Olá, {greetingName}.</h1>
          <p>
            Acompanhe seus atendimentos do dia, responda solicitações e organize sua disponibilidade.
          </p>
        </div>
        <div aria-hidden="true" className="welcome-icon">✚</div>
      </section>

      {(appointmentsError || summaryError) && (
        <Feedback kind="error">
          {summaryError || appointmentsError}
        </Feedback>
      )}

      {user?.statusProfissional && user.statusProfissional !== "ativo" && (
        <Feedback kind="attention">
          Seu perfil profissional está em estado "{user.statusProfissional === "pendente_validacao" ? "pendente de validação" : user.statusProfissional}". Você já pode organizar sua agenda e dados; a exibição pública na busca depende da aprovação administrativa.
        </Feedback>
      )}

      <section aria-label="Indicadores da rotina profissional" className="overview-grid professional-metrics">
        {cards.map((card) => (
          <button
            className="overview-card professional-metric-card"
            key={card.label}
            onClick={() => onNavigate(card.section)}
            type="button"
          >
            <span aria-hidden="true" className="overview-icon">{card.icon}</span>
            <span className="overview-card-copy">
              <span>{card.label}</span>
              <strong>{card.value}</strong>
              <small className="professional-metric-detail">{card.detail}</small>
            </span>
            <span aria-hidden="true" className="overview-arrow">→</span>
          </button>
        ))}
      </section>

      {smartMessages.length > 0 && (
        <section aria-label="Resumo inteligente da rotina" className="panel professional-insights-panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">RESUMO INTELIGENTE</p>
              <h2>O que precisa da sua atenção</h2>
            </div>
            <span aria-hidden="true" className="heading-icon">✦</span>
          </div>
          <ul className="professional-insights-list">
            {smartMessages.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
          {agendaInfo.proximoDiaDisponivel && (
            <p className="professional-next-free-note">
              Próximo dia com horários disponíveis:{" "}
              <strong>{formatDate(agendaInfo.proximoDiaDisponivel.data)}</strong>{" "}
              ({agendaInfo.proximoDiaDisponivel.horariosDisponiveis} horário(s) livre(s)).
            </p>
          )}
        </section>
      )}

      <section className="professional-home-grid">
        <article className="panel professional-day-panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">LINHA DO TEMPO DE HOJE</p>
              <h2>Agenda do dia</h2>
            </div>
            <Button onClick={() => onNavigate("appointments")} type="button" variant="quiet-light">
              Abrir agenda
            </Button>
          </div>
          {isLoading ? (
            <p aria-live="polite">Carregando seus atendimentos...</p>
          ) : hasLoadError ? (
            <p>Não foi possível consultar os atendimentos agora.</p>
          ) : todayInfo.timeline?.length ? (
            <ol className="professional-timeline">
              {todayInfo.timeline.map((entry) => (
                <li
                  className={entry.tipo === "bloqueio" ? "timeline-block" : "timeline-appointment"}
                  key={`${entry.tipo}-${entry.id}-${entry.hora}`}
                >
                  <time>{entry.hora || "Horário não informado"}{entry.fim ? `–${entry.fim}` : ""}</time>
                  <div className="timeline-copy">
                    <strong>{entry.titulo || "Atendimento"}</strong>
                    <span>{entry.subtitulo}</span>
                  </div>
                  {entry.tipo === "consulta" && entry.consulta ? (
                    <Button
                      onClick={() => (onOpenAppointment ? onOpenAppointment(entry.consulta) : onNavigate("appointments"))}
                      type="button"
                      variant="quiet-light"
                    >
                      Detalhes
                    </Button>
                  ) : (
                    <span className="status-pill">Bloqueio</span>
                  )}
                </li>
              ))}
            </ol>
          ) : (
            <div className="empty-state">Você não tem atendimentos ou bloqueios registrados para hoje.</div>
          )}
        </article>

        <aside className="professional-attention-stack">
          <article className="panel professional-next-card">
            <p className="eyebrow">PRÓXIMA CONSULTA</p>
            {isLoading ? (
              <p>Buscando agenda...</p>
            ) : nextAppt ? (
              <>
                <h2>{formatDate(nextAppt.data)} · {nextAppt.hora}</h2>
                <p>
                  <strong>{nextAppt.pacienteNome || "Paciente"}</strong>
                </p>
                <p>
                  {nextAppt.modalidade || "presencial"} · {labelStatus(nextAppt.status)}
                  {nextAppt.clinicaNome ? ` · ${nextAppt.clinicaNome}` : ""}
                </p>
                <Button
                  onClick={() => (onOpenAppointment ? onOpenAppointment(nextAppt) : onNavigate("appointments"))}
                  type="button"
                  variant="quiet-light"
                >
                  Abrir consulta
                </Button>
              </>
            ) : (
              <p>{hasLoadError ? "A próxima consulta não pôde ser carregada." : "Não há próximos atendimentos registrados."}</p>
            )}
          </article>
          <article className="panel professional-actions-card">
            <p className="eyebrow">PRODUTIVIDADE E ATALHOS</p>
            <div className="professional-quick-actions">
              <Button onClick={() => onNavigate("requests")} type="button">
                Responder solicitações{requestsInfo.pendentesConfirmacao ? ` (${requestsInfo.pendentesConfirmacao})` : ""}
              </Button>
              <Button onClick={() => onNavigate("appointments")} type="button" variant="quiet-light">
                Abrir minha agenda
              </Button>
              <Button onClick={() => onNavigate("availability")} type="button" variant="quiet-light">
                Editar disponibilidade
              </Button>
              <Button onClick={() => onNavigate("patients")} type="button" variant="quiet-light">
                Pacientes vinculados
              </Button>
              <Button onClick={() => onNavigate("profile")} type="button" variant="quiet-light">
                Meu perfil profissional
              </Button>
            </div>
          </article>
        </aside>
      </section>

      <section aria-label="Relatórios individuais do profissional" className="panel professional-reports-panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">DESEMPENHO DA AGENDA</p>
            <h2>Indicadores individuais</h2>
            <p>Acompanhe exclusivamente seus atendimentos e ocupação no período selecionado.</p>
          </div>
          <div className="agenda-view-switch" role="group" aria-label="Período do relatório">
            {[
              ["semana", "Semana"],
              ["mes", "Mês"],
              ["personalizado", "Personalizado"],
            ].map(([value, label]) => (
              <button
                aria-pressed={reportPeriod === value}
                className={reportPeriod === value ? "active" : ""}
                key={value}
                onClick={() => setReportPeriod(value)}
                type="button"
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {reportPeriod === "personalizado" && (
          <div className="professional-report-range">
            <label>
              Data inicial
              <input
                onChange={(event) => setCustomStart(event.target.value)}
                type="date"
                value={customStart}
              />
            </label>
            <label>
              Data final
              <input
                min={customStart}
                onChange={(event) => setCustomEnd(event.target.value)}
                type="date"
                value={customEnd}
              />
            </label>
          </div>
        )}

        {summaryLoading && !report ? (
          <p aria-live="polite" className="loading-inline">Calculando indicadores do período...</p>
        ) : report ? (
          <div className="professional-report-grid">
            <div className="professional-report-stat">
              <span>Atendimentos no período</span>
              <strong>{report.totalAtendimentos}</strong>
              <small>{formatDate(report.dataInicial)} – {formatDate(report.dataFinal)}</small>
            </div>
            <div className="professional-report-stat">
              <span>Concluídas</span>
              <strong>{report.concluidas}</strong>
              <small>{report.confirmadas} confirmada(s) · {report.pendentes} pendente(s)</small>
            </div>
            <div className="professional-report-stat">
              <span>Canceladas e recusadas</span>
              <strong>{report.canceladas + report.recusadas}</strong>
              <small>{report.canceladas} cancel. · {report.recusadas} recusada(s)</small>
            </div>
            <div className="professional-report-stat">
              <span>Horas e ocupação</span>
              <strong>{report.horasAtendimento}h</strong>
              <small>
                {report.slotsDisponiveisTotais > 0
                  ? `${report.taxaOcupacaoPercentual}% de ocupação (${report.slotsOcupados}/${report.slotsDisponiveisTotais} horários)`
                  : "Configure horários na disponibilidade para calcular ocupação"}
              </small>
            </div>
          </div>
        ) : null}
      </section>
    </>
  );
}
