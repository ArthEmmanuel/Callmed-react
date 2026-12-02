import { apiRequest } from "../api.js";
import { createRequestId } from "../utils/requestId.js";
import { normalizeModality, ONLINE, PRESENCIAL } from "../utils/modality.js";

export async function getAppointments() {
  const records = await apiRequest("/agendamentos");
  return Array.isArray(records) ? records : [];
}

export async function getDoctorAvailability(doctorId, date, { clinicId, hour, modality } = {}) {
  const query = new URLSearchParams({ data: date });
  if (clinicId) query.set("clinicaId", clinicId);
  if (hour) query.set("hora", hour);
  const canonicalModality = normalizeModality(modality);
  if (canonicalModality) query.set("modalidade", canonicalModality);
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
  modality,
}) {
  const payload = {
    pacienteId: patientId,
    medicoId: doctorId,
    data: date,
    hora: hour,
    clientRequestId: clientRequestId || createRequestId(),
  };
  const canonicalModality = normalizeModality(modality);
  if (canonicalModality) payload.modalidade = canonicalModality;
  // Presencial exige clínica vinculada; Online não exige unidade física.
  if (clinicId && canonicalModality !== ONLINE) payload.clinicaId = clinicId;
  if (triageId) payload.triagemId = triageId;

  return apiRequest("/agendamentos", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateAppointmentStatus(appointmentId, status, extra = {}) {
  return apiRequest(`/agendamentos/${encodeURIComponent(appointmentId)}`, {
    method: "PUT",
    body: JSON.stringify({ status, ...extra }),
  });
}

export function rescheduleAppointment(appointmentId, { date, hour, clinicId, reason } = {}) {
  return apiRequest(`/agendamentos/${encodeURIComponent(appointmentId)}/reagendar`, {
    method: "POST",
    body: JSON.stringify({
      data: date,
      hora: hour,
      ...(clinicId != null && clinicId !== "" ? { clinicaId: clinicId } : {}),
      ...(reason ? { motivo: reason } : {}),
    }),
  });
}

export function getProfessionalSummary({ period = "mes", dateFrom = "", dateTo = "" } = {}) {
  const query = new URLSearchParams({ periodo: period });
  if (period === "personalizado" && dateFrom && dateTo) {
    query.set("dataInicial", dateFrom);
    query.set("dataFinal", dateTo);
  }
  return apiRequest(`/profissional/resumo?${query}`);
}

export function deleteCalendarBlock(blockId) {
  return apiRequest(`/agenda/bloqueios/${encodeURIComponent(blockId)}`, {
    method: "DELETE",
  });
}

export function getProfessionalPatients({
  page = 1,
  pageSize = 20,
  search = "",
  filtro = "todos",
  dateFrom = "",
  dateTo = "",
} = {}) {
  const query = new URLSearchParams({
    pagina: String(page),
    porPagina: String(pageSize),
    filtro,
  });
  if (search.trim()) query.set("busca", search.trim());
  if (dateFrom) query.set("dataInicial", dateFrom);
  if (dateTo) query.set("dataFinal", dateTo);
  return apiRequest(`/profissional/pacientes?${query}`);
}

export function getProfessionalPatientDetail(patientId) {
  return apiRequest(`/profissional/pacientes/${encodeURIComponent(patientId)}`);
}
