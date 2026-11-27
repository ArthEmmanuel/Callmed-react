import { apiRequest } from "../api.js";

export async function findProfessionals({ patientId, need, symptoms }) {
  return apiRequest("/matchmaking", {
    method: "POST",
    body: JSON.stringify({
      pacienteId: patientId,
      paciente_id: patientId,
      necessidade: need,
      sintomas: symptoms,
    }),
  });
}
