import test from "node:test";
import assert from "node:assert/strict";
import { normalizeSelectValue } from "./formValues.js";

test("normalizes select values case-insensitively to declared options", () => {
  const field = {
    type: "select",
    options: [
      { value: "agendado", label: "Agendado" },
      { value: "confirmado", label: "Confirmado" },
    ],
  };
  assert.equal(normalizeSelectValue(field, "Confirmado"), "confirmado");
  assert.equal(normalizeSelectValue(field, "AGENDADO"), "agendado");
});

test("keeps values for non-select fields and unknown options", () => {
  assert.equal(normalizeSelectValue({ type: "text" }, "Confirmado"), "Confirmado");
  const field = {
    type: "select",
    options: [{ value: "ativo", label: "Ativo" }],
  };
  assert.equal(normalizeSelectValue(field, "inativo"), "inativo");
  assert.equal(normalizeSelectValue(field, null), "");
});
