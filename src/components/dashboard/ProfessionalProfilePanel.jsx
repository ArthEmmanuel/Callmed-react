import Button from "../ui/Button.jsx";
import {
  doctorModalities,
  modalityLabel,
  PRESENCIAL,
  ONLINE,
} from "../../utils/modality.js";

function list(value) {
  if (Array.isArray(value)) return value.filter((v) => typeof v === "string" && v.trim());
  return value ? [String(value)] : [];
}

export default function ProfessionalProfilePanel({
  doctor,
  onBack,
  onBook,
  availability = [],
}) {
  if (!doctor) return null;
  const modalidades = doctorModalities(doctor).map(modalityLabel);
  const especialidades = list(doctor.especialidades).length
    ? list(doctor.especialidades)
    : [doctor.especialidade].filter(Boolean);
  const clinicas = Array.isArray(doctor.clinicas)
    ? doctor.clinicas
    : [];
  const isDemo = doctor.isDemo || doctor.is_demo || doctor.perfilDemonstrativo;
  const verificado = doctor.verificado === true && !isDemo;

  return (
    <section className="panel professional-profile-panel" aria-label="Perfil do profissional">
      <div className="section-heading">
        <div>
          <p className="eyebrow">PERFIL DO PROFISSIONAL</p>
          <h2>{doctor.nome}</h2>
          <p>{doctor.especialidade}</p>
        </div>
        <Button onClick={onBack} type="button" variant="quiet-light">
          Voltar à busca
        </Button>
      </div>

      {isDemo && (
        <p className="match-badge demo-badge" role="status">
          Perfil demonstrativo — dados fictícios, não verificados
        </p>
      )}
      {!verificado && <p className="medical-note">Não verificado.</p>}

      <div className="doctor-avatar profile-avatar" aria-hidden="true">
        {(doctor.nome || "").trim().replace(/^(dr(a)?\.?\s+)/i, "")[0]?.toUpperCase() || "M"}
      </div>

      {(doctor.descricao || doctor.biografia) && <p>{doctor.descricao || doctor.biografia}</p>}

      <ul className="profile-facts">
        <li><strong>Especialidades:</strong> {especialidades.join(", ") || "Não informada"}</li>
        <li><strong>Modalidades:</strong> {modalidades.join(" + ")}</li>
        <li><strong>Localização:</strong> {[doctor.bairro, doctor.cidade].filter(Boolean).join(", ") || doctor.localizacao || "Não informada"}</li>
        <li><strong>Clínicas:</strong> {clinicas.map((c) => c.nome).filter(Boolean).join(", ") || (doctorModalities(doctor).includes(ONLINE) ? "Atendimento remoto" : "Não informada")}</li>
        {doctor.formacao && <li><strong>Formação (cadastrada):</strong> {list(doctor.formacao).join(", ")}</li>}
        {doctor.experiencia && <li><strong>Experiência (demonstrativa):</strong> {doctor.experiencia}</li>}
        {(doctor.valorConsulta != null || doctor.precoConsulta != null) && (
          <li><strong>Valor (demonstrativo):</strong> {doctor.valorConsulta ?? doctor.precoConsulta}</li>
        )}
        {Array.isArray(doctor.convenios) && doctor.convenios.length > 0 && (
          <li><strong>Convênios (demonstrativos):</strong> {doctor.convenios.join(", ")}</li>
        )}
        {(doctor.avaliacaoDemonstrativa != null || doctor.avaliacao?.nota != null) && (
          <li><strong>Avaliação (fictícia, não verificada):</strong> {doctor.avaliacaoDemonstrativa ?? doctor.avaliacao?.nota}</li>
        )}
        {doctorModalities(doctor).includes(ONLINE) && (
          <li><strong>Atendimento online:</strong> disponível quando cadastrado</li>
        )}
        {doctorModalities(doctor).includes(PRESENCIAL) && (
          <li><strong>Atendimento presencial:</strong> {clinicas.map((c) => c.nome).filter(Boolean).join(", ") || "clínica/consultório"}</li>
        )}
      </ul>

      {Array.isArray(availability) && availability.length > 0 && (
        <>
          <h3>Disponibilidade</h3>
          <ul>
            {availability.slice(0, 8).map((slot, i) => (
              <li key={i}>
                {slot.hora} {slot.modalidade ? `· ${modalityLabel(slot.modalidade)}` : ""}
                {slot.clinicaNome ? ` · ${slot.clinicaNome}` : ""}
              </li>
            ))}
          </ul>
        </>
      )}

      <Button disabled={typeof onBook !== "function"} onClick={() => onBook?.(doctor)} type="button">
        Iniciar agendamento demonstrativo
      </Button>
    </section>
  );
}
