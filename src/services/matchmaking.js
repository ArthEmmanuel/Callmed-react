import { apiRequest } from "../api.js";

export async function findProfessionals({
  patientId,
  need,
  symptoms,
  triageId,
  specialty,
}) {
  const payload = {
    necessidade: need,
    sintomas: symptoms,
  };
  if (triageId) {
    payload.triagemId = triageId;
  } else {
    payload.pacienteId = patientId;
    payload.paciente_id = patientId;
  }
  if (specialty) payload.especialidade = specialty;

  return apiRequest("/matchmaking", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
