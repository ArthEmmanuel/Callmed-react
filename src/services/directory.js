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
