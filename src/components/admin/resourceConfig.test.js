import test from "node:test";
import assert from "node:assert/strict";
import { getAdminResourceConfig } from "./resourceConfig.js";

function config() {
  return getAdminResourceConfig("appointments", {
    patients: [],
    doctors: [],
    specialties: [],
    appointments: [
      { status: "Confirmado" },
      { status: "reagendado" },
    ],
  });
}

test("appointment editor preserves every supported status", () => {
  const field = config().fields.find((item) => item.name === "status");
  const values = field.options.map((option) => option.value);
  for (const status of [
    "agendado",
    "confirmado",
    "concluido",
    "cancelado",
    "pendente_confirmacao",
    "recusado",
    "reagendado",
  ]) {
    assert.ok(values.includes(status), `status ausente: ${status}`);
  }
  assert.equal(field.defaultValue, "agendado");
});

test("appointment status filter does not duplicate case variants", () => {
  const values = config().filterOptions.map((option) => option.value);
  assert.equal(new Set(values.map((value) => value.toLowerCase())).size, values.length);
  assert.ok(values.includes("reagendado"));
});

test("appointment status column uses friendly labels", () => {
  const column = config().columns.find((item) => item.key === "status");
  assert.equal(column.render({ status: "pendente_confirmacao" }), "Solicitação pendente");
  assert.equal(column.render({ status: "Confirmado" }), "Confirmado");
  assert.equal(column.render({}), "—");
});
