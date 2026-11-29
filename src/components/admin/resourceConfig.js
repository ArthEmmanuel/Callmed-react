import { formatDate } from "../../utils/date.js";

function userRole(user) {
  if (user.tipoClinica === "admin" || user.tipo === "admin") {
    return "Administrador";
  }
  if (user.tipo === "paciente") return "Paciente";
  if (user.tipo === "clinica") return "Profissional";
  return user.tipo || "Não informado";
}

function valueOptions(records, field) {
  return [...new Set(records.map((record) => record[field]).filter(Boolean))]
    .sort((left, right) => String(left).localeCompare(String(right), "pt-BR"))
    .map((value) => ({ value: String(value), label: String(value) }));
}

export function getAdminResourceConfig(resource, data) {
  if (resource === "users") {
    return {
      title: "Usuários",
      description: "Contas e perfis autenticados pela API CallMed.",
      columns: [
        { key: "nome", label: "Nome" },
        { key: "email", label: "E-mail" },
        { key: "tipo", label: "Perfil", render: userRole },
      ],
      filterField: "tipo",
      filterOptions: [
        { value: "paciente", label: "Pacientes" },
        { value: "clinica", label: "Profissionais" },
        { value: "admin", label: "Administradores" },
      ],
      canDelete: false,
      fields: [
        { name: "nome", label: "Nome completo", required: true },
        { name: "email", label: "E-mail", type: "email", required: true },
        {
          name: "senha",
          label: "Senha",
          type: "password",
          requiredOnCreate: true,
          minLength: 8,
          help: "Em edição, deixe vazio para manter a senha atual.",
        },
        {
          name: "tipo",
          label: "Perfil",
          type: "select",
          required: true,
          showWhen: (_values, record) => !record,
          options: [
            { value: "paciente", label: "Paciente" },
            { value: "clinica", label: "Médico(a)" },
            { value: "admin", label: "Administrador" },
          ],
        },
        {
          name: "tipoClinica",
          label: "Tipo de perfil profissional",
          type: "select",
          required: true,
          defaultValue: "medico",
          showWhen: (values, record) => !record && values.tipo === "clinica",
          options: [{ value: "medico", label: "Médico(a)" }],
        },
        {
          name: "especialidade",
          label: "Especialidade",
          type: "select",
          required: true,
          showWhen: (values, record) =>
            !record && values.tipo === "clinica" && values.tipoClinica === "medico",
          options: data.specialties.map((item) => ({
            value: item.nome,
            label: item.nome,
          })),
        },
        {
          name: "crm",
          label: "CRM",
          required: true,
          showWhen: (values, record) =>
            !record && values.tipo === "clinica" && values.tipoClinica === "medico",
        },
        {
          name: "tipo",
          label: "Perfil atual",
          type: "readOnly",
          showWhen: (_values, record) => Boolean(record),
          displayValue: (_values, record) => userRole(record),
        },
        {
          name: "telefone",
          label: "Telefone",
          type: "tel",
          showWhen: (_values, record) =>
            Boolean(record) && record.tipoClinica !== "admin",
        },
      ],
    };
  }

  if (resource === "patients") {
    return {
      title: "Pacientes",
      description: "Perfis de pacientes existentes no banco de dados.",
      columns: [
        { key: "nome", label: "Nome" },
        { key: "email", label: "E-mail" },
        { key: "telefone", label: "Telefone" },
        {
          key: "dataNascimento",
          label: "Nascimento",
          render: (record) => record.dataNascimento || record.data_nascimento || "—",
        },
        { key: "status", label: "Status" },
      ],
      filterField: "status",
      filterOptions: valueOptions(data.patients, "status"),
      canDelete: true,
      fields: [
        { name: "nome", label: "Nome completo", required: true },
        { name: "email", label: "E-mail", type: "email" },
        { name: "telefone", label: "Telefone", type: "tel" },
        { name: "dataNascimento", label: "Data de nascimento", type: "date" },
        {
          name: "status",
          label: "Status",
          type: "select",
          defaultValue: "ativo",
          options: [
            { value: "ativo", label: "Ativo" },
            { value: "inativo", label: "Inativo" },
          ],
        },
      ],
    };
  }

  if (resource === "doctors") {
    return {
      title: "Médicos",
      description: "Perfis profissionais disponíveis na plataforma.",
      columns: [
        { key: "nome", label: "Nome" },
        { key: "especialidade", label: "Especialidade" },
        { key: "clinicaNome", label: "Clínica", render: (item) => item.clinicaNome || item.clinica || "—" },
        { key: "email", label: "E-mail" },
        { key: "status", label: "Status" },
      ],
      filterField: "especialidade",
      filterOptions: valueOptions(data.doctors, "especialidade"),
      canDelete: true,
      fields: [
        { name: "nome", label: "Nome completo", required: true },
        { name: "email", label: "E-mail", type: "email" },
        { name: "telefone", label: "Telefone", type: "tel" },
        { name: "especialidade", label: "Especialidade", required: true },
        {
          name: "especialidades",
          label: "Outras especialidades (JSON)",
          type: "json",
          help: "Informe nomes ou IDs que também existam no catálogo ativo.",
        },
        { name: "crm", label: "CRM" },
        {
          name: "crmValidado",
          label: "CRM validado",
          type: "select",
          defaultValue: "false",
          options: [
            { value: "false", label: "Não validado" },
            { value: "true", label: "Validado" },
          ],
          help: "Marque somente após conferir o CRM em fonte oficial. A especialidade precisa ser validada separadamente.",
        },
        { name: "clinicaNome", label: "Clínica" },
        {
          name: "agenda",
          label: "Agenda real (JSON)",
          type: "json",
          help: "Use duracaoConsultaMinutos, horariosSemana e bloqueios. Sem agenda válida, o sistema não oferece horários.",
        },
        {
          name: "status",
          label: "Status",
          type: "select",
          defaultValue: "ativo",
          options: [
            { value: "pendente_validacao", label: "Pendente de validação" },
            { value: "ativo", label: "Ativo" },
            { value: "inativo", label: "Inativo" },
          ],
          help: "Ative somente após conferir CRM, RQE e especialidade em fonte oficial.",
        },
      ],
    };
  }

  if (resource === "clinics") {
    return {
      title: "Clínicas",
      description: "Unidades de atendimento cadastradas no diretório.",
      columns: [
        { key: "nome", label: "Nome" },
        { key: "cnpj", label: "CNPJ" },
        { key: "telefone", label: "Telefone" },
        { key: "email", label: "E-mail" },
        { key: "status", label: "Status" },
      ],
      filterField: "status",
      filterOptions: valueOptions(data.clinics, "status"),
      canDelete: true,
      fields: [
        { name: "nome", label: "Nome da clínica", required: true },
        { name: "cnpj", label: "CNPJ" },
        { name: "email", label: "E-mail", type: "email" },
        { name: "telefone", label: "Telefone", type: "tel" },
        { name: "endereco", label: "Endereço" },
        { name: "cidade", label: "Cidade" },
        { name: "estado", label: "Estado" },
        { name: "cep", label: "CEP" },
        {
          name: "status",
          label: "Status",
          type: "select",
          defaultValue: "ativo",
          options: [
            { value: "ativo", label: "Ativa" },
            { value: "inativo", label: "Inativa" },
          ],
        },
      ],
    };
  }

  if (resource === "specialties") {
    return {
      title: "Especialidades",
      description: "Especialidades usadas no diretório e no matchmaking.",
      columns: [
        { key: "nome", label: "Nome" },
        { key: "descricao", label: "Descrição" },
        { key: "status", label: "Status" },
      ],
      filterField: "status",
      filterOptions: valueOptions(data.specialties, "status"),
      canDelete: true,
      fields: [
        { name: "nome", label: "Nome", required: true },
        { name: "descricao", label: "Descrição", type: "textarea" },
        {
          name: "status",
          label: "Status",
          type: "select",
          defaultValue: "ativo",
          options: [
            { value: "ativo", label: "Ativa" },
            { value: "inativo", label: "Inativa" },
          ],
        },
      ],
    };
  }

  if (resource === "appointments") {
    const appointmentStatusLabels = {
      agendado: "Agendado",
      confirmado: "Confirmado",
      concluido: "Concluído",
      cancelado: "Cancelado",
      pendente_confirmacao: "Solicitação pendente",
      recusado: "Recusado",
      reagendado: "Reagendado",
    };
    const appointmentStatusOptions = Object.entries(
      appointmentStatusLabels,
    ).map(([value, label]) => ({ value, label }));

    const patientNames = new Map(
      data.patients.map((item) => [String(item.id), item.nome]),
    );
    const doctorNames = new Map(
      data.doctors.map((item) => [String(item.id), item.nome]),
    );
    return {
      title: "Agendamentos",
      description: "Consultas registradas no backend CallMed.",
      columns: [
        {
          key: "pacienteNome",
          label: "Paciente",
          render: (record) =>
            record.pacienteNome ||
            patientNames.get(String(record.pacienteId)) ||
            record.paciente ||
            "—",
        },
        {
          key: "medicoNome",
          label: "Médico",
          render: (record) =>
            record.medicoNome ||
            doctorNames.get(String(record.medicoId)) ||
            record.medico ||
            "—",
        },
        {
          key: "data",
          label: "Data",
          render: (record) => (record.data ? formatDate(record.data) : "—"),
        },
        { key: "hora", label: "Horário" },
        {
          key: "status",
          label: "Status",
          render: (record) =>
            appointmentStatusLabels[String(record.status ?? "").toLowerCase()] ||
            record.status ||
            "—",
        },
      ],
      filterField: "status",
      filterOptions: appointmentStatusOptions,
      canDelete: true,
      fields: [
        {
          name: "pacienteId",
          label: "Paciente",
          type: "select",
          required: true,
          options: data.patients.map((item) => ({
            value: String(item.id),
            label: `${item.nome} · ${item.email || `ID ${item.id}`}`,
          })),
        },
        {
          name: "medicoId",
          label: "Médico",
          type: "select",
          required: true,
          options: data.doctors.map((item) => ({
            value: String(item.id),
            label: `${item.nome} · ${item.especialidade || "Sem especialidade"}`,
          })),
        },
        { name: "data", label: "Data", type: "date", required: true },
        { name: "hora", label: "Horário", type: "time", required: true },
        {
          name: "status",
          label: "Status",
          type: "select",
          defaultValue: "agendado",
          options: appointmentStatusOptions,
        },
      ],
    };
  }

  throw new Error("Seção administrativa inválida.");
}
