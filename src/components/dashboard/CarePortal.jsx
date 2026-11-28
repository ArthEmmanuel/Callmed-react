import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createAppointment,
  getAppointments,
  getDoctorAvailability,
} from "../../services/appointments.js";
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
import useSectionHistory from "../../hooks/useSectionHistory.js";
import { getInitialSection } from "../../utils/browserHistory.js";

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

const PATIENT_SECTION_IDS = PATIENT_SECTIONS.map((section) => section.id);
const PROFESSIONAL_SECTION_IDS = PROFESSIONAL_SECTIONS.map(
  (section) => section.id,
);

const EMPTY_DIRECTORY_ERRORS = {
  doctors: "",
  clinics: "",
  specialties: "",
};

export default function CarePortal({ user, role, onLogout, onUserUpdate }) {
  const principal = `${role}:${user.usuarioId || user.id}`;
  const sectionItems =
    role === "paciente" ? PATIENT_SECTIONS : PROFESSIONAL_SECTIONS;
  const sectionIds =
    role === "paciente" ? PATIENT_SECTION_IDS : PROFESSIONAL_SECTION_IDS;
  const [activeSection, setActiveSection] = useState(() =>
    getInitialSection("private", principal, sectionIds, "home"),
  );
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
  const [triageContext, setTriageContext] = useState(null);
  const [selectedSpecialty, setSelectedSpecialty] = useState("");
  const [triageDraft, setTriageDraft] = useState("");
  const [profileDirty, setProfileDirty] = useState(false);
  const [recommendations, setRecommendations] = useState([]);
  const [availability, setAvailability] = useState({});
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [matchMessage, setMatchMessage] = useState("");
  const [matchError, setMatchError] = useState("");
  const [matchBusy, setMatchBusy] = useState(false);
  const [booking, setBooking] = useState({});
  const [bookedMessage, setBookedMessage] = useState("");
  const [appointmentDate, setAppointmentDate] = useState(getTomorrowDate);
  const [profile, setProfile] = useState(user);
  const [appointmentsLoading, setAppointmentsLoading] = useState(true);

  const canLeaveSection = useCallback(
    (nextSection) =>
      activeSection !== "profile" ||
      nextSection === "profile" ||
      !profileDirty ||
      window.confirm(
        "Há alterações no perfil que ainda não foram salvas. Deseja descartá-las?",
      ),
    [activeSection, profileDirty],
  );
  const navigateSection = useSectionHistory({
    area: "private",
    identity: principal,
    section: activeSection,
    setSection: setActiveSection,
    sections: sectionIds,
    homeSection: "home",
    canLeave: canLeaveSection,
  });

  useEffect(() => {
    if (activeSection !== "profile") setProfileDirty(false);
  }, [activeSection]);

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

  useEffect(() => {
    let active = true;
    if (!recommendations.length || !appointmentDate) {
      setAvailability({});
      setAvailabilityLoading(false);
      return () => {
        active = false;
      };
    }

    setAvailabilityLoading(true);
    Promise.all(
      recommendations.map(async (doctor) => {
        try {
          const result = await getDoctorAvailability(
            doctor.id,
            appointmentDate,
          );
          return [doctor.id, result];
        } catch (requestError) {
          return [doctor.id, { error: requestError.message, horarios: [] }];
        }
      }),
    )
      .then((entries) => {
        if (active) setAvailability(Object.fromEntries(entries));
      })
      .finally(() => {
        if (active) setAvailabilityLoading(false);
      });

    return () => {
      active = false;
    };
  }, [appointmentDate, recommendations]);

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
        triageId: triageContext?.id,
        specialty: selectedSpecialty || undefined,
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
      } else if (
        triageContext &&
        triageContext.especialidades_sugeridas?.sugeridas_preliminarmente
          ?.length === 0
      ) {
        setMatchMessage(
          "Não foi encontrada especialidade cadastrada relacionada. Você pode consultar o diretório ou buscar outra necessidade.",
        );
      } else {
        setMatchMessage(
          "Nenhum profissional ativo foi encontrado para as especialidades selecionadas.",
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
        patientId: triageContext?.pacienteId || user.id,
        doctorId: doctor.id,
        date: appointmentDate,
        hour,
        triageId: triageContext?.id,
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

  function openMatchmaking(specialty = "", triage = null) {
    setTriageContext(triage);
    setSelectedSpecialty("");
    setRecommendations([]);
    setMatchMessage("");
    setMatchError("");
    setNeed(
      triage?.dados?.queixa_principal ||
        (typeof specialty === "string" ? specialty : ""),
    );
    setSymptoms(
      Array.isArray(triage?.dados?.sintomas_associados)
        ? triage.dados.sintomas_associados.join(", ")
        : "",
    );
    if (triage?.preferencias?.data_desejada) {
      setAppointmentDate(triage.preferencias.data_desejada);
    }
    navigateSection("matchmaking");
  }

  async function handleProfileSave(payload) {
    const accountId = user.usuarioId || user.id;
    const updatedProfile = await updateProfile(accountId, payload);
    const updatedUser = { ...user, ...updatedProfile };
    setProfile(updatedUser);
    onUserUpdate(updatedUser);
  }

  return (
    <main className="app-shell care-shell">
      <TopBar onLogout={onLogout} role={role} user={profile} />
      <SectionNavigation
        active={activeSection}
        items={sectionItems}
        onChange={navigateSection}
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
          onNavigate={navigateSection}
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
          availability={availability}
          availabilityLoading={availabilityLoading}
          booking={booking}
          bookedMessage={bookedMessage}
          matchBusy={matchBusy}
          matchError={matchError}
          matchMessage={matchMessage}
          need={need}
          onBook={handleBooking}
          onSearch={handleMatch}
          recommendations={recommendations}
          selectedSpecialty={selectedSpecialty}
          setAppointmentDate={setAppointmentDate}
          setNeed={setNeed}
          setSelectedSpecialty={setSelectedSpecialty}
          setSymptoms={setSymptoms}
          triageId={triageContext?.id}
          triageSpecialties={
            triageContext?.especialidades_sugeridas
              ?.sugeridas_preliminarmente || []
          }
          symptoms={symptoms}
        />
      )}
      {activeSection === "triage" && role === "paciente" && (
        <TriagePanel
          message={triageDraft}
          onOpenMatchmaking={(triage) => openMatchmaking("", triage)}
          setMessage={setTriageDraft}
        />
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
        <ProfilePanel
          onDirtyChange={setProfileDirty}
          onSave={handleProfileSave}
          role={role}
          user={profile}
        />
      )}

      <footer className="page-footer">
        CallMed <span>·</span> Cuidado conectado, sempre perto.
      </footer>
    </main>
  );
}
