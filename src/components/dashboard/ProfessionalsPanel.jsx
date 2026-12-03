import { useMemo, useState } from "react";
import Button from "../ui/Button.jsx";
import Feedback from "../ui/Feedback.jsx";
import { doctorModalities, ONLINE, PRESENCIAL } from "../../utils/modality.js";

const DIRECTORY_TABS = [
  { id: "doctors", label: "Profissionais" },
  { id: "clinics", label: "Clínicas" },
  { id: "specialties", label: "Especialidades" },
];

function doctorClinicLabel(doctor, clinics) {
  const clinicIds = new Set(
    [
      doctor.clinicaId,
      ...(Array.isArray(doctor.clinicaIds) ? doctor.clinicaIds : []),
      ...(Array.isArray(doctor.clinicasIds) ? doctor.clinicasIds : []),
    ]
      .filter((id) => id != null)
      .map(String),
  );
  const linkedClinicNames = clinics
    .filter((clinic) => clinicIds.has(String(clinic.id)))
    .map((clinic) => clinic.nome || clinic.name)
    .filter((name) => typeof name === "string" && name.trim());
  const embeddedClinicNames = Array.isArray(doctor.clinicas)
    ? doctor.clinicas.map((clinic) => clinic?.nome || clinic?.name)
    : [];
  const names = [
    ...new Set(
      [...embeddedClinicNames, ...linkedClinicNames].filter(
        (name) => typeof name === "string" && name.trim(),
      ),
    ),
  ];
  const explicitName = [doctor.clinicaNome, doctor.clinica].find(
    (name) => typeof name === "string" && name.trim(),
  );
  if (explicitName) return explicitName;
  if (names.length) return names.join(" · ");

  const modalities = doctorModalities(doctor);
  if (modalities.includes(ONLINE) && !modalities.includes(PRESENCIAL)) {
    return "Atendimento remoto";
  }
  return "Clínica não informada";
}

