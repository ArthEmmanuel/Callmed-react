import { useCallback, useEffect, useRef, useState } from "react";
import {
  getProfessionalPatientDetail,
  getProfessionalPatients,
} from "../../services/appointments.js";
import { formatDate } from "../../utils/date.js";
import Button from "../ui/Button.jsx";
import Feedback from "../ui/Feedback.jsx";

function dateLabel(value) {
  if (!value) return "Não há atendimento registrado";
  return formatDate(value);
}

function relationshipLabel(patient) {
  if (patient?.estadoVinculo === "em_acompanhamento" || patient?.proximaConsulta) {
    return "Em acompanhamento";
  }
  if (patient?.estadoVinculo === "atendimento_concluido") {
    return "Atendimento concluído";
  }
  return "Vínculo por atendimento";
}

export default function ProfessionalPatientsPanel({ onOpenAppointment }) {
  const [patients, setPatients] = useState([]);
  const [pagination, setPagination] = useState({ pagina: 1, total: 0, totalPaginas: 0 });
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [filtro, setFiltro] = useState("todos");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const requestIdRef = useRef(0);

  const load = useCallback(async (nextPage, query, nextFiltro, start, end) => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError("");
    try {
      const result = await getProfessionalPatients({
        page: nextPage,
        pageSize: 20,
        search: query,
        filtro: nextFiltro,
        dateFrom: start,
        dateTo: end,
      });
      if (requestId !== requestIdRef.current) return;
      setPatients(Array.isArray(result?.pacientes) ? result.pacientes : []);
      setPagination(result?.paginacao || { pagina: nextPage, total: 0, totalPaginas: 0 });
    } catch (requestError) {
      if (requestId === requestIdRef.current) {
        setError(requestError.message || "Não foi possível carregar seus pacientes vinculados.");
        setPatients([]);
      }
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(page, appliedSearch, filtro, dateFrom, dateTo);
    return () => { requestIdRef.current += 1; };
  }, [appliedSearch, dateFrom, dateTo, filtro, load, page]);

  function submitSearch(event) {
    event.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
  }

  async function openPatientDetail(patient) {
    if (!patient?.id) return;
    setDetailLoading(true);
    setDetailError("");
    try {
      const detail = await getProfessionalPatientDetail(patient.id);
      setSelectedDetail(detail);
    } catch (requestError) {
      setDetailError(requestError.message || "Não foi possível carregar os detalhes do vínculo.");
    } finally {
      setDetailLoading(false);
    }
  }

  return (
    <section className="panel professional-patients-panel">
      <div className="section-heading">
        <div>
          <p className="eyebrow">VÍNCULO POR ATENDIMENTO</p>
          <h2>Pacientes vinculados</h2>
          <p>
            Consulte exclusivamente pessoas com atendimentos vinculados à sua agenda e seus registros autorizados.
          </p>
        </div>
        <span className="professional-count-badge">{loading ? "…" : pagination.total}</span>
      </div>

      <div className="agenda-quick-filters" role="group" aria-label="Filtro de pacientes">
        {[
          ["todos", "Todos vinculados"],
          ["proximas", "Com próximas consultas"],
          ["historico", "Com histórico"],
        ].map(([value, label]) => (
          <button
            aria-pressed={filtro === value}
            className={filtro === value ? "active" : ""}
            key={value}
            onClick={() => {
              setPage(1);
              setFiltro(value);
            }}
            type="button"
          >
            {label}
          </button>
        ))}
      </div>

      <form className="professional-search professional-patients-filters" onSubmit={submitSearch}>
        <label>
          Pesquisar paciente
          <input
            autoComplete="off"
            onChange={(event) => {
              setSearchInput(event.target.value);
              if (!event.target.value.trim() && appliedSearch) {
                setPage(1);
                setAppliedSearch("");
              }
            }}
            placeholder="Nome do paciente"
            type="search"
            value={searchInput}
          />
        </label>
        <label>
          De
          <input
            onChange={(event) => {
              setPage(1);
              setDateFrom(event.target.value);
            }}
            type="date"
            value={dateFrom}
          />
        </label>
        <label>
          Até
          <input
            min={dateFrom}
            onChange={(event) => {
              setPage(1);
              setDateTo(event.target.value);
            }}
            type="date"
            value={dateTo}
          />
        </label>
        <Button disabled={loading} type="submit">Pesquisar</Button>
        {(appliedSearch || dateFrom || dateTo || filtro !== "todos") && (
          <Button
            disabled={loading}
            onClick={() => {
              setSearchInput("");
              setAppliedSearch("");
              setDateFrom("");
              setDateTo("");
              setFiltro("todos");
              setPage(1);
            }}
            type="button"
            variant="quiet-light"
          >
            Limpar
          </Button>
        )}
      </form>

      <Feedback kind="error">{error || detailError}</Feedback>
      {loading ? (
        <div aria-live="polite" className="loading-inline">Carregando pacientes vinculados...</div>
      ) : patients.length ? (
        <div className="professional-patient-list">
          {patients.map((patient) => (
            <article className="professional-patient-card" key={patient.id}>
              <div className="professional-patient-avatar" aria-hidden="true">
                {(patient.nome || "P").trim().charAt(0).toLocaleUpperCase("pt-BR")}
              </div>
              <div className="professional-patient-copy">
                <h3>{patient.nome || "Paciente"}</h3>
                <span>Identificador {patient.id} · {patient.consultasTotal} atendimento(s)</span>
                <span>
                  Próxima consulta:{" "}
                  {patient.proximaConsulta
                    ? `${dateLabel(patient.proximaConsulta.data)} às ${patient.proximaConsulta.hora}`
                    : "não agendada"}
                </span>
                <span>
                  Último atendimento:{" "}
                  {patient.ultimoAtendimento
                    ? `${dateLabel(patient.ultimoAtendimento.data)} às ${patient.ultimoAtendimento.hora}`
                    : "não registrado"}
                </span>
              </div>
              <div className="professional-patient-actions">
                <span className="professional-link-badge">{relationshipLabel(patient)}</span>
                <Button
                  disabled={detailLoading}
                  onClick={() => openPatientDetail(patient)}
                  type="button"
                  variant="quiet-light"
                >
                  Ver atendimentos
                </Button>
              </div>
            </article>
          ))}
        </div>
      ) : error ? null : (
        <div className="empty-state">
          {appliedSearch || dateFrom || dateTo || filtro !== "todos"
            ? "Nenhum paciente vinculado corresponde aos filtros aplicados."
            : "Seus pacientes aparecerão aqui após um atendimento registrado."}
        </div>
      )}

      {pagination.totalPaginas > 1 && (
        <div className="professional-pagination" aria-label="Paginação de pacientes">
          <Button
            disabled={loading || page <= 1}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            type="button"
            variant="quiet-light"
          >
            Anterior
          </Button>
          <span>Página {pagination.pagina} de {pagination.totalPaginas}</span>
          <Button
            disabled={loading || page >= pagination.totalPaginas}
            onClick={() => setPage((current) => Math.min(pagination.totalPaginas, current + 1))}
            type="button"
            variant="quiet-light"
          >
            Próxima
          </Button>
        </div>
      )}

      {selectedDetail?.paciente && (
        <aside className="agenda-event-detail professional-patient-detail" aria-label="Perfil autorizado do paciente">
          <div className="agenda-detail-heading">
            <h3>{selectedDetail.paciente.nome}</h3>
            <Button onClick={() => setSelectedDetail(null)} type="button" variant="quiet-light">
              Fechar
            </Button>
          </div>
          <p>
            <strong>Identificador:</strong> {selectedDetail.paciente.id} ·{" "}
            {relationshipLabel(selectedDetail.paciente)}
          </p>
          <p>
            <strong>Total de atendimentos com você:</strong> {selectedDetail.paciente.consultasTotal}
          </p>
          <p className="medical-note">
            Exibição restrita a dados necessários ao acompanhamento de consultas vinculadas ao seu perfil.
          </p>
          <div className="professional-patient-history">
            <strong>Atendimentos vinculados</strong>
            {(selectedDetail.consultas || []).map((item) => (
              <div className="professional-patient-history-item" key={item.id}>
                <div>
                  <strong>{formatDate(item.data)} às {item.hora}</strong>
                  <span>{item.modalidade} · {item.status}{item.clinicaNome ? ` · ${item.clinicaNome}` : ""}</span>
                  {item.observacoes && <small>Obs.: {item.observacoes}</small>}
                  {item.resumoTriagem?.queixaPrincipal && (
                    <small>Motivo informado: {item.resumoTriagem.queixaPrincipal}</small>
                  )}
                </div>
                {onOpenAppointment && (
                  <Button
                    onClick={() => onOpenAppointment({ ...item, pacienteNome: selectedDetail.paciente.nome })}
                    type="button"
                    variant="quiet-light"
                  >
                    Abrir
                  </Button>
                )}
              </div>
            ))}
          </div>
        </aside>
      )}
    </section>
  );
}
