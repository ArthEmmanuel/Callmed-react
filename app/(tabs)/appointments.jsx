import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { ActivityIndicator, Alert, StyleSheet, Text, View } from "react-native";
import { apiRequest } from "../../src/mobile/api";
import { ActionButton, Card, Heading, Notice, Page } from "../../src/mobile/components";
import { useSession } from "../../src/mobile/SessionContext";
import { theme } from "../../src/mobile/theme";

function labelForRole(user) {
  return user?.tipo === "paciente" ? "Profissional" : "Paciente";
}

function statusLabel(status) {
  const normalized = String(status || "").toLocaleLowerCase("pt-BR");
  if (["pendente_confirmacao", "agendado", "pendente"].includes(normalized)) {
    return "Aguardando confirmação";
  }
  if (["confirmado", "confirmada"].includes(normalized)) return "Consulta confirmada";
  if (["cancelado", "cancelada"].includes(normalized)) return "Consulta cancelada";
  if (["reagendado", "reagendada"].includes(normalized)) return "Consulta reagendada";
  if (["concluido", "concluida", "concluído", "concluída"].includes(normalized)) {
    return "Consulta concluída";
  }
  return status || "Status não informado";
}

export default function AppointmentsScreen() {
  const { user } = useSession();
  const [appointments, setAppointments] = useState([]);
  const [busy, setBusy] = useState(true);
  const [changingId, setChangingId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadAppointments = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const records = await apiRequest("/agendamentos");
      setAppointments(Array.isArray(records) ? records : []);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    loadAppointments();
  }, [loadAppointments]));

  async function cancel(appointment) {
    const performCancel = async () => {
      setChangingId(appointment.id);
      setNotice("");
      setError("");
      try {
        const updated = await apiRequest(`/agendamentos/${encodeURIComponent(appointment.id)}`, {
          method: "PUT",
          body: JSON.stringify({ status: "cancelado" }),
        });
        setAppointments((current) => current.map((item) => item.id === appointment.id ? updated : item));
        setNotice("O agendamento foi cancelado.");
      } catch (requestError) {
        setError(requestError.message);
      } finally {
        setChangingId(null);
      }
    };

    if (typeof Alert.alert === "function") {
      Alert.alert("Cancelar consulta?", "A consulta será marcada como cancelada.", [
        { text: "Manter", style: "cancel" },
        { text: "Cancelar consulta", style: "destructive", onPress: performCancel },
      ]);
    } else {
      await performCancel();
    }
  }

  return (
    <Page>
      <Heading eyebrow="AGENDA" title="Consultas" description="Acompanhe seus próximos atendimentos e o histórico." />
      <Notice error>{error}</Notice>
      <Notice>{notice}</Notice>
      {busy ? <ActivityIndicator color={theme.colors.primary} size="large" /> : null}
      {!busy && !error && appointments.length === 0 && (
        <Card><Text style={styles.empty}>Você ainda não tem consultas agendadas.</Text></Card>
      )}
      {appointments.map((appointment) => {
        const canceled = ["cancelado", "cancelada"].includes(String(appointment.status || "").toLowerCase());
        return (
          <Card key={appointment.id}>
            <View style={styles.row}>
              <View style={styles.dateBlock}>
                <Text style={styles.date}>{appointment.data || "Data não informada"}</Text>
                <Text style={styles.time}>{appointment.hora || "Horário não informado"}</Text>
              </View>
              <Text style={[styles.status, canceled && styles.canceled]}>{statusLabel(appointment.status)}</Text>
            </View>
            <View style={styles.separator} />
            <Text style={styles.name}>
              {user?.tipo === "paciente" ? appointment.medicoNome : appointment.pacienteNome}
            </Text>
            <Text style={styles.detail}>
              {user?.tipo === "paciente"
                ? appointment.medicoEspecialidade || "Consulta"
                : `${labelForRole(user)} · CallMed`}
            </Text>
            {appointment.triagemId ? (
              <Text style={styles.detail}>Pré-triagem associada</Text>
            ) : null}
            {!canceled && (
              <ActionButton
                label="Cancelar consulta"
                loading={changingId === appointment.id}
                onPress={() => cancel(appointment)}
                secondary
              />
            )}
          </Card>
        );
      })}
    </Page>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  dateBlock: { flex: 1, gap: 5 },
  date: { color: theme.colors.text, fontSize: 16, fontWeight: "700" },
  time: { color: theme.colors.secondary, fontSize: 14 },
  status: { borderRadius: 18, paddingHorizontal: 10, paddingVertical: 6, color: "#147253", backgroundColor: theme.colors.successSoft, fontSize: 13, fontWeight: "600", textTransform: "capitalize" },
  canceled: { color: theme.colors.error, backgroundColor: theme.colors.errorSoft },
  separator: { height: 1, backgroundColor: theme.colors.border },
  name: { color: theme.colors.text, fontSize: 17, fontWeight: "700" },
  detail: { color: theme.colors.secondary, fontSize: 14 },
  empty: { color: theme.colors.secondary, fontSize: 16, lineHeight: 23, textAlign: "center" },
});
