import { useEffect, useRef, useState } from "react";
import { getTomorrowDate } from "../../utils/date.js";
import {
  createUserSetting,
  getUserSettings,
  updateUserSetting,
} from "../../services/userSettings.js";
import Button from "../ui/Button.jsx";
import Feedback from "../ui/Feedback.jsx";

export default function MatchmakingPanel({
  need,
  setNeed,
  symptoms,
  setSymptoms,
  triageId,
  triageSpecialties,
  selectedSpecialty,
  setSelectedSpecialty,
  onSearch,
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
  booking,
}) {
  const [selectedHours, setSelectedHours] = useState({});
  const [favorites, setFavorites] = useState([]);
  const [favoriteSetting, setFavoriteSetting] = useState(null);
  const [favoriteBusyId, setFavoriteBusyId] = useState(null);
  const [favoriteError, setFavoriteError] = useState("");
  const [favoriteNotice, setFavoriteNotice] = useState("");
  const [favoriteSettingsReady, setFavoriteSettingsReady] = useState(false);
  const [favoritesReload, setFavoritesReload] = useState(0);
  const favoriteRequestRef = useRef(false);

  useEffect(() => {
    let active = true;
    getUserSettings()
      .then((records) => {
        if (!Array.isArray(records)) {
          throw new Error("A API retornou configurações de usuário inválidas.");
        }
        const record = records.find(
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
        isSaved ? "Profissional removido dos favoritos." : "Profissional salvo nos favoritos.",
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

  return (
    <section className="panel search-panel">
      <div className="section-heading">
        <div>
          <p className="eyebrow">MATCHMAKING</p>
          <h2>Encontre o profissional certo</h2>
          <p>
            As sugestões usam especialidades cadastradas. Os horários vêm da
            grade CallMed e devem ser confirmados com a clínica.
          </p>
        </div>
        <span className="heading-icon" aria-hidden="true">
          ⌕
        </span>
      </div>

      <form className="match-form" onSubmit={onSearch}>
        <label>
          O que você está procurando?
          <input
            onChange={(event) => setNeed(event.target.value)}
            placeholder="Ex.: consulta de rotina, dor no joelho"
            required
            readOnly={Boolean(triageId)}
            value={need}
          />
        </label>
        <label>
          Sintomas ou detalhes <span className="optional">(opcional)</span>
          <input
            onChange={(event) => setSymptoms(event.target.value)}
            placeholder="Separe por vírgula"
            readOnly={Boolean(triageId)}
            value={symptoms}
          />
        </label>
        {triageId && triageSpecialties.length > 0 && (
          <label>
            Especialidade da pré-triagem
            <select
              onChange={(event) => setSelectedSpecialty(event.target.value)}
              value={selectedSpecialty}
            >
              <option value="">Todas as opções sugeridas</option>
              {triageSpecialties.map((specialty) => (
                <option key={specialty} value={specialty}>
                  {specialty}
                </option>
              ))}
            </select>
          </label>
        )}
        <Button disabled={matchBusy} type="submit">
          {matchBusy ? "Buscando..." : "Buscar profissionais"}
          <span aria-hidden="true">→</span>
        </Button>
      </form>

      <Feedback kind="error">{matchError}</Feedback>
      <Feedback>{matchMessage}</Feedback>
      <Feedback kind="error">{favoriteError}</Feedback>
      <Feedback>{favoriteNotice}</Feedback>
      {favoriteError && !favoriteSettingsReady && (
        <Button
          onClick={() => setFavoritesReload((current) => current + 1)}
          type="button"
          variant="quiet-light"
        >
          Tentar carregar favoritos
        </Button>
      )}
      {!matchBusy && matchMessage && recommendations.length === 0 && (
        <div className="match-empty-state" role="status">
          <h3>Nenhum profissional elegível encontrado</h3>
          <p>
            O cadastro atual não retornou profissionais ativos para esta
            especialidade e disponibilidade. Tente outra data ou uma das
            especialidades sugeridas.
          </p>
        </div>
      )}
      <p className="medical-note">
        As sugestões são informativas e não substituem avaliação, diagnóstico ou
        orientação de um profissional de saúde.
      </p>

      {recommendations.length > 0 && (
        <div className="recommendation-list">
          <div className="results-heading">
            <h3>Profissionais recomendados</h3>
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

          <div className="doctor-grid">
            {recommendations.map((doctor) => {
              const clinic = profileText(
                doctor.clinicaNome || doctor.clinica,
              );
              const location = profileText(
                doctor.localizacao || doctor.endereco || doctor.cidade,
              );
              const photo = doctor.fotoUrl || doctor.foto || doctor.avatar;
              const bio = profileText(doctor.descricao || doctor.biografia);
              const training = profileText(doctor.formacao);
              const experience = profileText(doctor.experiencia);
              const doctorAvailability = availability[doctor.id];
              const availableHours = (doctorAvailability?.horarios || [])
                .filter((slot) => slot.disponivel)
                .map((slot) => slot.hora);
              const selectedHour = availableHours.includes(
                selectedHours[doctor.id],
              )
                ? selectedHours[doctor.id]
                : availableHours[0] || "";
              const bookingMessage = booking[doctor.id];
              const isBooking = bookingMessage === "Agendando...";
              const isFavorite = favorites.includes(String(doctor.id));
              const isFavoriteBusy = favoriteBusyId === String(doctor.id);

              return (
                <article className="doctor-card" key={doctor.id}>
                  <div className="doctor-card-top">
                    <div className="doctor-avatar" aria-hidden="true">
                      <span>{doctor.nome?.trim()?.[0]?.toUpperCase() || "M"}</span>
                      {photo && (
                        <img
                          alt={`Foto cadastrada de ${doctor.nome}`}
                          onError={(event) => event.currentTarget.remove()}
                          src={photo}
                        />
                      )}
                    </div>
                    <span className="match-badge">
                      Especialidade relacionada
                    </span>
                  </div>
                  <h3>{doctor.nome}</h3>
                  <p className="doctor-specialty">{doctor.especialidade}</p>
                  {doctor.crm && (
                    <p className="doctor-crm">CRM {doctor.crm}</p>
                  )}
                  <p className="doctor-match-reason">
                    Correspondência com a especialidade selecionada: {doctor.especialidade}.
                  </p>
                  {clinic && <p className="doctor-profile-line">{clinic}</p>}
                  {location && <p className="doctor-profile-line">{location}</p>}
                  {doctor.modalidade && (
                    <p className="doctor-profile-line">
                      Modalidade cadastrada: {profileText(doctor.modalidade)}
                    </p>
                  )}
                  {(bio || training || experience) && (
                    <details className="doctor-profile-details">
                      <summary>Ver perfil cadastrado</summary>
                      {bio && <p>{bio}</p>}
                      {training && <p><strong>Formação:</strong> {training}</p>}
                      {experience && <p><strong>Experiência:</strong> {experience}</p>}
                    </details>
                  )}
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
                  <div className="booking-controls">
                    <label>
                      Horário
                      <select
                        disabled={
                          availabilityLoading || availableHours.length === 0
                        }
                        onChange={(event) =>
                          setSelectedHours((current) => ({
                            ...current,
                            [doctor.id]: event.target.value,
                          }))
                        }
                        value={selectedHour}
                      >
                        {availableHours.map((hour) => (
                          <option key={hour} value={hour}>
                            {hour}
                          </option>
                        ))}
                      </select>
                    </label>
                    <Button
                      disabled={
                        isBooking ||
                        availabilityLoading ||
                        !selectedHour
                      }
                      onClick={() => onBook(doctor, selectedHour)}
                      type="button"
                    >
                      {isBooking ? "Enviando..." : "Solicitar horário"}
                    </Button>
                  </div>
                  {doctorAvailability?.error ? (
                    <Feedback kind="error" role="status">
                      {doctorAvailability.error}
                    </Feedback>
                  ) : availabilityLoading ? (
                    <p aria-live="polite">Consultando horários...</p>
                  ) : availableHours.length === 0 ? (
                    <p>
                      Nenhum horário livre foi retornado para esta data.
                    </p>
                  ) : (
                    <p>
                      Horários livres na grade padrão CallMed; confirme com a
                      clínica.
                    </p>
                  )}
                  {bookingMessage && !isBooking && (
                    <Feedback
                      className="compact"
                      kind="error"
                      role="status"
                    >
                      {bookingMessage}
                    </Feedback>
                  )}
                </article>
              );
            })}
          </div>
          <Feedback>{bookedMessage}</Feedback>
        </div>
      )}
    </section>
  );
}
