import { useEffect, useRef, useState } from "react";
import Button from "../ui/Button.jsx";
import Feedback from "../ui/Feedback.jsx";
import { pushCallMedOverlay } from "../../utils/browserHistory.js";
import { normalizeSelectValue } from "./formValues.js";

function getInitialValues(fields, record) {
  return fields.reduce((values, field) => {
    if (record && Object.prototype.hasOwnProperty.call(record, field.name)) {
      const value = record[field.name];
      const text =
        field.type === "json" && value && typeof value === "object"
          ? JSON.stringify(value, null, 2)
          : field.type === "date" && typeof value === "string"
          ? value.slice(0, 10)
          : value == null
            ? ""
            : String(value);
      values[field.name] = normalizeSelectValue(field, text);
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
  overlayId,
  onClose,
  onSave,
}) {
  const initialValuesRef = useRef(getInitialValues(fields, record));
  const [values, setValues] = useState(initialValuesRef.current);
  const [parseError, setParseError] = useState("");
  const dialogRef = useRef(null);
  const uniqueOverlayId = overlayId;
  const handlersRef = useRef({ busy, onClose, uniqueOverlayId, values });
  handlersRef.current = { busy, onClose, uniqueOverlayId, values };
  const dirtyRef = useRef(false);
  const closingRef = useRef(false);
  dirtyRef.current =
    JSON.stringify(values) !== JSON.stringify(initialValuesRef.current);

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
        requestClose();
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

  useEffect(() => {
    pushCallMedOverlay(uniqueOverlayId);

    function handlePopState(event) {
      if (closingRef.current) {
        closingRef.current = false;
        return;
      }
      const currentEntry = event.state?.callmedNavigation;
      if (
        currentEntry?.kind === "overlay" &&
        currentEntry.overlayId === handlersRef.current.uniqueOverlayId
      ) {
        return;
      }
      if (handlersRef.current.busy) {
        window.history.forward();
        return;
      }
      if (
        dirtyRef.current &&
        !window.confirm("Há alterações não salvas. Deseja descartá-las?")
      ) {
        window.history.forward();
        return;
      }
      handlersRef.current.onClose();
    }

    function warnBeforeUnload(event) {
      if (!dirtyRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("popstate", handlePopState);
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => {
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("beforeunload", warnBeforeUnload);
    };
  }, [uniqueOverlayId]);

  function requestClose() {
    if (handlersRef.current.busy) return;
    if (
      dirtyRef.current &&
      !window.confirm("Há alterações não salvas. Deseja descartá-las?")
    ) {
      return;
    }
    closingRef.current = true;
    handlersRef.current.onClose();
  }

  function updateField(event) {
    setParseError("");
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  function visible(field) {
    return !field.showWhen || field.showWhen(values, record);
  }

  function submit(event) {
    event.preventDefault();
    setParseError("");
    const payload = {};
    for (const field of fields.filter(visible)) {
      if (field.type === "readOnly") continue;
      const value = values[field.name];
      if (field.type === "password" && record && !value) continue;
      if (value !== "") {
        if (field.name === "crmValidado") {
          payload[field.name] = value === "true";
        } else if (field.type === "json") {
          try {
            payload[field.name] = JSON.parse(value);
          } catch {
            setParseError(`${field.label} precisa conter um JSON válido.`);
            return;
          }
        } else {
          payload[field.name] = value;
        }
      }
    }
    onSave(payload);
  }

  return (
    <div
      className="admin-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose();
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
            onClick={requestClose}
            type="button"
          >
            ×
          </button>
        </div>

        <Feedback kind="error">{error}</Feedback>
        <Feedback kind="error">{parseError}</Feedback>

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
              ) : field.type === "textarea" || field.type === "json" ? (
                <textarea
                  autoFocus={field.name === fields.find(visible)?.name}
                  name={field.name}
                  onChange={updateField}
                  required={field.required || (field.requiredOnCreate && !record)}
                  rows={field.type === "json" ? 9 : 3}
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
          <Button onClick={requestClose} type="button" variant="quiet-light">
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
