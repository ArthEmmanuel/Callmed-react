import { apiRequest } from "../api.js";
import { normalizeModality } from "../utils/modality.js";

export async function findProfessionals({
  patientId,
  need,
  triageId,
  specialty,
  mode,
  doctorName,
  clinic,
  clinicId,
  location,
  modality,
  period,
  date,
  hour,
  neighborhood,
  latitude,
  longitude,
  radiusKm,
  genderPreference,
  genderMandatory = false,
  page = 1,
  pageSize = 10,
  sortBy = "relevance",
}) {
  const payload = { modo: mode };
  if (need) payload.texto = need;
  if (triageId) {
    payload.triagemId = triageId;
  } else {
    payload.pacienteId = patientId;
  }
  if (specialty) payload.especialidade = specialty;
  if (doctorName) payload.medico = doctorName;
  if (clinic) payload.clinica = clinic;
  if (clinicId) payload.clinicaId = clinicId;
  if (location) payload.localizacao = location;
  const canonicalModality = normalizeModality(modality);
  if (canonicalModality) payload.modalidade = canonicalModality;
  if (period) payload.periodo = period;
  if (date) payload.data = date;
  if (hour) payload.hora = hour;
  if (neighborhood) payload.bairro = neighborhood;
  if (latitude != null) payload.latitude = latitude;
  if (longitude != null) payload.longitude = longitude;
  if (radiusKm) payload.raioKm = radiusKm;
  if (genderPreference) payload.generoProfissional = genderPreference;
  payload.generoObrigatorio = genderMandatory;
  payload.pagina = page;
  payload.porPagina = pageSize;
  payload.ordenacao = sortBy;

  return apiRequest("/matchmaking", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
