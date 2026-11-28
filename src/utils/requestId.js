export function createRequestId() {
  return (
    globalThis.crypto?.randomUUID?.() ||
    `callmed-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
}

export function appointmentRequestKey(patientId, doctorId, date, slot) {
  return [patientId, doctorId, date, slot?.clinicaId || "", slot?.hora || ""].join("|");
}
