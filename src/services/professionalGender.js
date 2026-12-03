const GENDER_ALIASES = new Map([
  ["feminino", "feminino"],
  ["masculino", "masculino"],
]);

export function normalizeProfessionalGender(value) {
  if (value == null || value === "") return null;
  if (typeof value !== "string") {
    throw new TypeError("A preferência de gênero deve ser um texto.");
  }
  const normalized = value
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (normalized === "sem_preferencia" || normalized === "sem preferencia") {
    return null;
  }
  const gender = GENDER_ALIASES.get(normalized);
  if (!gender) {
    throw new TypeError("A preferência de gênero não é reconhecida.");
  }
  return gender;
}
