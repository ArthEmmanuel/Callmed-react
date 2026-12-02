import { useEffect, useMemo, useState } from "react";
import { updateProfessionalProfile } from "../../services/directory.js";
import Button from "../ui/Button.jsx";
import Feedback from "../ui/Feedback.jsx";
import { normalizeModality, PRESENCIAL, ONLINE } from "../../utils/modality.js";

const DAYS = [
  ["1", "Segunda-feira"],
  ["2", "Terça-feira"],
  ["3", "Quarta-feira"],
  ["4", "Quinta-feira"],
  ["5", "Sexta-feira"],
  ["6", "Sábado"],
  ["7", "Domingo"],
];

const TIMEZONES = [
  ["America/Sao_Paulo", "Brasília (America/Sao_Paulo)"],
  ["America/Manaus", "Manaus (America/Manaus)"],
  ["America/Fortaleza", "Fortaleza (America/Fortaleza)"],
  ["America/Cuiaba", "Cuiabá (America/Cuiaba)"],
  ["America/Rio_Branco", "Rio Branco (America/Rio_Branco)"],
];

function copy(value) {
  return value ? JSON.parse(JSON.stringify(value)) : {};
}

function linkedClinicIdsOf(doctor) {
  if (!doctor) return [];
  const raw = [];
  for (const field of ["clinicaId", "clinicaIds", "clinicasIds"]) {
    const val = doctor[field];
    if (Array.isArray(val)) raw.push(...val);
    else if (val != null && val !== "") raw.push(val);
  }
  return [...new Set(raw.map((id) => String(id)))];
}

function describeEntries(agenda = {}, doctor = null, clinics = []) {
  const linkedIds = linkedClinicIdsOf(doctor);
  if (Array.isArray(agenda)) {
    return agenda.map((entry, index) => ({ index, entry: entry || {}, key: "array" }));
  }
  if (agenda && typeof agenda === "object") {
    for (const key of ["porClinica", "agendas"]) {
      if (Array.isArray(agenda[key]) && agenda[key].length) {
        return agenda[key].map((entry, index) => ({ index, entry: entry || {}, key }));
      }
    }
  }
  if (linkedIds.length > 1) {
    const base = agenda && typeof agenda === "object" ? agenda : {};
    return linkedIds.map((clinicId, index) => {
      const clinic = clinics.find((item) => String(item.id) === clinicId);
      return {
        index,
        key: "porClinica",
        entry: {
          clinicaId: clinic?.id ?? (Number(clinicId) || clinicId),
          clinicaNome: clinic?.nome || clinic?.name || `Clínica ${clinicId}`,
          duracaoConsultaMinutos: base.duracaoConsultaMinutos || 30,
          fusoHorario: base.fusoHorario || "America/Sao_Paulo",
          horariosSemana: copy(base.horariosSemana || base.horariosPorDia || {}),
          bloqueios: copy(base.bloqueios || []),
        },
      };
    });
  }
  return [{ index: 0, entry: agenda && typeof agenda === "object" ? agenda : {}, key: "root" }];
}

function getEffectiveEntry(agenda, descriptor) {
  if (!agenda || Array.isArray(agenda) || descriptor.key === "root") return descriptor.entry;
  const defaults = Object.fromEntries(
    Object.entries(agenda).filter(([key]) => !["porClinica", "agendas"].includes(key)),
  );
  return { ...defaults, ...descriptor.entry };
}

function updateEntry(agenda, entries, descriptor, values) {
  if (Array.isArray(agenda)) {
    const next = [...agenda];
    next[descriptor.index] = { ...(next[descriptor.index] || {}), ...values };
    return next;
  }
  if (descriptor.key === "root") return { ...(agenda || {}), ...values };
  const next = { ...(agenda || {}) };
  const existingList = Array.isArray(next[descriptor.key])
    ? [...next[descriptor.key]]
    : entries.map((item) => ({ ...item.entry }));
  existingList[descriptor.index] = {
    ...(existingList[descriptor.index] || {}),
    ...values,
  };
  next[descriptor.key] = existingList;
  return next;
}

function getSchedule(entry) {
  const source = entry?.horariosSemana || entry?.horariosPorDia || entry?.diasSemana;
  const schedule = {};
  for (const [day] of DAYS) {
    const ranges = source?.[day];
    schedule[day] = Array.isArray(ranges)
      ? ranges.map((range) => ({ inicio: range.inicio || "08:00", fim: range.fim || "09:00" }))
      : [];
  }
  return schedule;
}