export default function ProfessionalsPanel({
  doctors,
  clinics,
  specialties,
  errors,
  loading,
  canMatch,
  onMatch,
  onRetry,
}) {
  const [activeTab, setActiveTab] = useState("doctors");
  const [query, setQuery] = useState("");
  const [specialtyFilter, setSpecialtyFilter] = useState("");
  const normalizedQuery = query.trim().toLocaleLowerCase("pt-BR");

  const activeDoctors = doctors.filter(
    (doctor) => String(doctor.status || "ativo").toLocaleLowerCase("pt-BR") !== "inativo",
  );
  const visibleDoctors = useMemo(
    () =>
      activeDoctors.filter((doctor) => {
        const clinic = doctor.clinicaNome || doctor.clinica || "";
        const matchesText = [
          doctor.nome,
          doctor.especialidade,
          doctor.email,
          clinic,
        ]
          .join(" ")
          .toLocaleLowerCase("pt-BR")
          .includes(normalizedQuery);
        const matchesSpecialty =
          !specialtyFilter || doctor.especialidade === specialtyFilter;
        return matchesText && matchesSpecialty;
      }),
    [activeDoctors, normalizedQuery, specialtyFilter],
  );
  const visibleClinics = useMemo(
    () =>
      clinics.filter((clinic) =>
        [clinic.nome, clinic.email, clinic.telefone, clinic.endereco, clinic.cidade]
          .join(" ")
          .toLocaleLowerCase("pt-BR")
          .includes(normalizedQuery),
      ),
    [clinics, normalizedQuery],
  );
  const visibleSpecialties = useMemo(
    () =>
      specialties.filter((specialty) =>
        [specialty.nome, specialty.descricao]
          .join(" ")
          .toLocaleLowerCase("pt-BR")
          .includes(normalizedQuery),
      ),
    [specialties, normalizedQuery],
  );

  return (
    <section className="panel directory-panel">
      <div className="section-heading">
        <div>
          <p className="eyebrow">REDE CALLMED</p>
          <h2>Encontre opções de cuidado</h2>
          <p>Consulte profissionais, clínicas e especialidades disponíveis.</p>
        </div>
        <span aria-hidden="true" className="heading-icon">
          ⌕
        </span>
      </div>

      <div aria-label="Categorias do diretório" className="directory-tabs">
        {DIRECTORY_TABS.map((tab) => (
          <button
            aria-pressed={activeTab === tab.id}
            className={activeTab === tab.id ? "active" : ""}
            key={tab.id}
            onClick={() => {
              setActiveTab(tab.id);
              setQuery("");
              setSpecialtyFilter("");
            }}
            type="button"
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="directory-filters">
        <label>
          Buscar
          <input
            onChange={(event) => setQuery(event.target.value)}
            placeholder={
              activeTab === "doctors"
                ? "Nome, especialidade ou clínica"
                : activeTab === "clinics"
                  ? "Nome ou localização"
                  : "Nome da especialidade"
            }
            type="search"
            value={query}
          />
        </label>
        {activeTab === "doctors" && (
          <label>
            Especialidade
            <select
              onChange={(event) => setSpecialtyFilter(event.target.value)}
              value={specialtyFilter}
            >
              <option value="">Todas</option>
              {specialties.map((specialty) => (
                <option key={specialty.id || specialty.nome} value={specialty.nome}>
                  {specialty.nome}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {activeTab === "doctors" && loading ? (
        <div aria-live="polite" className="loading-inline">
          Carregando profissionais...
        </div>
      ) : activeTab === "doctors" && (
        <>
          {errors.doctors ? (
            <>
              <Feedback kind="error">{errors.doctors}</Feedback>
              <Button onClick={onRetry} type="button" variant="quiet-light">
                Tentar novamente
              </Button>
            </>
          ) : visibleDoctors.length === 0 ? (
            <div className="empty-state">
              <span aria-hidden="true">✳</span>
              <p>Nenhum profissional corresponde à busca.</p>
            </div>
          ) : (
            <div className="directory-grid">
              {visibleDoctors.map((doctor) => (
                <article className="directory-card" key={doctor.id}>
                  <div className="doctor-card-top">
                    <div aria-hidden="true" className="doctor-avatar">
                      {(doctor.nome || "")
                        .trim()
                        .replace(/^(dr(a)?\.?\s+)/i, "")[0]
                        ?.toUpperCase() || "M"}
                    </div>
                    <span className="status-pill">{doctor.status || "ativo"}</span>
                  </div>
                  <h3>{doctor.nome}</h3>
                  <p className="doctor-specialty">
                    {doctor.especialidade || "Especialidade não informada"}
                  </p>
                  {(doctor.isDemo || doctor.is_demo || doctor.perfilDemonstrativo) && (
                    <span className="match-badge">
                      Perfil demonstrativo — dados fictícios.
                    </span>
                  )}
                  <p>{doctorClinicLabel(doctor, clinics)}</p>
                  {doctor.crm && <p className="doctor-crm">CRM {doctor.crm}</p>}
                  {canMatch && (
                    <Button
                      onClick={() => onMatch(doctor.especialidade || "")}
                      type="button"
                      variant="quiet-light"
                    >
                      Ver recomendações
                    </Button>
                  )}
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {activeTab === "clinics" && loading ? (
        <div aria-live="polite" className="loading-inline">
          Carregando clínicas...
        </div>
      ) : activeTab === "clinics" && (
        <>
          {errors.clinics ? (
            <>
              <Feedback kind="error">{errors.clinics}</Feedback>
              <Button onClick={onRetry} type="button" variant="quiet-light">
                Tentar novamente
              </Button>
            </>
          ) : visibleClinics.length === 0 ? (
            <div className="empty-state">
              <span aria-hidden="true">⌂</span>
              <p>Nenhuma clínica corresponde à busca.</p>
            </div>
          ) : (
            <div className="directory-grid">
              {visibleClinics.map((clinic) => (
                <article className="directory-card" key={clinic.id}>
                  <div aria-hidden="true" className="directory-card-icon">
                    ⌂
                  </div>
                  <h3>{clinic.nome || "Clínica CallMed"}</h3>
                  <p>{clinic.endereco || clinic.cidade || "Localização não informada"}</p>
                  {clinic.telefone && <p>{clinic.telefone}</p>}
                  {clinic.email && <p>{clinic.email}</p>}
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {activeTab === "specialties" && loading ? (
        <div aria-live="polite" className="loading-inline">
          Carregando especialidades...
        </div>
      ) : activeTab === "specialties" && (
        <>
          {errors.specialties ? (
            <>
              <Feedback kind="error">{errors.specialties}</Feedback>
              <Button onClick={onRetry} type="button" variant="quiet-light">
                Tentar novamente
              </Button>
            </>
          ) : visibleSpecialties.length === 0 ? (
            <div className="empty-state">
              <span aria-hidden="true">✳</span>
              <p>Nenhuma especialidade corresponde à busca.</p>
            </div>
          ) : (
            <div className="specialty-grid">
              {visibleSpecialties.map((specialty) => (
                <button
                  className="specialty-card"
                  disabled={!canMatch}
                  key={specialty.id || specialty.nome}
                  onClick={() => onMatch(specialty.nome)}
                  type="button"
                >
                  <span aria-hidden="true">✳</span>
                  <strong>{specialty.nome}</strong>
                  <span>{specialty.descricao || "Profissionais disponíveis na rede."}</span>
                  <span className="specialty-cta">
                    {canMatch ? "Buscar atendimento →" : "Disponível para pacientes"}
                  </span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
