export function normalizeSelectValue(field, value) {
  if (field.type !== "select" || !Array.isArray(field.options)) return value;
  const text = String(value ?? "");
  const match = field.options.find(
    (option) => String(option.value).toLowerCase() === text.toLowerCase(),
  );
  return match ? String(match.value) : text;
}
