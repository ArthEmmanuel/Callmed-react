import test from "node:test";
import assert from "node:assert/strict";
import { userRole } from "./user.js";

test("recognizes canonical and legacy administrator records before other roles", () => {
  assert.equal(userRole({ tipo: "admin" }), "admin");
  assert.equal(userRole({ tipo: "clinica", tipoClinica: "admin" }), "admin");
  assert.equal(userRole({ tipo: "paciente", tipoClinica: "admin" }), "admin");
});

test("recognizes patient and professional records without defaulting unknown roles", () => {
  assert.equal(userRole({ tipo: "paciente" }), "paciente");
  assert.equal(userRole({ tipo: "clinica", tipoClinica: "medico" }), "medico");
  assert.equal(userRole({ tipo: "medico" }), "medico");
  assert.equal(userRole({ tipo: "clinica" }), null);
  assert.equal(userRole(null), null);
});
