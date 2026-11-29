import test from "node:test";
import assert from "node:assert/strict";
import { userRole } from "./user.js";
import {
  DEFAULT_ACCESSIBILITY_PREFERENCES,
  normalizeAccessibilityPreferences,
} from "./accessibility.js";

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

test("prefers the canonical role returned by the authenticated backend", () => {
  assert.equal(userRole({ papel: "medico", tipo: "clinica" }), "medico");
  assert.equal(userRole({ papel: "admin", tipo: "paciente" }), "admin");
  assert.equal(userRole({ papel: "médico" }), "medico");
  assert.equal(userRole({ papel: "unknown", tipo: "clinica" }), null);
});

test("normalizes unsupported accessibility preferences to safe defaults", () => {
  assert.deepEqual(
    normalizeAccessibilityPreferences({
      fontSize: "huge",
      lineSpacing: "wide",
      theme: "dark",
      contrast: "high",
      colorPalette: "colorblind",
      reduceMotion: true,
      underlineLinks: true,
      readableFont: true,
    }),
    {
      ...DEFAULT_ACCESSIBILITY_PREFERENCES,
      lineSpacing: "wide",
      theme: "dark",
      contrast: "high",
      colorPalette: "colorblind",
      reduceMotion: true,
      underlineLinks: true,
      readableFont: true,
    },
  );
});
