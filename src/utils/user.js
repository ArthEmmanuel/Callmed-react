export function userRole(user) {
  const type = String(user?.tipo || "").trim().toLowerCase();
  const clinicType = String(user?.tipoClinica || "").trim().toLowerCase();
  if (type === "admin" || clinicType === "admin") return "admin";
  if (type === "paciente") return "paciente";
  if (type === "medico" || type === "médico") return "medico";
  if (
    type === "clinica" &&
    (clinicType === "medico" || clinicType === "médico")
  ) {
    return "medico";
  }
  return null;
}

export function roleLabel(role) {
  if (role === "paciente") return "Paciente";
  if (role === "admin") return "Administrador";
  return "Profissional de saúde";
}
