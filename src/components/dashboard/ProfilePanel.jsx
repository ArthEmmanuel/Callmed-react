import { useEffect, useState } from "react";
import Button from "../ui/Button.jsx";
import Feedback from "../ui/Feedback.jsx";

export default function ProfilePanel({ user, role, onSave }) {
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    setForm({
      nome: user?.nome || "",
      email: user?.email || "",
      telefone: user?.telefone || "",
      dataNascimento: user?.dataNascimento || user?.data_nascimento || "",
    });
  }, [user]);

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await onSave({
        nome: form.nome.trim(),
        email: form.email.trim(),
        telefone: form.telefone,
        ...(role === "paciente" ? { dataNascimento: form.dataNascimento } : {}),
      });
      setNotice("Seu perfil foi atualizado.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel profile-panel">
      <div className="section-heading">
        <div>
          <p className="eyebrow">MINHA CONTA</p>
          <h2>Meu perfil</h2>
          <p>Atualize seus dados de contato vinculados à sua conta.</p>
        </div>
        <span aria-hidden="true" className="heading-icon">
          ◉
        </span>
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
