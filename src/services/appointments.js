import { apiRequest } from "../api.js";

export async function getAppointments() {
  const records = await apiRequest("/agendamentos");
  return Array.isArray(records) ? records : [];
}

export async function getDoctorAvailability(doctorId, date) {
  const query = new URLSearchParams({ data: date });
  const availability = await apiRequest(
    `/medicos/${encodeURIComponent(doctorId)}/disponibilidade?${query}`,
  );
  if (!Array.isArray(availability?.horarios)) {
    throw new Error("A API retornou uma disponibilidade inválida.");
  }
  return availability;
}

export async function createAppointment({
  patientId,
  doctorId,
  date,
  hour,
  triageId,
}) {
  const availability = await getDoctorAvailability(doctorId, date);
  const slot = availability?.horarios?.find((item) => item.hora === hour);
  if (!slot?.disponivel) {
    throw new Error("Esse horário acabou de ficar indisponível. Escolha outro.");
  }

  const payload = {
    pacienteId: patientId,
    medicoId: doctorId,
    data: date,
    hora: hour,
  };
  if (triageId) payload.triagemId = triageId;

  return apiRequest("/agendamentos", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
