import { apiRequest } from "../api.js";

async function requireList(path, resource) {
  const result = await apiRequest(path);
  if (!Array.isArray(result)) {
    throw new Error(`A API retornou uma lista inválida de ${resource}.`);
  }
  return result;
}

export async function loadAdminData() {
  const [users, patients, doctors, clinics, specialties, appointments] =
    await Promise.all([
      requireList("/usuarios", "usuários"),
      requireList("/pacientes", "pacientes"),
      requireList("/medicos", "médicos"),
      requireList("/clinicas", "clínicas"),
      requireList("/especialidades", "especialidades"),
      requireList("/agendamentos", "agendamentos"),
    ]);

  return { users, patients, doctors, clinics, specialties, appointments };
}

export async function saveAdminRecord(resource, values, record) {
  const methods = {
    patients: { path: "/pacientes", update: "PUT" },
    doctors: { path: "/medicos", update: "PUT" },
    clinics: { path: "/clinicas", update: "PUT" },
    specialties: { path: "/especialidades", update: "PUT" },
    appointments: { path: "/agendamentos", update: "PUT" },
  };

  if (resource === "users") {
    if (record) {
      const path =
        record.tipoClinica === "admin"
          ? `/administradores/${encodeURIComponent(record.id)}`
          : `/usuarios/${encodeURIComponent(record.id)}`;
      return apiRequest(path, {
        method: "PUT",
        body: JSON.stringify(values),
      });
    }

    if (values.tipo === "admin") {
      const result = await apiRequest("/administradores", {
        method: "POST",
        body: JSON.stringify(values),
      });
      return result.administrador;
    }

    return apiRequest("/usuarios", {
      method: "POST",
      body: JSON.stringify(values),
    });
  }

  const config = methods[resource];
  if (!config) throw new Error("Tipo de cadastro administrativo inválido.");
  const path = record
    ? `${config.path}/${encodeURIComponent(record.id)}`
    : config.path;
  return apiRequest(path, {
    method: record ? config.update : "POST",
    body: JSON.stringify(values),
  });
}

export function deleteAdminRecord(resource, record) {
  const paths = {
    patients: `/pacientes/${encodeURIComponent(record.id)}`,
    doctors: `/medicos/${encodeURIComponent(record.id)}`,
    clinics: `/clinicas/${encodeURIComponent(record.id)}`,
    specialties: `/especialidades/${encodeURIComponent(record.id)}`,
    appointments: `/agendamentos/${encodeURIComponent(record.id)}`,
  };
  const path = paths[resource];
  if (!path) {
    throw new Error("Este tipo de cadastro não permite exclusão nesta tela.");
  }
  return apiRequest(path, { method: "DELETE" });
}
