import { apiRequest } from "../api.js";

async function getList(path, resource) {
  const result = await apiRequest(path);
  if (!Array.isArray(result)) {
    throw new Error(`A API retornou uma lista inválida de ${resource}.`);
  }
  return result;
}

export function getDoctors() {
  return getList("/medicos", "médicos");
}

export function getClinics() {
  return getList("/clinicas", "clínicas");
}

export function getSpecialties() {
  return getList("/especialidades", "especialidades");
}

export function getPublicSpecialties() {
  return getList("/catalogo/especialidades", "especialidades");
}

export function updateProfile(userId, payload) {
  return apiRequest(`/perfil/${encodeURIComponent(userId)}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function updateDoctorRecord(doctorId, payload) {
  return apiRequest(`/medicos/${encodeURIComponent(doctorId)}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function getProfessionalProfile() {
  return apiRequest("/profissional/perfil");
}

export function updateProfessionalProfile(payload) {
  return apiRequest("/profissional/perfil", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function requestProfessionalValidation(payload) {
  return apiRequest("/profissional/perfil/solicitacao-validacao", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
