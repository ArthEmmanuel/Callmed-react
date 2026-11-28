import { apiRequest } from "../api.js";
import { createRequestId } from "../utils/requestId.js";

export async function getAppointments() {
  const records = await apiRequest("/agendamentos");
  return Array.isArray(records) ? records : [];
}

export async function getDoctorAvailability(doctorId, date, { clinicId, hour } = {}) {
  const query = new URLSearchParams({ data: date });
  if (clinicId) query.set("clinicaId", clinicId);
  if (hour) query.set("hora", hour);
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
  clinicId,
  triageId,
  clientRequestId,
}) {
  const payload = {
    pacienteId: patientId,
    medicoId: doctorId,
    data: date,
    hora: hour,
    clientRequestId: clientRequestId || createRequestId(),
  };
  if (clinicId) payload.clinicaId = clinicId;
  if (triageId) payload.triagemId = triageId;

  return apiRequest("/agendamentos", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
