import { formatDate } from "../../utils/date.js";
import Feedback from "../ui/Feedback.jsx";

const APPOINTMENT_STATUS_LABELS = {
  agendado: "Agendado",
  confirmado: "Confirmado",
  confirmada: "Confirmado",
  concluido: "Concluído",
  concluida: "Concluído",
  completed: "Concluído",
  cancelado: "Cancelado",
  cancelada: "Cancelado",
  pendente: "Solicitação pendente",
  pendente_confirmacao: "Solicitação pendente",
  recusado: "Recusado",
  recusada: "Recusado",
  reagendado: "Reagendado",
  reagendada: "Reagendado",
};

function statusLabel(value) {
  const key = String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return APPOINTMENT_STATUS_LABELS[key] || "Agendado";
}

const MONTHS = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];

function dateFromRecord(value) {
  if (!value) return null;
  const [year, month, day] = value.slice(0, 10).split("-");
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  return Number.isNaN(date.getTime()) ? null : date;
}

export default function AdminOverview({ data, onNavigate }) {
  const now = new Date();
  const todayKey = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
  const todayCount = data.appointments.filter(
    (appointment) =>
      String(appointment.data || "").slice(0, 10) === todayKey &&
      !/cancelad/i.test(appointment.status || ""),
  ).length;
  const upcoming = data.appointments
    .filter((appointment) => {
      const date = dateFromRecord(appointment.data);
      return (
        date &&
        date >= new Date(now.getFullYear(), now.getMonth(), now.getDate()) &&
        !/cancelad/i.test(appointment.status || "")
      );
    })
    .sort((left, right) =>
      `${left.data} ${left.hora}`.localeCompare(
        `${right.data} ${right.hora}`,
      ),
    )
    .slice(0, 5);

  const monthlyAppointments = Array.from({ length: 6 }, (_value, index) => {
    const monthDate = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1);
    const count = data.appointments.filter((appointment) => {
      const date = dateFromRecord(appointment.data);
      return (
        date &&
        date.getFullYear() === monthDate.getFullYear() &&
        date.getMonth() === monthDate.getMonth()
      );
    }).length;
    return {
      month: MONTHS[monthDate.getMonth()],
      year: monthDate.getFullYear(),
      count,
    };
  });
  const maxMonthly = Math.max(...monthlyAppointments.map((item) => item.count), 1);

  const stats = [
    { label: "Usuários", value: data.users.length, section: "users", icon: "◉" },
    { label: "Pacientes", value: data.patients.length, section: "patients", icon: "♡" },
    { label: "Médicos", value: data.doctors.length, section: "doctors", icon: "✚" },
    { label: "Consultas hoje", value: todayCount, section: "appointments", icon: "▦" },
  ];

  return (
    <>
      <section className="welcome admin-welcome">
        <div>
          <p className="eyebrow">CALLMED · ADMINISTRAÇÃO</p>
          <h1>Olá, {data.adminName || "Administrador"}.</h1>
          <p>Indicadores e cadastros carregados da API CallMed.</p>
        </div>
        <div aria-hidden="true" className="welcome-icon">
          ◈
        </div>
      </section>

      <section aria-label="Indicadores administrativos" className="admin-stats-grid">
        {stats.map((stat) => (
          <button
            className="admin-stat-card"
            key={stat.label}
            onClick={() => onNavigate(stat.section)}
            type="button"
          >
            <span aria-hidden="true">{stat.icon}</span>
            <span>
              <small>{stat.label}</small>
              <strong>{stat.value}</strong>
            </span>
            <span aria-hidden="true" className="overview-arrow">
              →
            </span>
          </button>
        ))}
      </section>

      <div className="admin-overview-grid">
        <section className="panel admin-chart-panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">ATIVIDADE</p>
              <h2>Agendamentos por mês</h2>
              <p>Contagem calculada dos registros retornados pela API.</p>
            </div>
            <span aria-hidden="true" className="heading-icon">
              ▥
            </span>
          </div>
          {data.appointments.length === 0 ? (
            <div className="empty-state">
              <p>Sem agendamentos para representar no gráfico.</p>
            </div>
          ) : (
            <div
              aria-label={`Agendamentos nos últimos seis meses: ${monthlyAppointments
                .map((item) => `${item.month} ${item.count}`)
                .join(", ")}`}
              className="admin-bar-chart"
              role="img"
            >
              {monthlyAppointments.map((item) => (
                <div className="admin-chart-column" key={`${item.year}-${item.month}`}>
                  <strong>{item.count}</strong>
                  <div className="admin-chart-bar-track">
                    <span
                      style={{
                        height: item.count
                          ? `${Math.max((item.count / maxMonthly) * 100, 10)}%`
                          : "4px",
                        opacity: item.count ? 1 : 0.25,
                      }}
                    />
                  </div>
                  <small>{item.month}</small>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="panel admin-upcoming-panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">AGENDA</p>
              <h2>Próximos agendamentos</h2>
            </div>
            <button
              className="text-action"
              onClick={() => onNavigate("appointments")}
              type="button"
            >
              Ver todos →
            </button>
          </div>
          {upcoming.length === 0 ? (
            <div className="empty-state">
              <p>Nenhuma consulta futura cadastrada.</p>
            </div>
          ) : (
            <div className="admin-upcoming-list">
              {upcoming.map((appointment) => (
                <article className="admin-upcoming-row" key={appointment.id}>
                  <div className="appointment-date">
                    <strong>{formatDate(appointment.data)}</strong>
                    <span>{appointment.hora || "Horário não informado"}</span>
                  </div>
                  <div className="appointment-copy">
                    <strong>{appointment.pacienteNome || "Paciente"}</strong>
                    <span>{appointment.medicoNome || "Profissional"}</span>
                  </div>
                  <span className="status-pill">{statusLabel(appointment.status)}</span>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="admin-quick-links">
        {[
          ["appointments", "Agendamentos", data.appointments.length],
          ["clinics", "Clínicas", data.clinics.length],
          ["specialties", "Especialidades", data.specialties.length],
        ].map(([section, label, count]) => (
          <button
            key={section}
            onClick={() => onNavigate(section)}
            type="button"
          >
            <strong>{count}</strong>
            <span>{label}</span>
            <span aria-hidden="true">→</span>
          </button>
        ))}
      </section>
      <Feedback>
        Os números refletem os registros disponíveis para esta conta
        administrativa.
      </Feedback>
    </>
  );
}