function getModalities(doctor) {
  const raw = [
    ...(Array.isArray(doctor?.modalidades) ? doctor.modalidades : doctor?.modalidades ? [doctor.modalidades] : []),
    ...(Array.isArray(doctor?.modalidade) ? doctor.modalidade : doctor?.modalidade ? [doctor.modalidade] : []),
  ];
  const normalized = raw.map((item) => normalizeModality(item)).filter(Boolean);
  return normalized.length ? [...new Set(normalized)] : [PRESENCIAL];
}

function isValidSchedule(schedule) {
  return Object.values(schedule).every((ranges) =>
    ranges.every((range) => range.inicio && range.fim && range.fim > range.inicio),
  );
}

export default function ProfessionalAvailabilityPanel({
  doctor,
  clinics = [],
  loading,
  loadError,
  onSaved,
  onOpenCalendar,
}) {
  const [agenda, setAgenda] = useState(() => copy(doctor?.agenda));
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [duration, setDuration] = useState(30);
  const [timezone, setTimezone] = useState("America/Sao_Paulo");
  const [modalities, setModalities] = useState(() => getModalities(doctor));
  const [schedule, setSchedule] = useState(getSchedule({}));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const entries = useMemo(
    () => describeEntries(agenda, doctor, clinics),
    [agenda, clinics, doctor],
  );
  const selected = entries[selectedIndex] || entries[0];

  useEffect(() => {
    const nextAgenda = copy(doctor?.agenda);
    setAgenda(nextAgenda);
    setModalities(getModalities(doctor));
    setSelectedIndex(0);
    setDirty(false);
  }, [doctor]);

  useEffect(() => {
    if (!selected) return;
    const entry = getEffectiveEntry(agenda, selected);
    setDuration(Number(entry?.duracaoConsultaMinutos) || 30);
    setTimezone(entry?.fusoHorario || "America/Sao_Paulo");
    setSchedule(getSchedule(entry));
    setDirty(false);
  }, [agenda, selectedIndex]);

  function updateRange(day, index, key, value) {
    setSchedule((current) => ({
      ...current,
      [day]: current[day].map((range, rangeIndex) =>
        rangeIndex === index ? { ...range, [key]: value } : range,
      ),
    }));
    setDirty(true);
    setError("");
  }

  function toggleModality(value) {
    setModalities((current) => {
      const exists = current.includes(value);
      if (exists && current.length === 1) return current;
      const next = exists ? current.filter((item) => item !== value) : [...current, value];
      return next;
    });
    setDirty(true);
    setError("");
  }

  function applyWeekdaysPreset() {
    setSchedule((current) => {
      const next = { ...current };
      for (const day of ["1", "2", "3", "4", "5"]) {
        next[day] = [
          { inicio: "08:00", fim: "12:00" },
          { inicio: "14:00", fim: "18:00" },
        ];
      }
      return next;
    });
    setDirty(true);
    setError("");
  }

  async function save(event) {
    event.preventDefault();
    if (!doctor?.id || !selected || busy) return;
    if (!Number.isInteger(duration) || duration < 5 || duration > 240) {
      setError("A duração deve estar entre 5 e 240 minutos.");
      return;
    }
    if (!isValidSchedule(schedule)) {
      setError("Confira os intervalos: o horário final deve ser posterior ao inicial.");
      return;
    }
    if (!modalities.length) {
      setError("Selecione pelo menos uma modalidade de atendimento.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    const nextAgenda = updateEntry(agenda, entries, selected, {
      duracaoConsultaMinutos: duration,
      fusoHorario: timezone,
      horariosSemana: schedule,
    });
    try {
      const saved = await updateProfessionalProfile({
        agenda: nextAgenda,
        modalidades: modalities,
      });
      setAgenda(copy(saved?.agenda || nextAgenda));
      setModalities(getModalities(saved));
      setDirty(false);
      setNotice("Disponibilidade e modalidades atualizadas. A agenda e os horários de reserva já refletem esta configuração.");
      await onSaved?.(saved);
    } catch (requestError) {
      setError(requestError.message || "Não foi possível salvar a disponibilidade.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <section className="panel">
        <div className="loading-inline" aria-live="polite">Carregando sua disponibilidade...</div>
      </section>
    );
  }

  if (loadError || !doctor?.id) {
    return (
      <section className="panel professional-availability-panel">
        <p className="eyebrow">AGENDA PROFISSIONAL</p>
        <h2>Minha disponibilidade</h2>
        <Feedback kind="error">
          {loadError || "Não foi possível localizar seu cadastro profissional. Atualize a página ou entre em contato com o suporte."}
        </Feedback>
      </section>
    );
  }

  return (
    <section className="panel professional-availability-panel">
      <div className="section-heading">
        <div>
          <p className="eyebrow">AGENDA PROFISSIONAL</p>
          <h2>Minha disponibilidade</h2>
          <p>
            Configure dias da semana, intervalos (como pausa de almoço), duração das consultas, modalidades e horários específicos por clínica.
          </p>
        </div>
        <Button onClick={onOpenCalendar} type="button" variant="quiet-light">
          Ver calendário e bloqueios
        </Button>
      </div>

      {entries.length > 1 && (
        <label className="professional-schedule-select">
          Agenda por clínica / local
          <select
            onChange={(event) => setSelectedIndex(Number(event.target.value))}
            value={selectedIndex}
          >
            {entries.map((descriptor, index) => {
              const entry = getEffectiveEntry(agenda, descriptor);
              const clinic = clinics.find((item) => String(item.id) === String(entry.clinicaId));
              return (
                <option key={`${descriptor.key}-${index}`} value={index}>
                  {clinic?.nome || clinic?.name || entry.clinicaNome || `Agenda ${index + 1}`}
                </option>
              );
            })}
          </select>
        </label>
      )}

      <Feedback kind="error">{error}</Feedback>
      <Feedback>{notice}</Feedback>

      <form className="professional-schedule-form" onSubmit={save}>
        <div className="professional-schedule-controls">
          <label className="professional-duration-field">
            Duração padrão da consulta (minutos)
            <input
              max="240"
              min="5"
              onChange={(event) => { setDuration(Number(event.target.value)); setDirty(true); }}
              required
              step="5"
              type="number"
              value={duration}
            />
          </label>
          <label className="professional-timezone-field">
            Fuso horário
            <select
              onChange={(event) => { setTimezone(event.target.value); setDirty(true); }}
              value={timezone}
            >
              {TIMEZONES.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <fieldset className="professional-modalities-field">
            <legend>Modalidades oferecidas</legend>
            <label className="check-label">
              <input
                checked={modalities.includes(PRESENCIAL)}
                onChange={() => toggleModality(PRESENCIAL)}
                type="checkbox"
              />
              Presencial
            </label>
            <label className="check-label">
              <input
                checked={modalities.includes(ONLINE)}
                onChange={() => toggleModality(ONLINE)}
                type="checkbox"
              />
              Online (teleconsulta)
            </label>
          </fieldset>
        </div>

        <div className="professional-preset-bar">
          <Button onClick={applyWeekdaysPreset} type="button" variant="quiet-light">
            Aplicar padrão comercial (Seg–Sex, 08:00–12:00 e 14:00–18:00)
          </Button>
        </div>

        <div className="professional-weekly-schedule">
          {DAYS.map(([day, label]) => (
            <fieldset className="professional-day-schedule" key={day}>
              <legend>{label}</legend>
              {schedule[day].length ? schedule[day].map((range, index) => (
                <div className="professional-time-range" key={`${day}-${index}`}>
                  <label>
                    Início
                    <input
                      aria-label={`${label}, faixa ${index + 1}, início`}
                      onChange={(event) => updateRange(day, index, "inicio", event.target.value)}
                      required
                      type="time"
                      value={range.inicio}
                    />
                  </label>
                  <label>
                    Fim
                    <input
                      aria-label={`${label}, faixa ${index + 1}, fim`}
                      onChange={(event) => updateRange(day, index, "fim", event.target.value)}
                      required
                      type="time"
                      value={range.fim}
                    />
                  </label>
                  <Button
                    aria-label={`Remover faixa ${index + 1} de ${label}`}
                    className="professional-range-remove"
                    onClick={() => {
                      setSchedule((current) => ({ ...current, [day]: current[day].filter((_, rangeIndex) => rangeIndex !== index) }));
                      setDirty(true);
                    }}
                    type="button"
                    variant="quiet-light"
                  >
                    Remover
                  </Button>
                </div>
              )) : (
                <p className="professional-day-off">Sem atendimento configurado.</p>
              )}
              <Button
                onClick={() => {
                  setSchedule((current) => ({
                    ...current,
                    [day]: [...current[day], { inicio: current[day].length ? "14:00" : "08:00", fim: current[day].length ? "18:00" : "12:00" }],
                  }));
                  setDirty(true);
                }}
                type="button"
                variant="quiet-light"
              >
                Adicionar faixa
              </Button>
            </fieldset>
          ))}
        </div>

        <div className="professional-schedule-footer">
          <p>
            Alterações que removam horários com consultas já ativas são bloqueadas pelo servidor para evitar cancelamentos acidentais. Bloqueios pontuais, reuniões e férias ficam na aba Minha agenda.
          </p>
          <Button disabled={busy || !dirty} type="submit">
            {busy ? "Salvando..." : "Salvar disponibilidade"}
          </Button>
        </div>
      </form>
    </section>
  );
}
