// Canonical attendance modalities — must match backend services.modality.
export const PRESENCIAL = "PRESENCIAL";
export const ONLINE = "ONLINE";
export const MODALIDADES = [PRESENCIAL, ONLINE];
export const ALL_MODALITIES = "todas";

const ALIASES = new Map(
  Object.entries({
    presencial: PRESENCIAL,
    "in person": PRESENCIAL,
    in_person: PRESENCIAL,
    inperson: PRESENCIAL,
    fisico: PRESENCIAL,
    "físico": PRESENCIAL,
    local: PRESENCIAL,
    clinica: PRESENCIAL,
    "clínica": PRESENCIAL,
    consultorio: PRESENCIAL,
    "consultório": PRESENCIAL,
    presencialmente: PRESENCIAL,
    online: ONLINE,
    "on-line": ONLINE,
    remoto: ONLINE,
    remota: ONLINE,
    virtual: ONLINE,
    teleconsulta: ONLINE,
    telemedicina: ONLINE,
    "a distancia": ONLINE,
    "à distância": ONLINE,
    digital: ONLINE,
  }).concat([
    [PRESENCIAL.toLowerCase(), PRESENCIAL],
    [ONLINE.toLowerCase(), ONLINE],
  ]),
);

function fold(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function normalizeModality(value) {
  if (value == null) return null;
  const key = fold(value).replace(/[\s\-_/./]+/g, " ").trim();
  const aliased = ALIASES.get(fold(value)) || ALIASES.get(key);
  if (aliased) return aliased;
  if (key === PRESENCIAL.toLowerCase()) return PRESENCIAL;
  if (key === ONLINE.toLowerCase()) return ONLINE;
  return null;
}

export function normalizeModalities(value) {
  const raw = Array.isArray(value) ? value : value ? [value] : [];
  const out = [];
  for (const item of raw) {
    const canonical = normalizeModality(item);
    if (canonical && !out.includes(canonical)) out.push(canonical);
  }
  return out;
}

export function doctorModalities(doctor) {
  const out = normalizeModalities([
    ...(Array.isArray(doctor?.modalidades) ? doctor.modalidades : doctor?.modalidades ? [doctor.modalidades] : []),
    ...(Array.isArray(doctor?.modalidade) ? doctor.modalidade : doctor?.modalidade ? [doctor.modalidade] : []),
  ]);
  return out.length ? out : [PRESENCIAL];
}

export function modalityLabel(value) {
  const canonical = normalizeModality(value);
  if (canonical === ONLINE) return "Online";
  if (canonical === PRESENCIAL) return "Presencial";
  return "Não informada";
}

export const MODALITY_OPTIONS = [
  { value: ALL_MODALITIES, label: "Todas" },
  { value: PRESENCIAL, label: "Presencial" },
  { value: ONLINE, label: "Online" },
];

export const DEMO_DATA_NOTICE =
  "Este ambiente utiliza dados fictícios para demonstração. Profissionais, clínicas, avaliações e disponibilidades não representam cadastros ou agendamentos reais.";
