export function toISO(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function shiftSelectedDate(date, mode, direction) {
  const next = new Date(date);
  if (mode === "month") next.setMonth(next.getMonth() + direction);
  else if (mode === "week") next.setDate(next.getDate() + direction * 7);
  else next.setDate(next.getDate() + direction);
  return next;
}
