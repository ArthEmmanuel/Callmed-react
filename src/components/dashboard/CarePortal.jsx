import { useEffect, useMemo, useState } from "react";
import { getAppointments, createAppointment } from "../../services/appointments.js";
import { findProfessionals } from "../../services/matchmaking.js";
import { getClinics, getDoctors, getSpecialties, updateProfile } from "../../services/directory.js";
import { formatDate, getTomorrowDate } from "../../utils/date.js";
import AppointmentsPanel from "./AppointmentsPanel.jsx";
import HomeOverview from "./HomeOverview.jsx";
import MatchmakingPanel from "./MatchmakingPanel.jsx";
import ProfilePanel from "./ProfilePanel.jsx";
import ProfessionalsPanel from "./ProfessionalsPanel.jsx";
import TriagePanel from "./TriagePanel.jsx";
import TopBar from "./TopBar.jsx";
import SectionNavigation from "../ui/SectionNavigation.jsx";
import Feedback from "../ui/Feedback.jsx";

const PATIENT_SECTIONS = [
  { id: "home", label: "Início", icon: "⌂" },
  { id: "professionals", label: "Profissionais", icon: "✚" },
  { id: "matchmaking", label: "Matchmaking", icon: "⌕" },
  { id: "triage", label: "Pré-triagem", icon: "✦" },
  { id: "appointments", label: "Consultas", icon: "▦" },
  { id: "profile", label: "Meu perfil", icon: "◉" },
];

const PROFESSIONAL_SECTIONS = [
  { id: "home", label: "Início", icon: "⌂" },
  { id: "professionals", label: "Diretório", icon: "✚" },
  { id: "appointments", label: "Consultas", icon: "▦" },
  { id: "profile", label: "Meu perfil", icon: "◉" },
];

const EMPTY_DIRECTORY_ERRORS = {
  doctors: "",
  clinics: "",
  specialties: "",
};

