import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { apiRequest } from "../../src/mobile/api";
import { ActionButton, Card, Field, Heading, Notice, Page } from "../../src/mobile/components";
import { useSession } from "../../src/mobile/SessionContext";
import { theme } from "../../src/mobile/theme";
import { getTomorrowDate } from "../../src/mobile/dates";
import { appointmentRequestKey, createRequestId } from "../../src/utils/requestId";

export default function TriageScreen() {
  const { user } = useSession();
  const isPatient = user?.tipo === "paciente";
  const [conversation, setConversation] = useState(null);
  const [message, setMessage] = useState("");
  const [recommendations, setRecommendations] = useState([]);
  const [selectedSpecialty, setSelectedSpecialty] = useState("");
  const [appointmentDate, setAppointmentDate] = useState(getTomorrowDate);
  const [selectedHours, setSelectedHours] = useState({});
  const [availability, setAvailability] = useState({});
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [busy, setBusy] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [bookingId, setBookingId] = useState(null);
  const requestInFlightRef = useRef(false);
  const pendingMessageRequestRef = useRef({ text: "", id: "" });
  const appointmentRequestIdsRef = useRef(new Map());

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
    if (!selectedSpecialty) {
      setRecommendations([]);
      return undefined;
    }
    let active = true;
    async function findProfessionals() {
      setBusy(true);
      setError("");
      setNotice("");
      setRecommendations([]);
      try {
        const payload = {
          modo: "pre_triagem",
          triagemId: conversation.id,
          especialidade: selectedSpecialty,
        };
        const result = await apiRequest("/matchmaking", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        if (active) {
          setRecommendations(Array.isArray(result?.recomendacoes) ? result.recomendacoes : []);
          if (!result?.recomendacoes?.length) {
            setNotice(`Não encontramos profissionais ativos em ${selectedSpecialty} no momento. Você pode tentar outra especialidade sugerida.`);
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
  }, [conversation?.estado, conversation?.id, isPatient, selectedSpecialty, user?.id]);

  useEffect(() => {
    const preferredDate = conversation?.preferencias?.data_desejada;
    if (preferredDate) setAppointmentDate(preferredDate);
  }, [conversation?.id, conversation?.preferencias?.data_desejada]);

  useEffect(() => {
    if (!isPatient || !recommendations.length || !appointmentDate) {
    setAvailability({});
    setAvailabilityLoading(false);
    return undefined;
    }

    let active = true;
    setAvailabilityLoading(true);
    Promise.all(
    recommendations.map(async (doctor) => {
      try {
        const query = new URLSearchParams({ data: appointmentDate });
        const result = await apiRequest(
          `/medicos/${encodeURIComponent(doctor.id)}/disponibilidade?${query}`,
        );
        return [doctor.id, result];
      } catch (requestError) {
        return [
          doctor.id,
          { error: requestError.message, horarios: [] },
        ];
      }
    }),
    )
    .then((entries) => {
      if (active) setAvailability(Object.fromEntries(entries));
    })
    .finally(() => {
      if (active) setAvailabilityLoading(false);
    });

    return () => { active = false; };
  }, [appointmentDate, isPatient, recommendations]);

  async function sendMessage() {
    const text = message.trim();
    if (
      requestInFlightRef.current ||
      !text ||
      !conversation ||
      sending
    ) return;
    requestInFlightRef.current = true;
    setError("");
    setNotice("");
    setSending(true);
    setMessage("");
    if (pendingMessageRequestRef.current.text !== text) {
      pendingMessageRequestRef.current = {
        text,
        id: createRequestId(),
      };
    }
    try {
      const result = await apiRequest(
        `/triagem/conversas/${encodeURIComponent(conversation.id)}/mensagens`,
        {
          method: "POST",
          body: JSON.stringify({
            mensagem: text,
            clientMessageId: pendingMessageRequestRef.current.id,
          }),
        },
      );
      setConversation(result);
      pendingMessageRequestRef.current = { text: "", id: "" };
    } catch (requestError) {
      setMessage(text);
      setError(requestError.message);
    } finally {
      requestInFlightRef.current = false;
      setSending(false);
    }
  }

  async function book(doctor, hour) {
    setBookingId(doctor.id);
    setError("");
    setNotice("");
    const requestKey = appointmentRequestKey(
      conversation.pacienteId || user.id,
      doctor.id,
      appointmentDate,
      hour,
    );
    const clientRequestId =
      appointmentRequestIdsRef.current.get(requestKey) || createRequestId();
    appointmentRequestIdsRef.current.set(requestKey, clientRequestId);
    try {
      await apiRequest("/agendamentos", {
        method: "POST",
        body: JSON.stringify({
          pacienteId: conversation.pacienteId || user.id,
          medicoId: doctor.id,
          data: appointmentDate,
          hora: hour.hora,
          clinicaId: hour.clinicaId,
          triagemId: conversation.id,
          clientRequestId,
        }),
      });
      appointmentRequestIdsRef.current.delete(requestKey);
      setNotice(`Solicitação enviada para ${doctor.nome} em ${appointmentDate} às ${hour.hora}. Aguarde a confirmação da clínica ou do profissional.`);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBookingId(null);
    }
  }

  async function startNewConversation() {
    if (requestInFlightRef.current) return;
    requestInFlightRef.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    setRecommendations([]);
    setSelectedSpecialty("");
    setSelectedHours({});
    try {
      const result = await apiRequest("/triagem/conversas", {
        method: "POST",
        body: JSON.stringify({}),
      });
      setConversation(result);
      pendingMessageRequestRef.current = { text: "", id: "" };
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      requestInFlightRef.current = false;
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
        <Text style={styles.safetyNote}>
          Responda com suas palavras. Você pode acrescentar sintomas ou corrigir o que contou antes.
        </Text>
        {conversation?.motor_interpretacao && (
          <Text style={styles.safetyNote}>
            {conversation.motor_interpretacao.provedor === "aguardando_consentimento"
              ? "Interpretação externa aguarda seu consentimento"
              : `Interpretação ativa: ${conversation.motor_interpretacao.provedor}`}
            {conversation.motor_interpretacao.modelo
              ? ` · ${conversation.motor_interpretacao.modelo}`
              : ""}
          </Text>
        )}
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
            {conversation?.estado !== "urgent_referral" && conversation?.estado !== "pending_matchmaking" && conversation?.estado !== "completed" && (
              <>
                <Field
                  label="Sua resposta"
                  multiline
                  onChangeText={setMessage}
                  onSubmitEditing={sendMessage}
                  placeholder="Escreva sua mensagem"
                  returnKeyType="send"
                  value={message}
                />
                <ActionButton
                  label={error ? "Tentar novamente" : "Enviar resposta"}
                  loading={sending}
                  onPress={sendMessage}
                />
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
          <Text style={styles.cardTitle}>Especialidades relacionadas ao seu relato</Text>
          {(conversation.especialidades_sugeridas.sugeridas_com_id?.length
            ? conversation.especialidades_sugeridas.sugeridas_com_id
            : conversation.especialidades_sugeridas.sugeridas_preliminarmente.map(
                (nome) => ({ id: nome, nome }),
              )
          ).map((specialty) => (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{
                selected: selectedSpecialty === String(specialty.id ?? specialty.nome),
              }}
              key={specialty.id || specialty.nome}
              onPress={() =>
                setSelectedSpecialty(String(specialty.id ?? specialty.nome))
              }
              style={[
                styles.hour,
                selectedSpecialty === String(specialty.id ?? specialty.nome) &&
                  styles.selectedHour,
              ]}
            >
              <Text style={styles.specialty}>{specialty.nome}</Text>
              <Text style={styles.safetyNote}>
                {conversation.especialidades_sugeridas.justificativas?.find(
                  (item) => item.especialidade === specialty.nome,
                )?.justificativa || "Associação preliminar baseada no relato confirmado."}
              </Text>
            </Pressable>
          ))}
          <Text style={styles.safetyNote}>Escolha uma opção para buscar profissionais cadastrados. As associações são preliminares e não constituem diagnóstico.</Text>
        </Card>
      )}

      {recommendations.length > 0 && (
        <Card>
          <Text style={styles.cardTitle}>Profissionais cadastrados na especialidade</Text>
          <Field autoCapitalize="none" label="Data (AAAA-MM-DD)" onChangeText={setAppointmentDate} value={appointmentDate} />
          {recommendations.map((doctor) => (
            <View key={doctor.id} style={styles.doctorCard}>
              <Text style={styles.cardTitle}>{doctor.nome}</Text>
              <Text style={styles.specialty}>{doctor.especialidade}</Text>
              {doctor.crm ? <Text style={styles.safetyNote}>CRM {doctor.crm}</Text> : null}
              {availabilityLoading ? (
                <Text accessibilityLiveRegion="polite" style={styles.safetyNote}>Consultando horários...</Text>
              ) : availability[doctor.id]?.error ? (
                <Notice error>{availability[doctor.id].error}</Notice>
              ) : (
                <>
                  <Text style={styles.safetyNote}>Horários consultados na agenda cadastrada para {appointmentDate}:</Text>
                  <View style={styles.hours}>
                    {(availability[doctor.id]?.horarios || [])
                      .filter((slot) => slot.disponivel)
                      .map((slot) => {
                        const slotKey = `${slot.hora}|${slot.clinicaId || ""}`;
                        const selected = selectedHours[doctor.id] || "";
                        return (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityState={{ selected: selected === slotKey }}
                            key={slotKey}
                            onPress={() => setSelectedHours((current) => ({
                              ...current,
                              [doctor.id]: slotKey,
                            }))}
                            style={[styles.hour, selected === slotKey && styles.selectedHour]}
                          >
                            <Text style={styles.specialty}>{slot.hora}{slot.clinicaNome ? ` · ${slot.clinicaNome}` : ""}</Text>
                          </Pressable>
                        );
                      })}
                  </View>
                  {(availability[doctor.id]?.horarios || []).every((slot) => !slot.disponivel) && (
                    <Text style={styles.safetyNote}>
                      {availability[doctor.id]?.estado === "agenda_nao_cadastrada"
                        ? "Este profissional ainda não tem uma agenda real cadastrada."
                        : "Não há horários disponíveis cadastrados para esta data."}
                    </Text>
                  )}
                  {(() => {
                    const availableSlots = (availability[doctor.id]?.horarios || [])
                      .filter((slot) => slot.disponivel);
                    const selectedKey = selectedHours[doctor.id];
                    const selectedSlot = availableSlots.find(
                      (slot) => `${slot.hora}|${slot.clinicaId || ""}` === selectedKey,
                    ) || availableSlots[0];
                    return selectedSlot ? (
                      <ActionButton
                        label={`Confirmar ${selectedSlot.hora}`}
                        loading={bookingId === doctor.id}
                        onPress={() => book(doctor, selectedSlot)}
                      />
                    ) : null;
                  })()}
                </>
              )}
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
