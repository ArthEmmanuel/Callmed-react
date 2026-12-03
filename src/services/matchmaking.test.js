import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildMatchmakingPayload } from "./matchmakingPayload.js";

describe("matchmaking request gender filter", () => {
  it("serializes a canonical strict gender filter and preserves other criteria", () => {
    const requestBody = buildMatchmakingPayload({
      patientId: 7,
      specialty: "Cardiologia",
      modality: "online",
      genderPreference: " FEMININO ",
      page: 1,
    });

    assert.equal(requestBody.generoProfissional, "feminino");
    assert.equal("generoObrigatorio" in requestBody, false);
    assert.equal(requestBody.especialidade, "Cardiologia");
    assert.equal(requestBody.modalidade, "ONLINE");
    assert.equal(requestBody.pagina, 1);
  });

  it("does not send a gender filter when none is selected", () => {
    const requestBody = buildMatchmakingPayload({
      patientId: 7,
      genderPreference: "",
    });

    assert.equal("generoProfissional" in requestBody, false);
  });

  it("rejects unknown gender filters before a request can be sent", () => {
    assert.throws(
      () =>
        buildMatchmakingPayload({
          patientId: 7,
          genderPreference: "indefinido",
        }),
      /preferência de gênero não é reconhecida/i,
    );
  });
});
