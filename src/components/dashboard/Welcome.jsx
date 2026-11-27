export default function Welcome({ role, user }) {
  const firstName = user?.nome?.trim()?.split(/\s+/)[0] || "bem-vindo(a)";
  const greetingName = firstName.endsWith(".") ? firstName : `${firstName}.`;
  const description =
    role === "paciente"
      ? "Encontre um profissional e organize seu próximo atendimento."
      : role === "admin"
        ? "Sua conta administrativa está conectada à plataforma CallMed."
        : "Acompanhe seus atendimentos e mantenha sua agenda em dia.";

  return (
    <section className="welcome">
      <div>
        <p className="eyebrow">CUIDADO CONECTADO</p>
        <h1>Olá, {greetingName}</h1>
        <p>{description}</p>
      </div>
      <div className="welcome-icon" aria-hidden="true">
        ✳
      </div>
    </section>
  );
}
