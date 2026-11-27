import { formatDate } from "../../utils/date.js";
import Button from "../ui/Button.jsx";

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
  doctors,
  clinics,
  specialties,
  directoryErrors,
  directoryLoading,
  onNavigate,
}) {
  const isPatient = role === "paciente";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const nextAppointment = appointments
    .filter((appointment) => {
      const date = getAppointmentDate(appointment.data);
      return date && date >= today && !/cancelad/i.test(appointment.status || "");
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
