import { useMemo, useState } from "react";
import AdminFormDialog from "./AdminFormDialog.jsx";
import Button from "../ui/Button.jsx";
import Feedback from "../ui/Feedback.jsx";
import { popCallMedOverlay } from "../../utils/browserHistory.js";

function searchableValues(record) {
  return Object.values(record)
    .map((value) =>
      typeof value === "object" && value !== null
        ? JSON.stringify(value)
        : String(value ?? ""),
    )
    .join(" ")
    .toLocaleLowerCase("pt-BR");
}

export default function AdminResourcePanel({
  resource,
  config,
  records,
  loading,
  onSave,
  onDelete,
}) {
  const dialogHistoryId = `admin-form-${resource}`;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [dialogRecord, setDialogRecord] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function closeDialog() {
    setDialogOpen(false);
    popCallMedOverlay(dialogHistoryId);
  }

  const visibleRecords = useMemo(() => {
    const search = query.trim().toLocaleLowerCase("pt-BR");
    return records.filter((record) => {
      const matchesQuery = !search || searchableValues(record).includes(search);
      const matchesFilter =
        !filter || String(record[config.filterField] || "") === filter;
      return matchesQuery && matchesFilter;
    });
  }, [records, query, filter, config.filterField]);

  function openCreate() {
    setError("");
    setNotice("");
    setDialogRecord(null);
    setDialogOpen(true);
  }

  function openEdit(record) {
    setError("");
    setNotice("");
    setDialogRecord(record);
    setDialogOpen(true);
  }

  async function handleSave(values) {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await onSave(resource, values, dialogRecord);
      closeDialog();
      setNotice("Alterações salvas no backend.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(record) {
    const label = record.nome || record.medicoNome || record.email || `ID ${record.id}`;
    if (!window.confirm(`Excluir “${label}”? Esta ação não pode ser desfeita.`)) {
      return;
    }
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await onDelete(resource, record);
      setNotice("Registro excluído.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel admin-resource-panel">
      <div className="admin-resource-heading">
        <div>
          <p className="eyebrow">GERENCIAMENTO</p>
          <h2>{config.title}</h2>
          <p>{config.description}</p>
        </div>
        <Button onClick={openCreate} type="button">
          + Novo registro
        </Button>
      </div>

      <Feedback kind="error">{error}</Feedback>
      <Feedback>{notice}</Feedback>

      <div className="admin-filters">
        <label>
          Pesquisar
          <input
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`Buscar em ${config.title.toLocaleLowerCase("pt-BR")}...`}
            type="search"
            value={query}
          />
        </label>
        {config.filterField && config.filterOptions?.length > 0 && (
          <label>
            Filtrar por {config.filterField === "tipo" ? "perfil" : config.filterField}
            <select
              onChange={(event) => setFilter(event.target.value)}
              value={filter}
            >
              <option value="">Todos</option>
              {config.filterOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {loading ? (
        <div aria-live="polite" className="loading-inline">
          Carregando dados reais da API...
        </div>
      ) : visibleRecords.length === 0 ? (
        <div className="empty-state">
          <span aria-hidden="true">⌕</span>
          <p>
            {records.length
              ? "Nenhum registro corresponde aos filtros."
              : "Ainda não há registros nesta seção."}
          </p>
        </div>
      ) : (
        <div
          aria-label={`Tabela de ${config.title.toLocaleLowerCase("pt-BR")}`}
          className="admin-table-wrap"
          role="region"
          tabIndex={0}
        >
          <table className="admin-table">
            <thead>
              <tr>
                {config.columns.map((column) => (
                  <th key={column.key} scope="col">
                    {column.label}
                  </th>
                ))}
                <th scope="col">Ações</th>
              </tr>
            </thead>
            <tbody>
              {visibleRecords.map((record) => (
                <tr key={record.id}>
                  {config.columns.map((column) => (
                    <td data-label={column.label} key={column.key}>
                      {column.render ? (
                        column.render(record)
                      ) : column.key === "status" && record[column.key] ? (
                        <span className="status-pill">{record[column.key]}</span>
                      ) : (
                        record[column.key] || "—"
                      )}
                    </td>
                  ))}
                  <td className="admin-actions" data-label="Ações">
                    <Button
                      onClick={() => openEdit(record)}
                      type="button"
                      variant="quiet-light"
                    >
                      Editar
                    </Button>
                    {config.canDelete && (
                      <Button
                        disabled={busy}
                        onClick={() => handleDelete(record)}
                        type="button"
                        variant="danger"
                      >
                        Excluir
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="admin-record-count">
        {visibleRecords.length} de {records.length} registros
      </p>

      {dialogOpen && (
        <AdminFormDialog
          busy={busy}
          error={error}
          fields={config.fields}
          onClose={() => {
            if (!busy) closeDialog();
          }}
          onSave={handleSave}
          overlayId={dialogHistoryId}
          record={dialogRecord}
          title={dialogRecord ? `Editar ${config.title}` : `Novo ${config.title}`}
        />
      )}
    </section>
  );
}
