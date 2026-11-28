import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { apiRequest } from "./api";
import { ActionButton, Card, Heading, Notice, Page } from "./components";
import { useSession } from "./SessionContext";
import { theme } from "./theme";

const SECTIONS = [
  { id: "overview", label: "Visão geral" },
  { id: "users", label: "Usuários" },
  { id: "doctors", label: "Profissionais" },
  { id: "clinics", label: "Clínicas" },
  { id: "appointments", label: "Consultas" },
];

const EMPTY_DATA = {
  users: [],
  patients: [],
  doctors: [],
  clinics: [],
  appointments: [],
};

function listForSection(data, section) {
  if (section === "users") return data.users;
  if (section === "doctors") return data.doctors;
  if (section === "clinics") return data.clinics;
  if (section === "appointments") return data.appointments;
  return [];
}

function recordLabel(record, section) {
  if (section === "appointments") {
    return {
      title: `${record.pacienteNome || "Paciente"} · ${record.medicoNome || "Profissional"}`,
      detail: `${record.data || "Data não informada"} ${record.hora || ""} · ${record.status || "Status não informado"}`,
    };
  }
  if (section === "users") {
    const role =
      record.tipo === "admin" || record.tipoClinica === "admin"
        ? "Administrador"
        : record.tipo === "paciente"
          ? "Paciente"
          : "Profissional";
    return { title: record.nome || "Nome não informado", detail: `${role} · ${record.email || "E-mail não informado"}` };
  }
  if (section === "doctors") {
    return {
      title: record.nome || "Nome não informado",
      detail: `${record.especialidade || "Especialidade não informada"} · ${record.status || "Status não informado"}`,
    };
  }
  return {
    title: record.nome || "Nome não informado",
    detail: `${record.email || "E-mail não informado"} · ${record.status || "Status não informado"}`,
  };
}

export default function AdminDashboard() {
  const { user, logout } = useSession();
  const router = useRouter();
  const [data, setData] = useState(EMPTY_DATA);
  const [section, setSection] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [users, patients, doctors, clinics, appointments] = await Promise.all([
        apiRequest("/usuarios"),
        apiRequest("/pacientes"),
        apiRequest("/medicos"),
        apiRequest("/clinicas"),
        apiRequest("/agendamentos"),
      ]);
      if (![users, patients, doctors, clinics, appointments].every(Array.isArray)) {
        throw new Error("A API retornou dados administrativos em formato inválido.");
      }
      setData({ users, patients, doctors, clinics, appointments });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function handleLogout() {
    await logout();
    router.replace("/login");
  }

  const pendingCount = data.appointments.filter((item) =>
    /pendente|aguardando/i.test(String(item.status || "")),
  ).length;
  const stats = [
    ["Usuários", data.users.length],
    ["Pacientes", data.patients.length],
    ["Profissionais", data.doctors.length],
    ["Clínicas", data.clinics.length],
    ["Consultas", data.appointments.length],
    ["Solicitações pendentes", pendingCount],
  ];
  const records = listForSection(data, section);

  return (
    <Page>
      <Heading
        eyebrow="CALLMED · ADMINISTRAÇÃO"
        title={`Olá, ${user?.nome?.trim()?.split(/\s+/)[0] || "Administrador"}.`}
        description="Acompanhamento administrativo com dados carregados da API."
      />
      <View style={styles.actions}>
        <ActionButton label="Atualizar dados" loading={loading} onPress={refresh} secondary />
        <ActionButton label="Sair da conta" onPress={handleLogout} secondary />
      </View>
      <Notice error>{error}</Notice>
      <View style={styles.navigation}>
        {SECTIONS.map((item) => (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: section === item.id }}
            key={item.id}
            onPress={() => setSection(item.id)}
            style={[styles.navItem, section === item.id && styles.navItemSelected]}
          >
            <Text style={[styles.navText, section === item.id && styles.navTextSelected]}>
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>
      {loading ? (
        <ActivityIndicator color={theme.colors.primary} size="large" />
      ) : error ? (
        <Card>
          <Text style={styles.body}>Não foi possível carregar os dados administrativos.</Text>
          <ActionButton label="Tentar novamente" onPress={refresh} />
        </Card>
      ) : section === "overview" ? (
        <View style={styles.stats}>
          {stats.map(([label, count]) => (
            <Card key={label} style={styles.statCard}>
              <Text style={styles.statValue}>{count}</Text>
              <Text style={styles.body}>{label}</Text>
            </Card>
          ))}
        </View>
      ) : records.length ? (
        records.map((record, index) => {
          const item = recordLabel(record, section);
          return (
            <Card key={record.id ?? `${section}-${index}`}>
              <Text style={styles.recordTitle}>{item.title}</Text>
              <Text style={styles.body}>{item.detail}</Text>
            </Card>
          );
        })
      ) : (
        <Card>
          <Text style={styles.body}>Não há registros nesta área no momento.</Text>
        </Card>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  actions: { gap: 8 },
  navigation: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  navItem: {
    minHeight: 40,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.medium,
    paddingHorizontal: 12,
    backgroundColor: theme.colors.surface,
  },
  navItemSelected: { borderColor: theme.colors.primary, backgroundColor: theme.colors.primarySoft },
  navText: { color: theme.colors.secondary, fontSize: 13, fontWeight: "600" },
  navTextSelected: { color: theme.colors.primaryDark },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  statCard: { flexGrow: 1, flexBasis: "45%" },
  statValue: { color: theme.colors.primaryDark, fontSize: 24, fontWeight: "800" },
  recordTitle: { color: theme.colors.text, fontSize: 16, fontWeight: "700" },
  body: { color: theme.colors.secondary, fontSize: 14, lineHeight: 20 },
});
