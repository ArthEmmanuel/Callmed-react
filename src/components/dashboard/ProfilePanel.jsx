import { useEffect, useRef, useState } from "react";
import { requestProfessionalValidation } from "../../services/directory.js";
import Button from "../ui/Button.jsx";
import { normalizeModality, PRESENCIAL, ONLINE } from "../../utils/modality.js";
import Feedback from "../ui/Feedback.jsx";

function getPatientForm(user) {
  return {
    nome: user?.nome || "",
    email: user?.email || "",
    telefone: user?.telefone || "",
    dataNascimento: user?.dataNascimento || user?.data_nascimento || "",
  };
}

function normalizeModalities(doctor, user) {
  const raw = [
    ...(Array.isArray(doctor?.modalidades) ? doctor.modalidades : doctor?.modalidades ? [doctor.modalidades] : []),
    ...(Array.isArray(doctor?.modalidade) ? doctor.modalidade : doctor?.modalidade ? [doctor.modalidade] : []),
    ...(Array.isArray(user?.modalidade) ? user.modalidade : user?.modalidade ? [user.modalidade] : []),
  ];
  const normalized = raw
    .map((item) => normalizeModality(item))
    .filter(Boolean);
  return normalized.length ? [...new Set(normalized)] : [PRESENCIAL];
}

function getDoctorForm(user, doctor) {
  const source = doctor || user || {};
  const clinicIds = [];
  for (const field of ["clinicaIds", "clinicasIds", "clinicaId"]) {
    const val = source[field];
    if (Array.isArray(val)) clinicIds.push(...val.map(String));
    else if (val != null && val !== "") clinicIds.push(String(val));
  }
  const places = Array.isArray(source.locaisAtendimento)
    ? source.locaisAtendimento
        .map((item) => (typeof item === "string" ? item : item?.nome || ""))
        .filter(Boolean)
        .join("\n")
    : "";
  return {
    nome: source.nome || user?.nome || "",
    email: source.email || user?.email || "",
    telefone: source.telefone || user?.telefone || "",
    fotoUrl: source.fotoUrl || source.foto || "",
    biografia: source.biografia || "",
    formacao: source.formacao || "",
    experiencia: source.experiencia || "",
    idiomas: Array.isArray(source.idiomas) ? source.idiomas.join(", ") : (source.idiomas || ""),
    cidade: source.cidade || "",
    bairro: source.bairro || "",
    locaisAtendimento: places,
    modalidades: normalizeModalities(doctor, user),
    clinicaIds: [...new Set(clinicIds)],
  };
}

