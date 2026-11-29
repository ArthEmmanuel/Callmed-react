export function userRole(user) {
  const normalize = (value) =>
    String(value || "")
      .trim()
      .toLocaleLowerCase("pt-BR")
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "");
  const canonicalRole = normalize(user?.papel);
  if (["admin", "paciente", "medico"].includes(canonicalRole)) {
    return canonicalRole;
  }

  const type = normalize(user?.tipo);
  const clinicType = normalize(user?.tipoClinica);
  if (type === "admin" || clinicType === "admin") return "admin";
  if (type === "paciente") return "paciente";
  if (type === "medico") return "medico";
  if (type === "clinica" && clinicType === "medico") {
    return "medico";
  }
  return null;
}

export function roleLabel(role) {
  if (role === "paciente") return "Paciente";
  if (role === "admin") return "Administrador";
  return "Profissional de saúde";
}
