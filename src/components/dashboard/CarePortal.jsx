import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  createAppointment,
  getAppointments,
  getDoctorAvailability,
} from "../../services/appointments.js";
import { findProfessionals } from "../../services/matchmaking.js";
import {
  getClinics,
  getDoctors,
  getProfessionalProfile,
  getSpecialties,
  updateDoctorRecord,
  updateProfessionalProfile,
  updateProfile,
} from "../../services/directory.js";
import { formatDate, getTomorrowDate } from "../../utils/date.js";
import { normalizeModality, PRESENCIAL, ONLINE } from "../../utils/modality.js";
import AppointmentsPanel from "./AppointmentsPanel.jsx";
import HomeOverview from "./HomeOverview.jsx";
import MatchmakingPanel from "./MatchmakingPanel.jsx";
import ProfilePanel from "./ProfilePanel.jsx";
import AccessibilityPanel from "../accessibility/AccessibilityPanel.jsx";
import ProfessionalsPanel from "./ProfessionalsPanel.jsx";
import TriagePanel from "./TriagePanel.jsx";
import AgendaCalendar from "./AgendaCalendar.jsx";
import TopBar from "./TopBar.jsx";
import SectionNavigation from "../ui/SectionNavigation.jsx";
import useSectionHistory from "../../hooks/useSectionHistory.js";
import { getInitialSection } from "../../utils/browserHistory.js";
import { appointmentRequestKey, createRequestId } from "../../utils/requestId.js";
import ProfessionalRequestsPanel from "./ProfessionalRequestsPanel.jsx";
import ProfessionalPatientsPanel from "./ProfessionalPatientsPanel.jsx";
import ProfessionalAvailabilityPanel from "./ProfessionalAvailabilityPanel.jsx";
import ProfessionalNotificationsPanel from "./ProfessionalNotificationsPanel.jsx";
import ProfessionalProfilePanel from "./ProfessionalProfilePanel.jsx";

const PATIENT_SECTIONS = [
  { id: "home", label: "Início", icon: "⌂" },
  { id: "professionals", label: "Profissionais", icon: "✚" },
  { id: "matchmaking", label: "Matchmaking", icon: "⌕" },
  { id: "triage", label: "Pré-triagem", icon: "✦" },
  { id: "appointments", label: "Consultas", icon: "▦" },
  { id: "profile", label: "Meu perfil", icon: "◉" },
  { id: "accessibility", label: "Acessibilidade", icon: "◎" },
];

