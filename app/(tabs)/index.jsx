import { useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { apiRequest } from "../../src/mobile/api";
import { ActionButton, Card, Field, Heading, Notice, Page } from "../../src/mobile/components";
import { useSession } from "../../src/mobile/SessionContext";
import { theme } from "../../src/mobile/theme";
import { getTomorrowDate } from "../../src/mobile/dates";

const HOURS = ["08:00", "09:00", "10:00", "11:00", "14:00", "15:00", "16:00", "17:00"];

export default function HomeScreen() {
  const { user } = useSession();
  const isPatient = user?.tipo === "paciente";
  const [need, setNeed] = useState("");
  const [symptoms, setSymptoms] = useState("");
  const [date, setDate] = useState(getTomorrowDate);
  const [hour, setHour] = useState(HOURS[0]);
  const [results, setResults] = useState([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [bookingId, setBookingId] = useState(null);
  const [bookingMessage, setBookingMessage] = useState("");

  async function search(event) {
    event?.preventDefault?.();
    setError("");
    setMessage("");
    setBookingMessage("");
    if (!need.trim()) {
      setError("Descreva brevemente o que você está procurando.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError("Informe a data no formato AAAA-MM-DD.");
      return;
    }

    setBusy(true);
    try {
      const response = await apiRequest("/matchmaking", {
        method: "POST",
        body: JSON.stringify({
          pacienteId: user.id,
          necessidade: need.trim(),
          sintomas: symptoms.split(",").map((item) => item.trim()).filter(Boolean),
          data: date,
          hora: hour,
        }),
      });
      setResults(Array.isArray(response?.recomendacoes) ? response.recomendacoes : []);
      setMessage(response?.triagem?.mensagem || "Recomendações carregadas.");
      if (!response?.recomendacoes?.length) {
        setMessage("Não encontrei profissionais ativos compatíveis. Você pode tentar outra especialidade.");
      }
    } catch (requestError) {
      setError(requestError.message);
      setResults([]);
    } finally {
      setBusy(false);
    }
  }

  async function book(doctor) {
    setError("");
    setBookingMessage("");
    setBookingId(doctor.id);
    try {
      const params = new URLSearchParams({ data: date, hora });
      const availability = await apiRequest(
        `/medicos/${encodeURIComponent(doctor.id)}/disponibilidade?${params}`,
      );
      if (!availability?.horarios?.some((slot) => slot.hora === hour && slot.disponivel)) {
        throw new Error("Esse horário não está mais disponível. Atualize a busca e escolha outro.");
      }
      await apiRequest("/agendamentos", {
        method: "POST",
        body: JSON.stringify({
          pacienteId: user.id,
          medicoId: doctor.id,
          data: date,
          hora,
        }),
      });
      setBookingMessage(`Consulta com ${doctor.nome} agendada para ${date} às ${hour}.`);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBookingId(null);
    }
  }

  return (
    <Page>
      <Heading
        eyebrow="CALLMED"
        title={`Olá, ${user?.nome?.trim()?.split(/\s+/)[0] || "bem-vindo(a)"}.`}
        description={isPatient
          ? "Encontre um profissional e organize seu próximo atendimento."
          : "Acompanhe seus atendimentos e mantenha seu perfil atualizado."}
      />
      {isPatient ? (
        <Card>
          <Text style={styles.sectionTitle}>Encontre o profissional certo</Text>
          <Text style={styles.helper}>
            As recomendações usam a necessidade descrita e a disponibilidade consultada na API.
          </Text>
          <Field label="O que você está procurando?" onChangeText={setNeed} placeholder="Ex.: consulta de rotina, dor no joelho" value={need} />
          <Field label="Sintomas ou detalhes (opcional)" onChangeText={setSymptoms} placeholder="Separe por vírgula" value={symptoms} />
          <Field autoCapitalize="none" label="Data (AAAA-MM-DD)" onChangeText={setDate} placeholder="AAAA-MM-DD" value={date} />
          <View style={styles.hourRow}>
            {HOURS.map((item) => (
              <Text
                accessibilityRole="button"
                accessibilityState={{ selected: hour === item }}
                key={item}
                onPress={() => setHour(item)}
                style={[styles.hour, hour === item && styles.selectedHour]}
              >
                {item}
              </Text>
            ))}
          </View>
          <ActionButton label="Buscar profissionais" loading={busy} onPress={search} />
          <Notice error>{error}</Notice>
          <Notice>{message}</Notice>
          <Notice>{bookingMessage}</Notice>
        </Card>
      ) : (
        <Card>
          <Text style={styles.sectionTitle}>Sua área profissional</Text>
          <Text style={styles.helper}>
            Sua agenda apresenta consultas vinculadas ao seu perfil. Use a aba Agenda para conferir ou atualizar seus atendimentos.
          </Text>
        </Card>
      )}

      {busy && <ActivityIndicator color={theme.colors.primary} size="large" />}
      {results.map((doctor) => (
        <Card key={doctor.id}>
          <View style={styles.doctorHeader}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{doctor.nome?.trim()?.[0]?.toUpperCase() || "M"}</Text>
            </View>
            <View style={styles.doctorName}>
              <Text style={styles.sectionTitle}>{doctor.nome}</Text>
              <Text style={styles.specialty}>{doctor.especialidade}</Text>
            </View>
          </View>
          {doctor.crm ? <Text style={styles.helper}>CRM {doctor.crm}</Text> : null}
          <Text style={styles.compatibility}>Compatibilidade: {Math.min(99, doctor.score || 0)}%</Text>
          <ActionButton
            label={`Agendar ${date} às ${hour}`}
            loading={bookingId === doctor.id}
            onPress={() => book(doctor)}
          />
        </Card>
      ))}
      <Text style={styles.disclaimer}>
        As recomendações são preliminares e não substituem avaliação profissional. Se houver sintomas graves ou risco imediato, procure um serviço de emergência.
      </Text>
    </Page>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { color: theme.colors.text, fontSize: 18, fontWeight: "700" },
  helper: { color: theme.colors.secondary, fontSize: 14, lineHeight: 20 },
  hourRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  hour: { overflow: "hidden", borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius.small, paddingHorizontal: 10, paddingVertical: 9, color: theme.colors.text, backgroundColor: theme.colors.surface, fontSize: 14 },
  selectedHour: { borderColor: theme.colors.primary, color: theme.colors.primaryDark, backgroundColor: theme.colors.primarySoft },
  doctorHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 48, height: 48, alignItems: "center", justifyContent: "center", borderRadius: 16, backgroundColor: theme.colors.primarySoft },
  avatarText: { color: theme.colors.primaryDark, fontSize: 20, fontWeight: "700" },
  doctorName: { flex: 1, gap: 4 },
  specialty: { color: theme.colors.primaryDark, fontSize: 15, fontWeight: "600" },
  compatibility: { color: theme.colors.success, fontSize: 14, fontWeight: "700" },
  disclaimer: { paddingHorizontal: 4, color: theme.colors.secondary, fontSize: 13, lineHeight: 20 },
});