export default function CarePortal({ user, role, onLogout, onUserUpdate }) {
  const [activeSection, setActiveSection] = useState("home");
  const [appointments, setAppointments] = useState([]);
  const [appointmentsError, setAppointmentsError] = useState("");
  const [appointmentsReloadKey, setAppointmentsReloadKey] = useState(0);
  const [doctors, setDoctors] = useState([]);
  const [clinics, setClinics] = useState([]);
  const [specialties, setSpecialties] = useState([]);
  const [directoryErrors, setDirectoryErrors] = useState(EMPTY_DIRECTORY_ERRORS);
  const [directoryLoading, setDirectoryLoading] = useState(true);
  const [directoryReloadKey, setDirectoryReloadKey] = useState(0);
  const [need, setNeed] = useState("");
  const [symptoms, setSymptoms] = useState("");
  const [recommendations, setRecommendations] = useState([]);
  const [matchMessage, setMatchMessage] = useState("");
  const [matchError, setMatchError] = useState("");
  const [matchBusy, setMatchBusy] = useState(false);
  const [booking, setBooking] = useState({});
  const [bookedMessage, setBookedMessage] = useState("");
  const [appointmentDate, setAppointmentDate] = useState(getTomorrowDate);
  const [profile, setProfile] = useState(user);
  const [appointmentsLoading, setAppointmentsLoading] = useState(true);

  const visibleSpecialties = useMemo(() => {
    const records = new Map(
      specialties
        .filter((item) => item?.nome)
        .map((item) => [item.nome.toLocaleLowerCase("pt-BR"), item]),
    );
    for (const doctor of doctors) {
      if (!doctor.especialidade) continue;
      const key = doctor.especialidade.toLocaleLowerCase("pt-BR");
      if (!records.has(key)) {
        records.set(key, {
          id: `doctor-specialty-${key}`,
          nome: doctor.especialidade,
        });
      }
    }
    return [...records.values()].sort((left, right) =>
      left.nome.localeCompare(right.nome, "pt-BR"),
    );
  }, [doctors, specialties]);

  useEffect(() => {
    setProfile(user);
  }, [user]);

  useEffect(() => {
    let active = true;
    setAppointmentsLoading(true);
    setAppointmentsError("");
    getAppointments()
      .then((items) => {
        if (active) setAppointments(items);
      })
      .catch((requestError) => {
        if (active) setAppointmentsError(requestError.message);
      })
      .finally(() => {
        if (active) setAppointmentsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user.id, appointmentsReloadKey]);

  useEffect(() => {
    let active = true;
    const requests = [
      ["doctors", getDoctors, setDoctors],
      ["clinics", getClinics, setClinics],
      ["specialties", getSpecialties, setSpecialties],
    ];
    setDirectoryErrors(EMPTY_DIRECTORY_ERRORS);
    setDirectoryLoading(true);

    Promise.all(
      requests.map(([key, request, setRecords]) =>
        request()
          .then((records) => {
            if (active) setRecords(records);
          })
          .catch((requestError) => {
            if (active) {
              setDirectoryErrors((current) => ({
                ...current,
                [key]: requestError.message,
              }));
            }
          }),
      ),
    ).finally(() => {
      if (active) setDirectoryLoading(false);
    });

    return () => {
      active = false;
    };
  }, [user.id, directoryReloadKey]);

  async function handleMatch(event) {
    event.preventDefault();
    setMatchError("");
    setMatchMessage("");
    setBookedMessage("");
    setMatchBusy(true);
    try {
      const result = await findProfessionals({
        patientId: user.id,
        need: need.trim(),
        symptoms: symptoms
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
      });
      const matches = Array.isArray(result?.recomendacoes)
        ? result.recomendacoes
        : [];
      setRecommendations(matches);
      if (matches.length > 0) {
        setMatchMessage(
          result?.triagem?.mensagem ||
            "Sugestões encontradas. Confirme a disponibilidade antes de agendar.",
        );
      } else if (
        !directoryLoading &&
        !directoryErrors.doctors &&
        doctors.length === 0
      ) {
        setMatchMessage("Ainda não há profissionais cadastrados no diretório.");
      } else {
        setMatchMessage(
          "Nenhum profissional compatível com esta busca. Tente outro termo ou sintoma.",
        );
      }
    } catch (requestError) {
      setMatchError(requestError.message);
    } finally {
      setMatchBusy(false);
    }
  }

  async function handleBooking(doctor, hour) {
    setBooking((current) => ({ ...current, [doctor.id]: "Agendando..." }));
    setBookedMessage("");
    try {
      const appointment = await createAppointment({
        patientId: user.id,
        doctorId: doctor.id,
        date: appointmentDate,
        hour,
      });
      setBooking((current) => ({ ...current, [doctor.id]: "" }));
      setBookedMessage(
        `Consulta com ${doctor.nome} solicitada para ${formatDate(appointmentDate)} às ${hour}.`,
      );
      setAppointments((current) => [...current, appointment]);
    } catch (requestError) {
      setBooking((current) => ({
        ...current,
        [doctor.id]: requestError.message,
      }));
    }
  }

  function openMatchmaking(specialty = "") {
    setNeed(specialty);
    setActiveSection("matchmaking");
  }

  async function handleProfileSave(payload) {
    const accountId = user.usuarioId || user.id;
    const updatedProfile = await updateProfile(accountId, payload);
    const updatedUser = { ...user, ...updatedProfile };
    setProfile(updatedUser);
    onUserUpdate(updatedUser);
  }

  const sections = role === "paciente" ? PATIENT_SECTIONS : PROFESSIONAL_SECTIONS;

  return (
    <main className="app-shell care-shell">
      <TopBar onLogout={onLogout} role={role} user={profile} />
      <SectionNavigation
        active={activeSection}
        items={sections}
        onChange={setActiveSection}
      />
      {appointmentsError && activeSection === "home" && (
        <Feedback kind="error">{appointmentsError}</Feedback>
      )}

      {activeSection === "home" && (
        <HomeOverview
          appointments={appointments}
          appointmentsError={appointmentsError}
          appointmentsLoading={appointmentsLoading}
          clinics={clinics}
          directoryErrors={directoryErrors}
          directoryLoading={directoryLoading}
          doctors={doctors}
          onNavigate={setActiveSection}
          role={role}
          specialties={visibleSpecialties}
          user={profile}
        />
      )}
      {activeSection === "professionals" && (
        <ProfessionalsPanel
          clinics={clinics}
          loading={directoryLoading}
          doctors={doctors}
          errors={directoryErrors}
          canMatch={role === "paciente"}
          onRetry={() => setDirectoryReloadKey((key) => key + 1)}
          onMatch={openMatchmaking}
          specialties={visibleSpecialties}
        />
      )}
      {activeSection === "matchmaking" && role === "paciente" && (
        <MatchmakingPanel
          appointmentDate={appointmentDate}
          booking={booking}
          bookedMessage={bookedMessage}
          matchBusy={matchBusy}
          matchError={matchError}
          matchMessage={matchMessage}
          need={need}
          onBook={handleBooking}
          onSearch={handleMatch}
          recommendations={recommendations}
          setAppointmentDate={setAppointmentDate}
          setNeed={setNeed}
          setSymptoms={setSymptoms}
          symptoms={symptoms}
        />
      )}
      {activeSection === "triage" && role === "paciente" && (
        <TriagePanel onOpenMatchmaking={() => openMatchmaking(need)} />
      )}
      {activeSection === "appointments" && (
        <AppointmentsPanel
          appointments={appointments}
          appointmentsLoading={appointmentsLoading}
          appointmentsError={appointmentsLoading ? "" : appointmentsError}
          onRetry={() => setAppointmentsReloadKey((key) => key + 1)}
          role={role}
        />
      )}
      {activeSection === "profile" && (
        <ProfilePanel onSave={handleProfileSave} role={role} user={profile} />
      )}

      <footer className="page-footer">
        CallMed <span>·</span> Cuidado conectado, sempre perto.
      </footer>
    </main>
  );
}