const PROFESSIONAL_SECTIONS = [
  { id: "home", label: "Início", icon: "⌂" },
  { id: "appointments", label: "Minha agenda", icon: "▦" },
  { id: "requests", label: "Solicitações", icon: "!" },
  { id: "patients", label: "Pacientes", icon: "◉" },
  { id: "availability", label: "Disponibilidade", icon: "◷" },
  { id: "profile", label: "Meu perfil", icon: "✚" },
  { id: "notifications", label: "Notificações", icon: "◈" },
  { id: "professionals", label: "Diretório", icon: "⌕" },
  { id: "accessibility", label: "Acessibilidade", icon: "◎" },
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
  const [triageContext, setTriageContext] = useState(null);
  const [selectedSpecialty, setSelectedSpecialty] = useState("");
  const [manualFilters, setManualFilters] = useState({
    doctor: "",
    clinicId: "",
    location: "",
  });
  const [triageDraft, setTriageDraft] = useState("");
  const [profileDirty, setProfileDirty] = useState(false);
  const [recommendations, setRecommendations] = useState([]);
  const [selectedModality, setSelectedModality] = useState("");
  const [selectedPeriod, setSelectedPeriod] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [patientCoordinates, setPatientCoordinates] = useState(null);
  const [radiusKm, setRadiusKm] = useState("");
  const [genderPreference, setGenderPreference] = useState("");
  const [sortBy, setSortBy] = useState("relevance");
  const [matchPagination, setMatchPagination] = useState({
    pagina: 1,
    por_pagina: 10,
    total: 0,
    total_paginas: 0,
  });
  const [availability, setAvailability] = useState({});
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [matchMessage, setMatchMessage] = useState("");
  const [matchError, setMatchError] = useState("");
  const [matchBusy, setMatchBusy] = useState(false);
  const [booking, setBooking] = useState({});
  const [bookedMessage, setBookedMessage] = useState("");
  const [viewedProfessional, setViewedProfessional] = useState(null);
  const [appointmentDate, setAppointmentDate] = useState(getTomorrowDate);
  const [profile, setProfile] = useState(user);
  const [ownDoctorProfile, setOwnDoctorProfile] = useState(null);
  const [ownDoctorError, setOwnDoctorError] = useState("");
  const [ownDoctorLoading, setOwnDoctorLoading] = useState(role === "medico");
  const [focusAppointment, setFocusAppointment] = useState(null);
  const [notificationRefreshKey, setNotificationRefreshKey] = useState(0);
  const [appointmentsLoading, setAppointmentsLoading] = useState(true);
  const appointmentRequestIdsRef = useRef(new Map());
  const matchRequestIdRef = useRef(0);
  const matchRequestBusyRef = useRef(false);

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
    const records = specialties
      .filter((item) => String(item?.status || "ativo").toLowerCase() === "ativo")
      .map((item) => ({
        ...item,
        nome: item?.nome || item?.name || item?.especialidade || "",
      }))
      .filter((item) => item.nome);
    return [...new Map(records.map((item) => [
      item.nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(),
      item,
    ])).values()].sort((left, right) =>
      left.nome.localeCompare(right.nome, "pt-BR"),
    );
  }, [specialties]);
  const activeClinics = useMemo(
    () =>
      clinics
        .filter(
          (clinic) =>
            clinic?.id != null &&
            (clinic.nome || clinic.name) &&
            String(clinic.status || "ativo").toLocaleLowerCase("pt-BR") === "ativo",
        )
        .sort((left, right) =>
          (left.nome || left.name).localeCompare(
            right.nome || right.name,
            "pt-BR",
          ),
        ),
    [clinics],
  );
  const availableModalities = useMemo(() => {
    // Modalidades canônicas PRESENCIAL/ONLINE; lê `modalidades` + legado `modalidade`.
    const order = { PRESENCIAL: 0, ONLINE: 1 };
    const values = doctors
      .filter(
        (doctor) =>
          String(doctor.status || "ativo").toLocaleLowerCase("pt-BR") === "ativo",
      )
      .flatMap((doctor) => {
        const list = [];
        for (const field of ["modalidades", "modalidade"]) {
          const raw = doctor?.[field];
          if (Array.isArray(raw)) list.push(...raw);
          else if (raw) list.push(raw);
        }
        return list;
      })
      .map((value) => normalizeModality(value))
      .filter(Boolean);
    return [...new Set(values)].sort((a, b) => (order[a] ?? 9) - (order[b] ?? 9));
  }, [doctors]);

  useEffect(() => {
    setProfile(user);
  }, [user]);

  useEffect(() => {
    if (role !== "medico") {
      setOwnDoctorProfile(null);
      setOwnDoctorLoading(false);
      setOwnDoctorError("");
      return undefined;
    }
    let active = true;
    setOwnDoctorLoading(true);
    setOwnDoctorError("");
    getProfessionalProfile()
      .then((doctor) => {
        if (active) setOwnDoctorProfile(doctor);
      })
      .catch((requestError) => {
        if (active) setOwnDoctorError(requestError.message || "");
      })
      .finally(() => {
        if (active) setOwnDoctorLoading(false);
      });
    return () => { active = false; };
  }, [directoryReloadKey, role, user.id]);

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
            { modality: selectedModality || undefined },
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
  }, [appointmentDate, recommendations, selectedModality]);

  function handleMatchCriteriaChange() {
    matchRequestIdRef.current += 1;
    matchRequestBusyRef.current = false;
    setMatchBusy(false);
    setRecommendations([]);
    setAvailability({});
    setMatchPagination({
      pagina: 1,
      por_pagina: 10,
      total: 0,
      total_paginas: 0,
    });
    setMatchError("");
    setMatchMessage("");
    setBookedMessage("");
  }

  async function handleMatch(event, page = 1, criteria = {}) {
    event?.preventDefault();
    if (matchRequestBusyRef.current) return;
    matchRequestBusyRef.current = true;
    const requestId = ++matchRequestIdRef.current;
    setRecommendations([]);
    setAvailability({});
    setMatchError("");
    setMatchMessage("");
    setBookedMessage("");
    setMatchBusy(true);
    try {
      const result = await findProfessionals({
        patientId: user.id,
        mode: triageContext ? "pre_triagem" : "busca_tradicional",
        triageId: triageContext?.id,
        specialty: selectedSpecialty || undefined,
        doctorName: manualFilters.doctor.trim() || undefined,
        clinicId: manualFilters.clinicId || undefined,
        location: manualFilters.location.trim() || undefined,
        modality: selectedModality || undefined,
        period: selectedPeriod || undefined,
        date: appointmentDate || undefined,
        neighborhood: neighborhood.trim() || undefined,
        latitude: patientCoordinates?.latitude,
        longitude: patientCoordinates?.longitude,
        radiusKm: radiusKm || undefined,
        genderPreference:
          criteria.genderPreference !== undefined
            ? criteria.genderPreference || undefined
            : genderPreference || undefined,
        page,
        pageSize: 10,
        sortBy,
      });
      if (requestId !== matchRequestIdRef.current) return;
      const matches = Array.isArray(result?.recomendacoes)
        ? result.recomendacoes
        : [];
      setRecommendations(matches);
      setMatchPagination(
        result?.paginacao || {
          pagina: page,
          por_pagina: 10,
          total: matches.length,
          total_paginas: matches.length ? 1 : 0,
        },
      );
      if (triageContext) {
        setMatchMessage(
          matches.length > 0
            ? result?.triagem?.mensagem || "Profissionais encontrados na especialidade selecionada."
            : "Não encontramos profissionais ativos dessa especialidade no momento.",
        );
      } else {
        setMatchMessage(
          matches.length > 0
            ? result?.triagem?.mensagem || "Resultados encontrados para os filtros informados."
            : "Não encontramos profissionais para esses filtros. Tente outro nome, especialidade, clínica ou local.",
        );
      }
    } catch (requestError) {
      if (requestId === matchRequestIdRef.current) {
        setMatchError(requestError.message);
      }
    } finally {
      if (requestId === matchRequestIdRef.current) {
        matchRequestBusyRef.current = false;
        setMatchBusy(false);
      }
    }
  }

  function handleGenderPreferenceChange(value) {
    setGenderPreference(value);
    handleMatchCriteriaChange();
    void handleMatch(null, 1, { genderPreference: value });
  }

  function clearMatchFilters() {
    setSelectedSpecialty("");
    setSelectedModality("");
    setSelectedPeriod("");
    setNeighborhood("");
    setPatientCoordinates(null);
    setRadiusKm("");
    setGenderPreference("");
    setSortBy("relevance");
    setManualFilters({ doctor: "", clinicId: "", location: "" });
    handleMatchCriteriaChange();
  }

  function openProfessionalProfile(doctor) {
    setViewedProfessional(doctor || null);
    navigateSection("professional-profile");
  }

  async function handleBooking(doctor, slot) {
    const hour = slot?.hora;
    if (!hour) return;
    const appointmentModality =
      normalizeModality(slot?.modalidade) ||
      normalizeModality(selectedModality) ||
      PRESENCIAL;
    const requestKey = appointmentRequestKey(
      triageContext?.pacienteId || user.id,
      doctor.id,
      appointmentDate,
      slot,
    );
    const clientRequestId =
      appointmentRequestIdsRef.current.get(requestKey) || createRequestId();
    appointmentRequestIdsRef.current.set(requestKey, clientRequestId);
    setBooking((current) => ({ ...current, [doctor.id]: "Agendando..." }));
    setBookedMessage("");
    try {
      const appointment = await createAppointment({
        patientId: triageContext?.pacienteId || user.id,
        doctorId: doctor.id,
        date: appointmentDate,
        hour,
        clinicId: appointmentModality === ONLINE ? null : slot.clinicaId,
        triageId: triageContext?.id,
        clientRequestId,
        modality: appointmentModality,
      });
      appointmentRequestIdsRef.current.delete(requestKey);
      setBooking((current) => ({ ...current, [doctor.id]: "" }));
      setBookedMessage(
        `Solicitação enviada para ${doctor.nome} em ${formatDate(appointmentDate)} às ${hour}. Aguarde a confirmação da clínica ou do profissional.`,
      );
      setAppointments((current) =>
        current.some((item) => String(item.id) === String(appointment.id))
          ? current
          : [...current, appointment],
      );
    } catch (requestError) {
      setBooking((current) => ({
        ...current,
        [doctor.id]: requestError.message,
      }));
      getDoctorAvailability(doctor.id, appointmentDate)
        .then((result) => setAvailability((current) => ({ ...current, [doctor.id]: result })))
        .catch(() => {});
    }
  }

  function openMatchmaking(specialty = "", triage = null) {
    matchRequestIdRef.current += 1;
    matchRequestBusyRef.current = false;
    setMatchBusy(false);
    setTriageContext(triage);
    setSelectedSpecialty(triage ? "" : specialty);
    setSelectedModality(triage?.preferencias?.modalidade || "");
    setSelectedPeriod(triage?.preferencias?.periodo || "");
    setNeighborhood(triage?.preferencias?.bairro || "");
    setGenderPreference(
      triage?.preferencias?.genero_profissional || "",
    );
    setRadiusKm(
      triage?.preferencias?.raio_km
        ? String(triage.preferencias.raio_km)
        : "",
    );
    setPatientCoordinates(
      triage?.preferencias?.latitude != null &&
      triage?.preferencias?.longitude != null
        ? {
            latitude: triage.preferencias.latitude,
            longitude: triage.preferencias.longitude,
          }
        : null,
    );
    setSortBy("relevance");
    setRecommendations([]);
    setMatchPagination({
      pagina: 1,
      por_pagina: 10,
      total: 0,
      total_paginas: 0,
    });
    setMatchMessage("");
    setMatchError("");
    setNeed(triage?.dados?.queixa_principal || "");
    setManualFilters({ doctor: "", clinicId: "", location: "" });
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

  function syncDoctorRecord(updatedDoctor) {
    if (!updatedDoctor?.id) return;
    setOwnDoctorProfile(updatedDoctor);
    setDoctors((current) => current.map((doctor) =>
      String(doctor.id) === String(updatedDoctor.id)
        ? { ...doctor, ...updatedDoctor }
        : doctor,
    ));
    if (role === "medico") {
      const updatedUser = {
        ...profile,
        nome: updatedDoctor.nome || profile.nome,
        email: updatedDoctor.email || profile.email,
        telefone: updatedDoctor.telefone ?? profile.telefone,
      };
      setProfile(updatedUser);
      onUserUpdate(updatedUser);
    }
  }

  async function handleDoctorProfileSave(payload) {
    const doctorId = ownDoctorProfile?.id ?? profile.medicoId ?? user.medicoId;
    if (role !== "medico" || doctorId == null) {
      throw new Error("Não foi possível identificar seu cadastro profissional.");
    }
    const updatedDoctor = await updateProfessionalProfile(payload).catch(async (error) => {
      if (error?.status === 404) {
        return updateDoctorRecord(doctorId, payload);
      }
      throw error;
    });
    syncDoctorRecord(updatedDoctor);
    return updatedDoctor;
  }

  function reloadAppointments() {
    setAppointmentsReloadKey((key) => key + 1);
    setNotificationRefreshKey((key) => key + 1);
  }

  const refreshNotifications = useCallback(() => {
    setNotificationRefreshKey((key) => key + 1);
  }, []);

  const openAppointmentInCalendar = useCallback(
    (appointment) => {
      if (appointment) setFocusAppointment(appointment);
      navigateSection("appointments");
    },
    [navigateSection],
  );

  const openNotificationTarget = useCallback(
    (notification) => {
      if (!notification) return;
      if (notification.referenciaTipo === "agendamento" && notification.referenciaId != null) {
        const target = appointments.find(
          (item) => String(item.id) === String(notification.referenciaId),
        );
        if (target) {
          setFocusAppointment(target);
        }
        navigateSection("appointments");
        return;
      }
      if (notification.referenciaTipo === "agenda") {
        navigateSection("appointments");
        return;
      }
      navigateSection("home");
    },
    [appointments, navigateSection],
  );

  const professionalRecord = role === "medico"
    ? (ownDoctorProfile || doctors.find((doctor) => String(doctor.id) === String(profile.medicoId ?? user.medicoId)))
    : null;

  const closeAccessibility = useCallback(() => {
    navigateSection("home");
    window.requestAnimationFrame(() => {
      document.querySelector('[data-section-id="home"]')?.focus();
    });
  }, [navigateSection]);

  return (
    <main className="app-shell care-shell" id="conteudo" tabIndex={-1}>
      <TopBar
        notificationRefreshKey={notificationRefreshKey}
        onLogout={onLogout}
        onNotificationsChanged={refreshNotifications}
        onOpenNotification={openNotificationTarget}
        role={role}
        user={profile}
      />
      <SectionNavigation
        active={activeSection}
        items={sectionItems}
        onChange={navigateSection}
      />
      {activeSection === "home" && (
        <HomeOverview
          appointments={appointments}
          appointmentsError={appointmentsError}
          appointmentsLoading={appointmentsLoading}
          appointmentsReloadKey={appointmentsReloadKey}
          clinics={clinics}
          directoryErrors={directoryErrors}
          directoryLoading={directoryLoading}
          doctors={doctors}
          onNavigate={navigateSection}
          onOpenAppointment={openAppointmentInCalendar}
          onReloadAppointments={reloadAppointments}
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
          manualFilters={manualFilters}
          setManualFilters={setManualFilters}
          clinics={activeClinics}
          modalities={availableModalities}
          modality={selectedModality}
          setModality={setSelectedModality}
          period={selectedPeriod}
          setPeriod={setSelectedPeriod}
          neighborhood={neighborhood}
          setNeighborhood={setNeighborhood}
          patientCoordinates={patientCoordinates}
          setPatientCoordinates={setPatientCoordinates}
          radiusKm={radiusKm}
          setRadiusKm={setRadiusKm}
          genderPreference={genderPreference}
          onGenderPreferenceChange={handleGenderPreferenceChange}
          sortBy={sortBy}
          setSortBy={setSortBy}
          pagination={matchPagination}
          onCriteriaChange={handleMatchCriteriaChange}
          onPageChange={(page) => handleMatch(null, page)}
          onClearFilters={clearMatchFilters}
          onBook={handleBooking}
          onOpenProfile={openProfessionalProfile}
          onSearch={handleMatch}
          recommendations={recommendations}
          selectedSpecialty={selectedSpecialty}
          setAppointmentDate={setAppointmentDate}
          setSelectedSpecialty={setSelectedSpecialty}
          triageId={triageContext?.id}
          triageSpecialties={
            triageContext?.especialidades_sugeridas
              ?.sugeridas_preliminarmente || []
          }
          triageSpecialtyOptions={
            triageContext?.especialidades_sugeridas
              ?.sugeridas_com_id || []
          }
          triageSpecialtyReasons={
            triageContext?.especialidades_sugeridas?.justificativas || []
          }
          catalogSpecialties={visibleSpecialties}
        />
      )}
      {activeSection === "professional-profile" && role === "paciente" && (
        <ProfessionalProfilePanel
          doctor={viewedProfessional}
          onBack={() => navigateSection("matchmaking")}
          onBook={(doctor) => { setViewedProfessional(doctor); navigateSection("matchmaking"); }}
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
        <AgendaCalendar
          clinics={clinics}
          doctors={doctors}
          focusAppointment={focusAppointment}
          onAppointmentsChanged={reloadAppointments}
          onClearFocusAppointment={() => setFocusAppointment(null)}
          role={role}
        />
      )}
      {activeSection === "requests" && role === "medico" && (
        <ProfessionalRequestsPanel
          appointments={appointments}
          clinics={clinics}
          doctorId={professionalRecord?.id ?? profile.medicoId ?? user.medicoId}
          error={appointmentsError}
          loading={appointmentsLoading}
          onChanged={reloadAppointments}
          onOpenAvailability={() => navigateSection("availability")}
          onOpenInCalendar={openAppointmentInCalendar}
        />
      )}
      {activeSection === "patients" && role === "medico" && (
        <ProfessionalPatientsPanel onOpenAppointment={openAppointmentInCalendar} />
      )}
      {activeSection === "availability" && role === "medico" && (
        <ProfessionalAvailabilityPanel
          clinics={professionalRecord?.clinicasDisponiveis || clinics}
          doctor={professionalRecord}
          loadError={ownDoctorError || directoryErrors.doctors}
          loading={ownDoctorLoading || directoryLoading}
          onOpenCalendar={() => navigateSection("appointments")}
          onSaved={syncDoctorRecord}
        />
      )}
      {activeSection === "profile" && (
        <ProfilePanel
          clinics={professionalRecord?.clinicasDisponiveis || clinics}
          doctorProfile={professionalRecord}
          onDirtyChange={setProfileDirty}
          onDoctorProfileSave={handleDoctorProfileSave}
          onOpenAvailability={() => navigateSection("availability")}
          onSave={handleProfileSave}
          role={role}
          specialties={visibleSpecialties}
          user={profile}
        />
      )}
      {activeSection === "notifications" && role === "medico" && (
        <ProfessionalNotificationsPanel
          onNotificationsChanged={refreshNotifications}
          onOpenNotification={openNotificationTarget}
          refreshKey={notificationRefreshKey}
        />
      )}
      {activeSection === "accessibility" && (
        <AccessibilityPanel onClose={closeAccessibility} />
      )}

      <footer className="page-footer">
        CallMed <span>·</span> Cuidado conectado, sempre perto.
      </footer>
    </main>
  );
}