function isSafePreviewUrl(value) {
  const trimmed = String(value || "").trim().toLowerCase();
  return (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/") ||
    /^data:image\/(?:png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/.test(trimmed)
  );
}

export default function ProfilePanel({
  user,
  role,
  doctorProfile = null,
  clinics = [],
  specialties = [],
  onSave,
  onDoctorProfileSave,
  onOpenAvailability,
  onDirtyChange,
}) {
  const isDoctor = role === "medico";
  const initialFormRef = useRef(
    isDoctor ? getDoctorForm(user, doctorProfile) : getPatientForm(user),
  );
  const [form, setForm] = useState(initialFormRef.current);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [valCrm, setValCrm] = useState("");
  const [valSpecialty, setValSpecialty] = useState("");
  const [valJustification, setValJustification] = useState("");
  const [valBusy, setValBusy] = useState(false);
  const [valError, setValError] = useState("");
  const [valNotice, setValNotice] = useState("");

  const dirty = JSON.stringify(form) !== JSON.stringify(initialFormRef.current);

  useEffect(() => {
    const nextForm = isDoctor
      ? getDoctorForm(user, doctorProfile)
      : getPatientForm(user);
    initialFormRef.current = nextForm;
    setForm(nextForm);
    onDirtyChange(false);
  }, [doctorProfile, isDoctor, onDirtyChange, user]);

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  useEffect(() => {
    if (!dirty) return undefined;
    function warnBeforeUnload(event) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [dirty]);

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  function toggleDoctorModality(value) {
    setForm((current) => {
      const currentList = current.modalidades || [];
      const exists = currentList.includes(value);
      if (exists && currentList.length === 1) return current;
      return {
        ...current,
        modalidades: exists
          ? currentList.filter((item) => item !== value)
          : [...currentList, value],
      };
    });
  }

  function toggleClinic(clinicId) {
    const key = String(clinicId);
    setForm((current) => {
      const exists = current.clinicaIds.includes(key);
      return {
        ...current,
        clinicaIds: exists
          ? current.clinicaIds.filter((item) => item !== key)
          : [...current.clinicaIds, key],
      };
    });
  }

  function handlePhotoFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) {
      setError("Escolha uma imagem PNG, JPEG, WebP ou GIF.");
      return;
    }
    if (file.size > 450 * 1024) {
      setError("A foto selecionada deve ter no máximo 450 KB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setError("");
        setForm((current) => ({ ...current, fotoUrl: reader.result }));
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      if (isDoctor && onDoctorProfileSave) {
        const availableClinics = doctorProfile?.clinicasDisponiveis || clinics;
        const parsedClinicIds = form.clinicaIds.map((id) => {
          const match = availableClinics.find((item) => String(item.id) === String(id));
          return match ? match.id : (/^\d+$/.test(id) ? Number(id) : id);
        });
        await onDoctorProfileSave({
          nome: form.nome.trim(),
          email: form.email.trim(),
          telefone: form.telefone.trim(),
          fotoUrl: form.fotoUrl.trim(),
          biografia: form.biografia.trim(),
          formacao: form.formacao.trim(),
          experiencia: form.experiencia.trim(),
          idiomas: form.idiomas
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
          cidade: form.cidade.trim(),
          bairro: form.bairro.trim(),
          locaisAtendimento: form.locaisAtendimento
            .split("\n")
            .map((item) => item.trim())
            .filter(Boolean),
          modalidades: form.modalidades,
          ...(availableClinics.length ? { clinicaIds: parsedClinicIds } : {}),
        });
        setNotice("Seu perfil profissional foi atualizado.");
      } else {
        await onSave({
          nome: form.nome.trim(),
          email: form.email.trim(),
          telefone: form.telefone,
          ...(role === "paciente" ? { dataNascimento: form.dataNascimento } : {}),
        });
        setNotice("Seu perfil foi atualizado.");
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitValidationRequest(event) {
    event.preventDefault();
    if (!valCrm.trim() && !valSpecialty.trim()) {
      setValError("Informe o novo CRM ou especialidade para solicitar revisão.");
      return;
    }
    setValBusy(true);
    setValError("");
    setValNotice("");
    try {
      const response = await requestProfessionalValidation({
        ...(valCrm.trim() ? { crm: valCrm.trim() } : {}),
        ...(valSpecialty.trim() ? { especialidade: valSpecialty.trim() } : {}),
        justificativa: valJustification.trim(),
      });
      setValNotice(response?.mensagem || "Solicitação enviada para validação administrativa.");
      setValCrm("");
      setValSpecialty("");
      setValJustification("");
      if (response?.perfil && onDoctorProfileSave) {
        // Trigger parent refresh via callback without writing protected fields
        await onDoctorProfileSave({ nome: form.nome.trim() });
      }
    } catch (requestError) {
      setValError(requestError.message);
    } finally {
      setValBusy(false);
    }
  }

  if (!isDoctor) {
    return (
      <section className="panel profile-panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">MINHA CONTA</p>
            <h2>Meu perfil</h2>
            <p>Atualize seus dados de contato vinculados à sua conta.</p>
          </div>
          <span aria-hidden="true" className="heading-icon">◉</span>
        </div>
        <Feedback kind="error">{error}</Feedback>
        <Feedback>{notice}</Feedback>
        <form className="profile-form" onSubmit={handleSubmit}>
          <label>
            Nome completo
            <input
              autoComplete="name"
              name="nome"
              onChange={updateField}
              required
              value={form.nome || ""}
            />
          </label>
          <label>
            E-mail
            <input
              autoComplete="email"
              name="email"
              onChange={updateField}
              required
              type="email"
              value={form.email || ""}
            />
          </label>
          <label>
            Telefone
            <input
              autoComplete="tel"
              name="telefone"
              onChange={updateField}
              type="tel"
              value={form.telefone || ""}
            />
          </label>
          {role === "paciente" && (
            <label>
              Data de nascimento
              <input
                name="dataNascimento"
                onChange={updateField}
                type="date"
                value={form.dataNascimento || ""}
              />
            </label>
          )}
          <Button disabled={busy} type="submit">
            {busy ? "Salvando..." : "Salvar alterações"}
          </Button>
        </form>
      </section>
    );
  }

  const availableClinics = doctorProfile?.clinicasDisponiveis || clinics;
  const pendingValidations = Array.isArray(doctorProfile?.alteracoesPendentes)
    ? doctorProfile.alteracoesPendentes
    : [];
  const docStatus = doctorProfile?.status || user?.statusProfissional || "pendente_validacao";
  const crmValue = doctorProfile?.crm || user?.crm || "Não informado";
  const specialtyValue = doctorProfile?.especialidade || user?.especialidade || "Não informada";
  const crmValidated = Boolean(doctorProfile?.crmValidado ?? user?.crmValidado);

  return (
    <section className="panel profile-panel professional-profile-panel">
      <div className="section-heading">
        <div>
          <p className="eyebrow">PERFIL PROFISSIONAL</p>
          <h2>Meu perfil profissional</h2>
          <p>
            Gerencie suas informações públicas autorizadas, locais de atendimento e dados de contato. Registros administrativos e credenciais passam por validação.
          </p>
        </div>
        {onOpenAvailability && (
          <Button onClick={onOpenAvailability} type="button" variant="quiet-light">
            Configurar disponibilidade
          </Button>
        )}
      </div>

      <div className="professional-profile-summary">
        <div className="professional-profile-avatar">
          {form.fotoUrl && isSafePreviewUrl(form.fotoUrl) ? (
            <img alt={`Foto de ${form.nome || "profissional"}`} src={form.fotoUrl} />
          ) : (
            <span>{(form.nome || "M").trim().charAt(0).toLocaleUpperCase("pt-BR")}</span>
          )}
        </div>
        <div className="professional-profile-meta">
          <strong>{form.nome || "Profissional de saúde"}</strong>
          <span>Especialidade: {specialtyValue}</span>
          <span>
            Registro profissional (CRM): {crmValue} ·{" "}
            {crmValidated ? "✓ Validado" : "⏳ Aguardando validação"}
          </span>
          <span>
            Situação cadastral: {docStatus === "ativo" ? "Ativo" : docStatus === "pendente_validacao" ? "Pendente de validação" : docStatus}
            {doctorProfile?.id ? ` · Registro #${doctorProfile.id}` : ""}
          </span>
        </div>
      </div>

      <Feedback kind="error">{error}</Feedback>
      <Feedback>{notice}</Feedback>

      <form className="profile-form professional-profile-form" onSubmit={handleSubmit}>
        <label>
          Nome profissional
          <input
            autoComplete="name"
            name="nome"
            onChange={updateField}
            required
            value={form.nome || ""}
          />
        </label>
        <label>
          E-mail profissional
          <input
            autoComplete="email"
            name="email"
            onChange={updateField}
            required
            type="email"
            value={form.email || ""}
          />
        </label>
        <label>
          Telefone profissional
          <input
            autoComplete="tel"
            name="telefone"
            onChange={updateField}
            type="tel"
            value={form.telefone || ""}
          />
        </label>
        <label>
          Idiomas (separados por vírgula)
          <input
            name="idiomas"
            onChange={updateField}
            placeholder="Ex.: Português, Inglês, Espanhol"
            value={form.idiomas || ""}
          />
        </label>
        <label>
          Cidade
          <input
            name="cidade"
            onChange={updateField}
            placeholder="Ex.: Recife"
            value={form.cidade || ""}
          />
        </label>
        <label>
          Bairro
          <input
            name="bairro"
            onChange={updateField}
            placeholder="Ex.: Boa Viagem"
            value={form.bairro || ""}
          />
        </label>
        <label className="wide-field">
          Foto profissional (URL https:// ou envio de imagem)
          <input
            name="fotoUrl"
            onChange={updateField}
            placeholder="https://..."
            value={form.fotoUrl || ""}
          />
          <input
            accept="image/png,image/jpeg,image/webp,image/gif"
            aria-label="Enviar foto profissional do computador"
            onChange={handlePhotoFile}
            type="file"
          />
        </label>
        <label className="wide-field">
          Biografia profissional
          <textarea
            name="biografia"
            onChange={updateField}
            placeholder="Apresente sua trajetória e abordagem de atendimento."
            rows={3}
            value={form.biografia || ""}
          />
        </label>
        <label>
          Formação acadêmica
          <textarea
            name="formacao"
            onChange={updateField}
            placeholder="Graduação, residência, especializações..."
            rows={3}
            value={form.formacao || ""}
          />
        </label>
        <label>
          Experiência profissional
          <textarea
            name="experiencia"
            onChange={updateField}
            placeholder="Hospitais, clínicas e áreas de atuação..."
            rows={3}
            value={form.experiencia || ""}
          />
        </label>
        <label className="wide-field">
          Locais de atendimento (um por linha)
          <textarea
            name="locaisAtendimento"
            onChange={updateField}
            placeholder="Ex.: Consultório Centro — Rua das Flores, 120"
            rows={2}
            value={form.locaisAtendimento || ""}
          />
        </label>

        <fieldset className="professional-modalities-field">
          <legend>Modalidades de atendimento</legend>
          <label className="check-label">
            <input
              checked={(form.modalidades || []).includes(PRESENCIAL)}
              onChange={() => toggleDoctorModality(PRESENCIAL)}
              type="checkbox"
            />
            Presencial
          </label>
          <label className="check-label">
            <input
              checked={(form.modalidades || []).includes(ONLINE)}
              onChange={() => toggleDoctorModality(ONLINE)}
              type="checkbox"
            />
            Online
          </label>
        </fieldset>

        {availableClinics.length > 0 && (
          <fieldset className="professional-clinics-field">
            <legend>Clínicas vinculadas</legend>
            {availableClinics.map((clinic) => (
              <label className="check-label" key={clinic.id}>
                <input
                  checked={(form.clinicaIds || []).includes(String(clinic.id))}
                  onChange={() => toggleClinic(clinic.id)}
                  type="checkbox"
                />
                {clinic.nome || clinic.name}
                {clinic.cidade ? ` (${clinic.cidade})` : ""}
              </label>
            ))}
          </fieldset>
        )}

        <Button disabled={busy || !dirty} type="submit">
          {busy ? "Salvando..." : "Salvar perfil profissional"}
        </Button>
      </form>

      <div className="professional-validation-box">
        <h3>Registros sujeitos à validação administrativa</h3>
        <p>
          Para preservar a segurança dos pacientes, alterações em CRM e especialidade passam por conferência antes de serem publicadas.
        </p>
        {pendingValidations.length > 0 && (
          <ul className="professional-pending-validations">
            {pendingValidations.map((item) => (
              <li key={item.id}>
                <strong>{item.status === "pendente_validacao" ? "⏳ Pendente" : item.status}:</strong>{" "}
                {item.crm ? `CRM ${item.crm}` : ""}{item.crm && item.especialidade ? " · " : ""}
                {item.especialidade ? `Especialidade ${item.especialidade}` : ""}
                {item.justificativa ? ` — ${item.justificativa}` : ""}
              </li>
            ))}
          </ul>
        )}
        <Feedback kind="error">{valError}</Feedback>
        <Feedback>{valNotice}</Feedback>
        <form className="professional-validation-form" onSubmit={submitValidationRequest}>
          <label>
            Solicitar atualização de CRM
            <input
              onChange={(event) => setValCrm(event.target.value)}
              placeholder={`Atual: ${crmValue}`}
              value={valCrm}
            />
          </label>
          <label>
            Solicitar atualização de especialidade
            <select
              onChange={(event) => setValSpecialty(event.target.value)}
              value={valSpecialty}
            >
              <option value="">Manter atual ({specialtyValue})</option>
              {specialties.map((item) => (
                <option key={item.id || item.nome} value={item.nome}>
                  {item.nome}
                </option>
              ))}
            </select>
          </label>
          <label className="wide-field">
            Observação / justificativa
            <input
              onChange={(event) => setValJustification(event.target.value)}
              placeholder="Ex.: novo registro regional ou RQE"
              value={valJustification}
            />
          </label>
          <Button disabled={valBusy} type="submit" variant="quiet-light">
            {valBusy ? "Enviando..." : "Enviar para validação"}
          </Button>
        </form>
      </div>
    </section>
  );
}
