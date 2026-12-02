import { useEffect, useRef, useState } from "react";
import { getTomorrowDate } from "../../utils/date.js";
import {
  createUserSetting,
  getUserSettings,
  updateUserSetting,
} from "../../services/userSettings.js";
import Button from "../ui/Button.jsx";
import Feedback from "../ui/Feedback.jsx";
import { doctorModalities, modalityLabel, MODALITY_OPTIONS, ALL_MODALITIES, PRESENCIAL, ONLINE } from "../../utils/modality.js";

export default function MatchmakingPanel({
  need,
  manualFilters,
  setManualFilters,
  triageId,
  triageSpecialties,
  triageSpecialtyOptions,
  triageSpecialtyReasons,
  catalogSpecialties,
  clinics,
  modalities,
  selectedSpecialty,
  setSelectedSpecialty,
  modality,
  setModality,
  period,
  setPeriod,
  neighborhood,
  setNeighborhood,
  patientCoordinates,
  setPatientCoordinates,
  radiusKm,
  setRadiusKm,
  genderPreference,
  setGenderPreference,
  genderMandatory,
  setGenderMandatory,
  sortBy,
  setSortBy,
  pagination,
  onSearch,
  onCriteriaChange,
  onPageChange,
  onClearFilters,
  matchBusy,
  matchError,
  matchMessage,
  bookedMessage,
  recommendations,
  availability,
  availabilityLoading,
  appointmentDate,
  setAppointmentDate,
  onBook,
  onOpenProfile,
  booking,
}) {
  const [selectedHours, setSelectedHours] = useState({});
  const [favorites, setFavorites] = useState([]);
  const [favoriteSetting, setFavoriteSetting] = useState(null);
  const [favoriteBusyId, setFavoriteBusyId] = useState(null);
  const [favoriteError, setFavoriteError] = useState("");
  const [favoriteNotice, setFavoriteNotice] = useState("");
  const [locationError, setLocationError] = useState("");
  const [favoriteSettingsReady, setFavoriteSettingsReady] = useState(false);
  const [favoritesReload, setFavoritesReload] = useState(0);
  const [comparisonIds, setComparisonIds] = useState([]);
  const favoriteRequestRef = useRef(false);

  useEffect(() => {
    let active = true;
    getUserSettings()
      .then((records) => {
        if (!Array.isArray(records)) {
          throw new Error("A API retornou configurações de usuário inválidas.");
        }
        const record =
          records.find(
            (item) => item.chave === "callmed.matchmaking.favoritos",
          ) || null;
        if (active) {
          setFavoriteSetting(record);
          setFavorites(
            Array.isArray(record?.profissionaisIds)
              ? record.profissionaisIds.map(String)
              : [],
          );
          setFavoriteSettingsReady(true);
          setFavoriteError("");
        }
      })
      .catch((error) => {
        if (active) setFavoriteError(error.message);
      });
    return () => {
      active = false;
    };
  }, [favoritesReload]);

  async function toggleFavorite(doctor) {
    if (favoriteRequestRef.current || !favoriteSettingsReady) return;
    favoriteRequestRef.current = true;
    setFavoriteBusyId(String(doctor.id));
    setFavoriteError("");
    setFavoriteNotice("");
    const doctorId = String(doctor.id);
    const isSaved = favorites.includes(doctorId);
    const nextFavorites = isSaved
      ? favorites.filter((id) => id !== doctorId)
      : [...favorites, doctorId];
    try {
      const payload = {
        chave: "callmed.matchmaking.favoritos",
        profissionaisIds: nextFavorites,
      };
      const updated = favoriteSetting
        ? await updateUserSetting(favoriteSetting.id, payload)
        : await createUserSetting(payload);
      setFavoriteSetting(updated);
      setFavorites(nextFavorites);
      setFavoriteNotice(
        isSaved
          ? "Profissional removido dos favoritos."
          : "Profissional salvo nos favoritos.",
      );
    } catch (error) {
      setFavoriteError(error.message);
    } finally {
      favoriteRequestRef.current = false;
      setFavoriteBusyId(null);
    }
  }

  function profileText(value) {
    return Array.isArray(value)
      ? value.filter((item) => typeof item === "string").join(" · ")
      : typeof value === "string"
        ? value
        : "";
  }

  function toggleComparison(doctor) {
    const id = String(doctor.id);
    setComparisonIds((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      return current.length < 3 ? [...current, id] : current;
    });
  }

  const triageMode = Boolean(triageId);
  const hasManualFilter = Boolean(
    manualFilters.doctor.trim() ||
      manualFilters.clinicId ||
      manualFilters.location.trim() ||
      selectedSpecialty ||
      modality ||
      period ||
      neighborhood ||
      patientCoordinates ||
      radiusKm ||
      genderPreference,
  );
  const selectedSpecialtyName = triageSpecialtyOptions.find(
    (item) => String(item.id) === String(selectedSpecialty),
  )?.nome || selectedSpecialty;
  const selectedReason = triageSpecialtyReasons.find(
    (item) => item.especialidade === selectedSpecialtyName,
  )?.justificativa;
  const selectedSpecialtyLabel = triageMode
    ? (
        triageSpecialtyOptions.find(
          (item) => String(item.id) === String(selectedSpecialty),
        )?.nome || selectedSpecialty
      )
    : catalogSpecialties.find(
        (item) => String(item.id ?? item.nome) === selectedSpecialty,
      )?.nome || selectedSpecialty;
  const bestRecommendations = recommendations.filter(
    (doctor) => doctor.secao_recomendacao === "melhor_compatibilidade",
  );
  const otherRecommendations = recommendations.filter(
    (doctor) => doctor.secao_recomendacao !== "melhor_compatibilidade",
  );
  const comparedProfessionals = recommendations.filter((doctor) =>
    comparisonIds.includes(String(doctor.id)),
  );

  function updateManualFilter(field, value) {
    setManualFilters((current) => ({ ...current, [field]: value }));
    onCriteriaChange();
  }

  function updateSpecialty(value) {
    setSelectedSpecialty(value);
    onCriteriaChange();
  }

  function requestCurrentLocation() {
    if (!navigator.geolocation) {
      setLocationError(
        "Este navegador não oferece localização. Informe cidade ou bairro manualmente.",
      );
      return;
    }
    setLocationError("");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setPatientCoordinates({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          precisaoMetros: position.coords.accuracy,
        });
        onCriteriaChange();
      },
      () => {
        setLocationError(
          "Não foi possível acessar a localização. Você pode informar cidade ou bairro manualmente.",
        );
      },
      { enableHighAccuracy: false, maximumAge: 300000, timeout: 10000 },
    );
  }

  function renderDoctorCard(doctor) {
    const clinicsForDoctor = Array.isArray(doctor.clinicas)
      ? doctor.clinicas.map((item) => item.nome).filter(Boolean)
      : [];
    const clinic = [...new Set([
      ...clinicsForDoctor,
      profileText(doctor.clinicaNome || doctor.clinica),
    ].filter(Boolean))].join(" · ");
    const location = profileText(
      doctor.localizacao || doctor.endereco || doctor.cidade,
    );
    const photo = doctor.fotoUrl || doctor.foto || doctor.avatar;
    const training = profileText(doctor.formacao);
    const experience = profileText(doctor.experiencia);
    const description = profileText(doctor.descricao || doctor.biografia);
    const doctorAvailability = availability[doctor.id];
    const availableSlots = (doctorAvailability?.horarios || []).filter(
      (slot) => slot.disponivel,
    );
    const slotKey = (slot) => `${slot.hora}|${slot.clinicaId || ""}`;
    const selectedKey = availableSlots.some(
      (slot) => slotKey(slot) === selectedHours[doctor.id],
    )
      ? selectedHours[doctor.id]
      : slotKey(availableSlots[0] || { hora: "" });
    const selectedSlot = availableSlots.find(
      (slot) => slotKey(slot) === selectedKey,
    );
    const bookingMessage = booking[doctor.id];
    const isBooking = bookingMessage === "Agendando...";
    const isFavorite = favorites.includes(String(doctor.id));
    const isFavoriteBusy = favoriteBusyId === String(doctor.id);
    const isCompared = comparisonIds.includes(String(doctor.id));
    const compatibility = doctor.compatibilidade;

    return (
      <article className="doctor-card" key={doctor.id}>
        <div className="doctor-card-top">
          <div className="doctor-avatar" aria-hidden="true">
            <span>
              {(doctor.nome || "")
                .trim()
                .replace(/^(dr(a)?\.?\s+)/i, "")[0]
                ?.toUpperCase() || "M"}
            </span>
            {photo && (
              <img
                alt={`Foto cadastrada de ${doctor.nome}`}
                onError={(event) => event.currentTarget.remove()}
                src={photo}
              />
            )}
          </div>
          <span className="match-badge">
            {compatibility?.dados_suficientes
              ? `${compatibility.pontuacao}% de correspondência`
              : "Correspondência não calculada"}
          </span>
          {(doctor.isDemo || doctor.is_demo || doctor.perfilDemonstrativo) && (
            <span className="match-badge demo-badge" title="Perfil demonstrativo — dados fictícios, não verificados">
              Perfil demonstrativo
            </span>
          )}
        </div>
        <h3>{doctor.nome}</h3>
        <p className="doctor-specialty">{doctor.especialidade}</p>
        {doctor.crm && <p className="doctor-crm">CRM {doctor.crm}</p>}
        <p className="doctor-match-reason">{doctor.justificativa}</p>
        {clinic && <p className="doctor-profile-line">{clinic}</p>}
        {location && <p className="doctor-profile-line">{location}</p>}
        {doctor.distanciaKm != null && (
          <p className="doctor-profile-line">
            Aproximadamente {doctor.distanciaKm.toFixed(1)} km em linha reta
            a partir da localização informada.
          </p>
        )}
        {(doctor.generoProfissional || doctor.genero) && (
          <p className="doctor-profile-line">
            Gênero profissional declarado:{" "}
            {doctor.generoProfissional || doctor.genero}
          </p>
        )}
        <p className="doctor-profile-line">
          Modalidade: {doctorModalities(doctor).map(modalityLabel).join(" + ")}
        </p>
        {compatibility?.criterios?.length > 0 && (
          <details className="doctor-profile-details">
            <summary>Por que este profissional apareceu</summary>
            <ul>
              {compatibility.criterios.map((criterion) => (
                <li key={criterion}>{criterion}</li>
              ))}
            </ul>
            {compatibility.criterios_nao_verificados?.length > 0 && (
              <p>
                Não foi possível verificar:{" "}
                {compatibility.criterios_nao_verificados.join(", ")}.
              </p>
            )}
            <p>{compatibility.nota}</p>
          </details>
        )}
        {(description || training || experience) && (
          <details className="doctor-profile-details">
            <summary>Ver perfil cadastrado</summary>
            {description && <p>{description}</p>}
            {training && (
              <p><strong>Formação:</strong> {training}</p>
            )}
            {experience && (
              <p><strong>Experiência:</strong> {experience}</p>
            )}
          </details>
        )}
        <div className="match-card-actions">
          <Button
            aria-pressed={isFavorite}
            className="favorite-toggle"
            disabled={!favoriteSettingsReady || Boolean(favoriteBusyId)}
            onClick={() => toggleFavorite(doctor)}
            type="button"
            variant="quiet-light"
          >
            {isFavoriteBusy
              ? "Salvando..."
              : isFavorite
                ? "★ Salvo"
                : "☆ Favoritar"}
          </Button>
          <Button
            aria-pressed={isCompared}
            disabled={!isCompared && comparisonIds.length >= 3}
            onClick={() => toggleComparison(doctor)}
            type="button"
            variant="quiet-light"
          >
            {isCompared ? "Remover da comparação" : "Comparar"}
          </Button>
        </div>
        {typeof onOpenProfile === "function" && (
          <div className="match-card-actions">
            <Button onClick={() => onOpenProfile(doctor)} type="button" variant="quiet-light">
              Ver perfil
            </Button>
          </div>
        )}
        <div className="booking-controls">
          <label>
            Horário
            <select
              disabled={availabilityLoading || availableSlots.length === 0}
              onChange={(event) =>
                setSelectedHours((current) => ({
                  ...current,
                  [doctor.id]: event.target.value,
                }))
              }
              value={selectedKey}
            >
              {availableSlots.map((slot) => (
                <option key={slotKey(slot)} value={slotKey(slot)}>
                  {slot.hora}
                  {slot.clinicaNome ? ` · ${slot.clinicaNome}` : ""}
                </option>
              ))}
            </select>
          </label>
          <Button
            disabled={isBooking || availabilityLoading || !selectedSlot}
            onClick={() => onBook(doctor, selectedSlot)}
            type="button"
          >
            {isBooking ? "Enviando solicitação..." : "Solicitar consulta"}
          </Button>
        </div>
        {doctorAvailability?.error ? (
          <Feedback kind="error" role="status">
            {doctorAvailability.error}
          </Feedback>
        ) : availabilityLoading ? (
          <p aria-live="polite">Consultando horários...</p>
        ) : availableSlots.length === 0 ? (
          <p>
            {doctorAvailability?.estado === "agenda_nao_cadastrada"
              ? "Este profissional ainda não tem uma agenda real cadastrada."
              : "Não há horários disponíveis cadastrados para esta data."}
          </p>
        ) : (
          <p>
            Horários consultados na agenda cadastrada para {appointmentDate}.
          </p>
        )}
        {bookingMessage && !isBooking && (
          <Feedback className="compact" kind="error" role="status">
            {bookingMessage}
          </Feedback>
        )}
      </article>
    );
  }

  return (
    <section className="panel search-panel">
      <div className="section-heading">
        <div>
          <p className="eyebrow">MATCHMAKING INTELIGENTE</p>
          <h2>
            {triageMode
              ? "Profissionais da sua pré-triagem"
              : "Busca tradicional"}
          </h2>
          <p>
            {triageMode
              ? "Escolha uma especialidade relacionada ao relato confirmado."
              : "Pesquise diretamente por profissional, especialidade, clínica, localização ou modalidade."}
          </p>
        </div>
        <span className="heading-icon" aria-hidden="true">⌕</span>
      </div>

      <form className="match-form" onSubmit={onSearch}>
        {triageMode ? (
          <label>
            Especialidade relacionada
            <select
              onChange={(event) => updateSpecialty(event.target.value)}
              required
              value={selectedSpecialty}
            >
              <option value="">Escolha uma especialidade</option>
              {(triageSpecialtyOptions.length
                ? triageSpecialtyOptions
                : triageSpecialties.map((specialty) => ({
                    id: specialty,
                    nome: specialty,
                  }))
              ).map((specialty) => (
                <option
                  key={specialty.id || specialty.nome}
                  value={String(specialty.id ?? specialty.nome)}
                >
                  {specialty.nome}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <div className="match-form-fields">
            <label>
              Médico ou profissional <span className="optional">(opcional)</span>
              <input
                onChange={(event) => updateManualFilter("doctor", event.target.value)}
                placeholder="Nome cadastrado"
                value={manualFilters.doctor}
              />
            </label>
            <label>
              Especialidade <span className="optional">(opcional)</span>
              <select
                onChange={(event) => updateSpecialty(event.target.value)}
                value={selectedSpecialty}
              >
                <option value="">Todas as especialidades</option>
                {catalogSpecialties.map((specialty) => (
                  <option
                    key={specialty.id || specialty.nome}
                    value={String(specialty.id ?? specialty.nome)}
                  >
                    {specialty.nome}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Clínica <span className="optional">(opcional)</span>
              <select
                onChange={(event) => updateManualFilter("clinicId", event.target.value)}
                value={manualFilters.clinicId}
              >
                <option value="">Todas as clínicas ativas</option>
                {clinics.map((clinic) => (
                  <option key={clinic.id} value={String(clinic.id)}>
                    {clinic.nome || clinic.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Localização <span className="optional">(opcional)</span>
              <input
                onChange={(event) => updateManualFilter("location", event.target.value)}
                placeholder="Cidade ou região"
                value={manualFilters.location}
              />
            </label>
            <label>
              Bairro ou região <span className="optional">(opcional)</span>
              <input
                onChange={(event) => {
                  setNeighborhood(event.target.value);
                  onCriteriaChange();
                }}
                placeholder="Ex.: Boa Viagem"
                value={neighborhood}
              />
            </label>
            <label>
              Raio aproximado <span className="optional">(opcional)</span>
              <select
                onChange={(event) => {
                  setRadiusKm(event.target.value);
                  onCriteriaChange();
                }}
                value={radiusKm}
              >
                <option value="">Qualquer distância</option>
                <option value="5">Até 5 km</option>
                <option value="10">Até 10 km</option>
                <option value="25">Até 25 km</option>
                <option value="50">Até 50 km</option>
              </select>
            </label>
            <label>
              Preferência por profissional
              <select
                onChange={(event) => {
                  setGenderPreference(event.target.value);
                  onCriteriaChange();
                }}
                value={genderPreference}
              >
                <option value="">Não informar</option>
                <option value="feminino">Prefiro profissional mulher</option>
                <option value="masculino">Prefiro profissional homem</option>
              </select>
            </label>
            {genderPreference && (
              <label className="check-label">
                <input
                  checked={genderMandatory}
                  onChange={(event) => {
                    setGenderMandatory(event.target.checked);
                    onCriteriaChange();
                  }}
                  type="checkbox"
                />
                Somente profissionais desta preferência
              </label>
            )}
            <label>
              Modalidade <span className="optional">(opcional)</span>
              <select
                onChange={(event) => {
                  setModality(event.target.value);
                  onCriteriaChange();
                }}
                value={modality}
              >
                <option value="">Todas as modalidades</option>
                <option value={PRESENCIAL}>Presencial</option>
                <option value={ONLINE}>Online</option>
              </select>
            </label>
            <label>
              Período <span className="optional">(opcional)</span>
              <select
                onChange={(event) => {
                  setPeriod(event.target.value);
                  onCriteriaChange();
                }}
                value={period}
              >
                <option value="">Qualquer período</option>
                <option value="manha">Manhã</option>
                <option value="tarde">Tarde</option>
                <option value="noite">Noite</option>
              </select>
            </label>
            <label>
              Ordenar por
              <select
                onChange={(event) => {
                  setSortBy(event.target.value);
                  onCriteriaChange();
                }}
                value={sortBy}
              >
                <option value="relevance">Compatibilidade</option>
                <option value="nome">Nome</option>
              </select>
            </label>
          </div>
        )}
        {triageMode && selectedReason && (
          <p className="doctor-match-reason">{selectedReason}</p>
        )}
        {triageMode && need && (
          <p className="doctor-profile-line">
            Relato confirmado na pré-triagem: {need}
          </p>
        )}
        <div className="match-form-actions">
          <Button
            disabled={
              matchBusy ||
              (triageMode &&
                (!selectedSpecialty || triageSpecialties.length === 0)) ||
              (!triageMode && !hasManualFilter)
            }
            type="submit"
          >
            {matchBusy
              ? "Buscando..."
              : triageMode
                ? "Buscar nesta especialidade"
                : "Encontrar profissionais"}
          </Button>
          {!triageMode && (
            <>
              <Button
                onClick={requestCurrentLocation}
                type="button"
                variant="quiet-light"
              >
                {patientCoordinates
                  ? "Localização atual autorizada"
                  : "Usar localização atual"}
              </Button>
              <Button
                disabled={
                  matchBusy ||
                  (!hasManualFilter && sortBy === "relevance")
                }
                onClick={() => {
                  setLocationError("");
                  onClearFilters();
                }}
                type="button"
                variant="quiet-light"
              >
                Limpar filtros
              </Button>
            </>
          )}
        </div>
      </form>

      <Feedback kind="error">{locationError}</Feedback>
      <Feedback kind="error">{matchError}</Feedback>
      <Feedback>{matchMessage}</Feedback>
      <Feedback kind="error">{favoriteError}</Feedback>
      <Feedback>{favoriteNotice}</Feedback>
      {!matchBusy && matchMessage && recommendations.length === 0 && (
        <div className="match-empty-state" role="status">
          <h3>
            {triageMode
              ? "Nenhum profissional encontrado"
              : "Nenhum resultado encontrado"}
          </h3>
          <p>
            Ajuste uma preferência ou utilize outra especialidade. Nenhum
            profissional incompatível foi incluído apenas para preencher a lista.
          </p>
        </div>
      )}
      <p className="medical-note">
        As sugestões são informativas e não substituem avaliação, diagnóstico
        ou orientação profissional.
      </p>
      <p className="medical-note demo-data-note">
        Este ambiente utiliza dados fictícios para demonstração. Profissionais,
        clínicas, avaliações e disponibilidades não representam cadastros ou
        agendamentos reais. Profissionais marcados como demonstrativos não são
        verificados.
      </p>

      {recommendations.length > 0 && (
        <div className="recommendation-list">
          <div className="results-heading">
            <h3>
              {triageMode
                ? `Profissionais cadastrados em ${selectedSpecialtyLabel}`
                : "Resultados da busca"}
            </h3>
            <span className="results-count">
              {pagination.total}{" "}
              {pagination.total === 1 ? "profissional" : "profissionais"}
            </span>
            <label className="date-picker">
              Data para consulta
              <input
                min={getTomorrowDate()}
                onChange={(event) => setAppointmentDate(event.target.value)}
                required
                type="date"
                value={appointmentDate}
              />
            </label>
          </div>

          {comparedProfessionals.length > 0 && (
            <section className="professional-comparison" aria-label="Comparação de profissionais">
              <h4>Comparar profissionais</h4>
              <div className="comparison-grid">
                {comparedProfessionals.map((doctor) => (
                  <article key={doctor.id}>
                    <h5>{doctor.nome}</h5>
                    <p><strong>Especialidades:</strong> {doctor.especialidades.join(" · ")}</p>
                    <p><strong>Clínicas:</strong> {doctor.clinicas.map((item) => item.nome).join(" · ") || "Não informada"}</p>
                    <p><strong>Localização:</strong> {profileText(doctor.localizacao || doctor.cidade || doctor.endereco) || "Não informada"}</p>
                    <p><strong>Modalidade:</strong> {doctorModalities(doctor).map(modalityLabel).join(" + ")}</p>
                    <p><strong>Formação:</strong> {profileText(doctor.formacao) || "Não informada"}</p>
                  </article>
                ))}
              </div>
              <Button
                onClick={() => setComparisonIds([])}
                type="button"
                variant="quiet-light"
              >
                Limpar comparação
              </Button>
            </section>
          )}

          {bestRecommendations.length > 0 && (
            <section className="recommendation-section">
              <h4>Melhor compatibilidade com suas preferências</h4>
              <div className="doctor-grid">
                {bestRecommendations.map(renderDoctorCard)}
              </div>
            </section>
          )}
          {otherRecommendations.length > 0 && (
            <section className="recommendation-section">
              <h4>Outras opções compatíveis</h4>
              <div className="doctor-grid">
                {otherRecommendations.map(renderDoctorCard)}
              </div>
            </section>
          )}

          {pagination.total_paginas > 1 && (
            <nav
              aria-label="Paginação dos profissionais"
              className="match-pagination"
            >
              <Button
                disabled={matchBusy || pagination.pagina <= 1}
                onClick={() => onPageChange(pagination.pagina - 1)}
                type="button"
                variant="quiet-light"
              >
                Anterior
              </Button>
              <span aria-live="polite">
                Página {pagination.pagina} de {pagination.total_paginas}
              </span>
              <Button
                disabled={
                  matchBusy ||
                  pagination.pagina >= pagination.total_paginas
                }
                onClick={() => onPageChange(pagination.pagina + 1)}
                type="button"
                variant="quiet-light"
              >
                Próxima
              </Button>
            </nav>
          )}
          <Feedback>{bookedMessage}</Feedback>
        </div>
      )}
    </section>
  );
}
