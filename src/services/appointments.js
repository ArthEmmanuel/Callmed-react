import { apiRequest } from "../api.js";

export async function getAppointments() {
  const records = await apiRequest("/agendamentos");
  return Array.isArray(records) ? records : [];
}

export async function createAppointment({
  patientId,
  doctorId,
  date,
  hour,
}) {
  const query = new URLSearchParams({ data: date, hora: hour });
  const availability = await apiRequest(
    `/medicos/${encodeURIComponent(doctorId)}/disponibilidade?${query}`,
  );
  const slot = availability?.horarios?.find((item) => item.hora === hour);
  if (!slot?.disponivel) {
    throw new Error("Esse horário acabou de ficar indisponível. Escolha outro.");
  }

  return apiRequest("/agendamentos", {
    method: "POST",
    body: JSON.stringify({
      pacienteId: patientId,
      medicoId: doctorId,
      data: date,
      hora: hour,
    }),
  });
}
