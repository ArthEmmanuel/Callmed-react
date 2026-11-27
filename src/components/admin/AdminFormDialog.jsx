import { useEffect, useRef, useState } from "react";
import Button from "../ui/Button.jsx";
import Feedback from "../ui/Feedback.jsx";

function getInitialValues(fields, record) {
  return fields.reduce((values, field) => {
    if (record && Object.prototype.hasOwnProperty.call(record, field.name)) {
      const value = record[field.name];
      values[field.name] =
        field.type === "date" && typeof value === "string"
          ? value.slice(0, 10)
          : value == null
            ? ""
            : String(value);
    } else {
      values[field.name] = field.defaultValue || "";
    }
    return values;
  }, {});
}

export default function AdminFormDialog({
  title,
  fields,
  record,
  busy,
  error,
  onClose,
  onSave,
}) {
  const [values, setValues] = useState(() => getInitialValues(fields, record));
  const dialogRef = useRef(null);
  const handlersRef = useRef({ busy, onClose });
  handlersRef.current = { busy, onClose };

  useEffect(() => {
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog
      ?.querySelector(
        'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])',
      )
      ?.focus();

    function handleKeyDown(event) {
      if (event.key === "Escape" && !handlersRef.current.busy) {
        event.preventDefault();
        handlersRef.current.onClose();
        return;
      }
      if (event.key !== "Tab" || !dialog) return;

      const focusable = [
        ...dialog.querySelectorAll(
          'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])',
        ),
      ];
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, []);

  function updateField(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  function visible(field) {
    return !field.showWhen || field.showWhen(values, record);
  }

  function submit(event) {
    event.preventDefault();
    const payload = {};
    for (const field of fields.filter(visible)) {
      if (field.type === "readOnly") continue;
      const value = values[field.name];
      if (field.type === "password" && record && !value) continue;
      if (value !== "") payload[field.name] = value;
    }
    onSave(payload);
  }

  return (
    <div
      className="admin-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
      role="presentation"
    >
      <form
        aria-labelledby="admin-form-title"
        aria-modal="true"
        className="admin-dialog"
        onSubmit={submit}
        ref={dialogRef}
        role="dialog"
      >
        <div className="admin-dialog-heading">
          <div>
            <p className="eyebrow">PAINEL ADMINISTRATIVO</p>
            <h2 id="admin-form-title">{title}</h2>
          </div>
          <button
            aria-label="Fechar formulário"
            className="admin-dialog-close"
            disabled={busy}
            onClick={onClose}
            type="button"
          >
            ×
          </button>
        </div>

        <Feedback kind="error">{error}</Feedback>

        <div className="admin-form-grid">
          {fields.filter(visible).map((field) => (
            <label
              className={field.type === "textarea" ? "wide-field" : ""}
              key={field.name}
            >
              {field.label}
              {field.type === "readOnly" ? (
                <span className="read-only-value">
                  {field.displayValue?.(values, record) || ""}
                </span>
              ) : field.type === "select" ? (
                <select
                  autoFocus={field.name === fields.find(visible)?.name}
                  name={field.name}
                  onChange={updateField}
                  required={field.required || (field.requiredOnCreate && !record)}
                  value={values[field.name] || ""}
                >
                  <option value="">Selecione</option>
                  {(field.options || []).map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : field.type === "textarea" ? (
                <textarea
                  autoFocus={field.name === fields.find(visible)?.name}
                  name={field.name}
                  onChange={updateField}
                  required={field.required || (field.requiredOnCreate && !record)}
                  rows={3}
                  value={values[field.name] || ""}
                />
              ) : (
                <input
                  autoComplete="off"
                  autoFocus={field.name === fields.find(visible)?.name}
                  minLength={field.minLength}
                  name={field.name}
                  onChange={updateField}
                  required={field.required || (field.requiredOnCreate && !record)}
                  type={field.type || "text"}
                  value={values[field.name] || ""}
                />
              )}
              {field.help && <small>{field.help}</small>}
            </label>
          ))}
        </div>

        <div className="admin-dialog-actions">
          <Button onClick={onClose} type="button" variant="quiet-light">
            Cancelar
          </Button>
          <Button disabled={busy} type="submit">
            {busy ? "Salvando..." : "Salvar"}
          </Button>
        </div>
      </form>
    </div>
  );
}
