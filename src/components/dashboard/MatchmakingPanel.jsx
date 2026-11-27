import { useState } from "react";
import { APPOINTMENT_HOURS } from "../../constants/medical.js";
import { getTomorrowDate } from "../../utils/date.js";
import Button from "../ui/Button.jsx";
import Feedback from "../ui/Feedback.jsx";

export default function MatchmakingPanel({
  need,
  setNeed,
  symptoms,
  setSymptoms,
  onSearch,
  matchBusy,
  matchError,
  matchMessage,
  bookedMessage,
  recommendations,
  appointmentDate,
  setAppointmentDate,
  onBook,
  booking,
}) {
  const [selectedHours, setSelectedHours] = useState({});

  return (
    <section className="panel search-panel">
      <div className="section-heading">
        <div>
          <p className="eyebrow">MATCHMAKING</p>
          <h2>Encontre o profissional certo</h2>
          <p>
            Conte o que você precisa. As sugestões consideram a especialidade
            e a disponibilidade.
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
            value={need}
          />
        </label>
        <label>
          Sintomas ou detalhes <span className="optional">(opcional)</span>
          <input
            onChange={(event) => setSymptoms(event.target.value)}
            placeholder="Separe por vírgula"
            value={symptoms}
          />
        </label>
        <Button disabled={matchBusy} type="submit">
          {matchBusy ? "Buscando..." : "Buscar profissionais"}
          <span aria-hidden="true">→</span>
        </Button>
      </form>

      <Feedback kind="error">{matchError}</Feedback>
      <Feedback>{matchMessage}</Feedback>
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
              const selectedHour =
                selectedHours[doctor.id] || APPOINTMENT_HOURS[0];
              const bookingMessage = booking[doctor.id];
              const isBooking = bookingMessage === "Agendando...";

              return (
                <article className="doctor-card" key={doctor.id}>
                  <div className="doctor-card-top">
                    <div className="doctor-avatar" aria-hidden="true">
                      {doctor.nome?.trim()?.[0]?.toUpperCase() || "M"}
                    </div>
                    <span className="match-badge">
                      {Math.min(99, doctor.score || 0)}% compatível
                    </span>
                  </div>
                  <h3>{doctor.nome}</h3>
                  <p className="doctor-specialty">{doctor.especialidade}</p>
                  {doctor.crm && (
                    <p className="doctor-crm">CRM {doctor.crm}</p>
                  )}
                  <div className="booking-controls">
                    <label>
                      Horário
                      <select
                        onChange={(event) =>
                          setSelectedHours((current) => ({
                            ...current,
                            [doctor.id]: event.target.value,
                          }))
                        }
                        value={selectedHour}
                      >
                        {APPOINTMENT_HOURS.map((hour) => (
                          <option key={hour} value={hour}>
                            {hour}
                          </option>
                        ))}
                      </select>
                    </label>
                    <Button
                      disabled={isBooking}
                      onClick={() =>
                        onBook(doctor, selectedHour)
                      }
                      type="button"
                    >
                      {isBooking ? "Agendando..." : "Confirmar horário"}
                    </Button>
                  </div>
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
