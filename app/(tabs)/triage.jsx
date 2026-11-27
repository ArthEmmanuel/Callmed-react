import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { apiRequest } from "../../src/mobile/api";
import { ActionButton, Card, Field, Heading, Notice, Page } from "../../src/mobile/components";
import { useSession } from "../../src/mobile/SessionContext";
import { theme } from "../../src/mobile/theme";
import { getTomorrowDate } from "../../src/mobile/dates";

const HOURS = ["08:00", "09:00", "10:00", "11:00", "14:00", "15:00", "16:00", "17:00"];

export default function TriageScreen() {
  const { user } = useSession();
  const isPatient = user?.tipo === "paciente";
  const [conversation, setConversation] = useState(null);
  const [message, setMessage] = useState("");
  const [recommendations, setRecommendations] = useState([]);
  const [appointmentDate, setAppointmentDate] = useState(getTomorrowDate);
  const [hour, setHour] = useState(HOURS[0]);
  const [busy, setBusy] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [bookingId, setBookingId] = useState(null);

  const messages = useMemo(
    () => (Array.isArray(conversation?.mensagens) ? conversation.mensagens : []),
    [conversation],
  );

  useEffect(() => {
    if (!isPatient) {
      setBusy(false);
      return undefined;
    }
    let active = true;
    async function loadConversation() {
      try {
        const history = await apiRequest("/triagem/conversas");
        const latest = Array.isArray(history) ? history[0] : null;
        const current = latest || await apiRequest("/triagem/conversas", {
          method: "POST",
          body: JSON.stringify({}),
        });
        if (active) setConversation(current);
      } catch (requestError) {
        if (active) setError(requestError.message);
      } finally {
        if (active) setBusy(false);
      }
    }
    loadConversation();
    return () => { active = false; };
  }, [isPatient]);

  useEffect(() => {
    if (!isPatient || conversation?.estado !== "pending_matchmaking") return undefined;
    let active = true;
    async function findProfessionals() {
      setBusy(true);
      setError("");
      try {
        const details = conversation.matchmaking?.entrada || {};
        const symptoms = details.sintomas?.sintomas_associados || [];
        const result = await apiRequest("/matchmaking", {
          method: "POST",
          body: JSON.stringify({
            pacienteId: user.id,
            necessidade: details.queixa_principal || "avaliação profissional",
            sintomas: Array.isArray(symptoms) ? symptoms : [],
          }),
        });
        if (active) {
          setRecommendations(Array.isArray(result?.recomendacoes) ? result.recomendacoes : []);
          if (!result?.recomendacoes?.length) {
            setNotice("A pré-triagem foi salva, mas não encontrei profissionais compatíveis no cadastro atual.");
          }
        }
      } catch (requestError) {
        if (active) setError(requestError.message);
      } finally {
        if (active) setBusy(false);
      }
    }
    findProfessionals();
    return () => { active = false; };
  }, [conversation, isPatient, user?.id]);

  async function sendMessage() {
    const text = message.trim();
    if (!text || !conversation || sending) return;
    setError("");
    setNotice("");
    setSending(true);
    setMessage("");
    try {
      const result = await apiRequest(
        `/triagem/conversas/${encodeURIComponent(conversation.id)}/mensagens`,
        { method: "POST", body: JSON.stringify({ mensagem: text }) },
      );
      setConversation(result);
    } catch (requestError) {
      setMessage(text);
      setError(requestError.message);
    } finally {
      setSending(false);
    }
  }

  async function book(doctor) {
    setBookingId(doctor.id);
    setError("");
    setNotice("");
    try {
      const query = new URLSearchParams({ data: appointmentDate, hora: hour });
      const availability = await apiRequest(
        `/medicos/${encodeURIComponent(doctor.id)}/disponibilidade?${query}`,
      );
      if (!availability?.horarios?.some((slot) => slot.hora === hour && slot.disponivel)) {
        throw new Error("Esse horário não está mais disponível. Escolha outro.");
      }
      await apiRequest("/agendamentos", {
        method: "POST",
        body: JSON.stringify({
          pacienteId: user.id,
          medicoId: doctor.id,
          data: appointmentDate,
          hora: hour,
        }),
      });
      setNotice(`Consulta com ${doctor.nome} agendada para ${appointmentDate} às ${hour}.`);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBookingId(null);
    }
  }

  async function startNewConversation() {
    setBusy(true);
    setError("");
    setNotice("");
    setRecommendations([]);
    try {
      const result = await apiRequest("/triagem/conversas", {
        method: "POST",
        body: JSON.stringify({}),
      });
      setConversation(result);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  if (!isPatient) {
    return (
      <Page>
        <Heading eyebrow="PRÉ-TRIAGEM" title="Área do paciente" description="A pré-triagem conversacional é disponibilizada para pacientes autenticados." />
      </Page>
    );
  }

  return (
    <Page>
      <Heading
        eyebrow="PRÉ-TRIAGEM"
        title="Vamos organizar o que você está sentindo"
        description="A conversa salva seu relato e pode sugerir uma especialidade preliminar."
      />
      <Notice error>{error}</Notice>
      <Notice>{notice}</Notice>
      <Card>
        <Text style={styles.safetyNote}>
          Assistente automatizado: não faz diagnóstico nem recomenda medicamentos. Se sentir risco imediato, procure emergência ou ligue 192 no Brasil.
        </Text>
        {busy && !conversation ? (
          <ActivityIndicator color={theme.colors.primary} size="large" />
        ) : (
          <>
            <ScrollView contentContainerStyle={styles.messageList} style={styles.chat}>
              {messages.map((item, index) => {
                const isUser = item.papel === "user";
                return (
                  <View key={`${item.papel}-${index}`} style={[styles.messageBubble, isUser ? styles.userBubble : styles.assistantBubble]}>
                    <Text style={[styles.messageText, isUser && styles.userText]}>{item.conteudo}</Text>
                  </View>
                );
              })}
            </ScrollView>
            {conversation?.estado !== "urgent_referral" && conversation?.estado !== "pending_matchmaking" && (
              <>
                <Field label="Sua resposta" multiline onChangeText={setMessage} placeholder="Escreva sua mensagem" value={message} />
                <ActionButton label="Enviar resposta" loading={sending} onPress={sendMessage} />
              </>
            )}
          </>
        )}
        {conversation && (
          <Pressable onPress={startNewConversation} style={styles.newConversation}>
            <Text style={styles.newConversationText}>Iniciar outra pré-triagem</Text>
          </Pressable>
        )}
      </Card>

      {conversation?.especialidades_sugeridas?.sugeridas_preliminarmente?.length > 0 && (
        <Card>
          <Text style={styles.cardTitle}>Possíveis especialidades</Text>
          {conversation.especialidades_sugeridas.sugeridas_preliminarmente.map((specialty) => (
            <Text key={specialty} style={styles.specialty}>• {specialty}</Text>
          ))}
          <Text style={styles.safetyNote}>Sugestões iniciais registradas pela triagem por regras; não constituem diagnóstico.</Text>
        </Card>
      )}

      {recommendations.length > 0 && (
        <Card>
          <Text style={styles.cardTitle}>Profissionais compatíveis</Text>
          <Field autoCapitalize="none" label="Data (AAAA-MM-DD)" onChangeText={setAppointmentDate} value={appointmentDate} />
          <View style={styles.hours}>
            {HOURS.map((item) => (
              <Text accessibilityRole="button" accessibilityState={{ selected: hour === item }} key={item} onPress={() => setHour(item)} style={[styles.hour, hour === item && styles.selectedHour]}>
                {item}
              </Text>
            ))}
          </View>
          {recommendations.map((doctor) => (
            <View key={doctor.id} style={styles.doctorCard}>
              <Text style={styles.cardTitle}>{doctor.nome}</Text>
              <Text style={styles.specialty}>{doctor.especialidade}</Text>
              {doctor.crm ? <Text style={styles.safetyNote}>CRM {doctor.crm}</Text> : null}
              <ActionButton label={`Agendar ${hour}`} loading={bookingId === doctor.id} onPress={() => book(doctor)} />
            </View>
          ))}
        </Card>
      )}
      {busy && conversation?.estado === "pending_matchmaking" ? <ActivityIndicator color={theme.colors.primary} /> : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  safetyNote: { color: theme.colors.secondary, fontSize: 13, lineHeight: 20 },
  chat: { maxHeight: 330 },
  messageList: { gap: 10, paddingVertical: 4 },
  messageBubble: { maxWidth: "90%", borderRadius: theme.radius.medium, padding: 12 },
  assistantBubble: { alignSelf: "flex-start", backgroundColor: theme.colors.mutedSurface },
  userBubble: { alignSelf: "flex-end", backgroundColor: theme.colors.primary },
  messageText: { color: theme.colors.text, fontSize: 15, lineHeight: 21 },
  userText: { color: theme.colors.surface },
  newConversation: { alignSelf: "center", minHeight: 42, justifyContent: "center", paddingHorizontal: 10 },
  newConversationText: { color: theme.colors.primaryDark, fontSize: 14, fontWeight: "700" },
  cardTitle: { color: theme.colors.text, fontSize: 17, fontWeight: "700" },
  specialty: { color: theme.colors.primaryDark, fontSize: 15, lineHeight: 22 },
  hours: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  hour: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius.small, paddingHorizontal: 10, paddingVertical: 9, color: theme.colors.text, fontSize: 14 },
  selectedHour: { borderColor: theme.colors.primary, backgroundColor: theme.colors.primarySoft },
  doctorCard: { gap: 8, borderTopWidth: 1, borderTopColor: theme.colors.border, paddingTop: 14 },
});
