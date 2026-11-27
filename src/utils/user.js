export function userRole(user) {
  const type = String(user?.tipo || "").trim().toLowerCase();
  const clinicType = String(user?.tipoClinica || "").trim().toLowerCase();
  if (type === "paciente") return "paciente";
  if (type === "admin" || clinicType === "admin") return "admin";
  return "medico";
}

export function roleLabel(role) {
  if (role === "paciente") return "Paciente";
  if (role === "admin") return "Administrador";
  return "Profissional de saúde";
}
