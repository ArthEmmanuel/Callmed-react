import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { apiRequest } from "../../src/mobile/api";
import { ActionButton, Card, Field, Heading, Notice, Page } from "../../src/mobile/components";
import { useSession } from "../../src/mobile/SessionContext";
import { theme } from "../../src/mobile/theme";
import { roleLabel, userRole } from "../../src/utils/user.js";

export default function ProfileScreen() {
  const { user, logout } = useSession();
  const [name, setName] = useState(user?.nome || "");
  const [email, setEmail] = useState(user?.email || "");
  const [phone, setPhone] = useState(user?.telefone || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [notifications, setNotifications] = useState([]);
  const [notificationCount, setNotificationCount] = useState(0);
  const [notificationError, setNotificationError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest("/notificacoes"),
      apiRequest("/notificacoes/nao-lidas"),
    ])
      .then(([records, count]) => {
        if (!active) return;
        setNotifications(Array.isArray(records) ? records : []);
        setNotificationCount(Number(count?.nao_lidas || 0));
      })
      .catch((error) => {
        if (active) setNotificationError(error.message);
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  async function markAllNotifications() {
    setNotificationError("");
    try {
      await apiRequest("/notificacoes", { method: "PUT" });
      setNotifications((current) =>
        current.map((item) => ({ ...item, lida: true })),
      );
      setNotificationCount(0);
      setNotice("Todas as notificações foram marcadas como lidas.");
    } catch (error) {
      setNotificationError(error.message);
    }

    async function markNotificationRead(notification) {
      if (notification.lida) return;
      setNotificationError("");
      try {
        await apiRequest(
          `/notificacoes/${encodeURIComponent(notification.id)}/lida`,
          { method: "PATCH" },
        );
        setNotifications((current) =>
          current.map((item) =>
            item.id === notification.id
              ? { ...item, lida: true, lidaEm: new Date().toISOString() }
              : item,
          ),
        );
        setNotificationCount((current) => Math.max(0, current - 1));
      } catch (error) {
        setNotificationError(error.message);
      }
    }
  }

  async function saveProfile() {
    setError("");
    setNotice("");
    if (!name.trim() || !email.trim()) {
      setError("Nome e e-mail são obrigatórios.");
      return;
    }
    setBusy(true);
    try {
      const updated = await apiRequest(`/perfil/${encodeURIComponent(user.id)}`, {
        method: "PUT",
        body: JSON.stringify({
          nome: name.trim(),
          email: email.trim(),
          telefone: phone.trim(),
        }),
      });
      setName(updated.nome || "");
      setEmail(updated.email || "");
      setPhone(updated.telefone || "");
      setNotice("Perfil atualizado.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page>
      <Heading eyebrow="PERFIL" title="Seus dados" description="Atualize as informações da sua conta CallMed." />
      <Notice error>{error}</Notice>
      <Notice>{notice}</Notice>
      <Card>
        <Text style={styles.role}>Notificações não lidas: {notificationCount}</Text>
        {notificationError ? <Notice error>{notificationError}</Notice> : null}
        {notifications.length === 0 ? (
          <Text style={styles.role}>Você não possui notificações no momento.</Text>
        ) : (
          notifications.slice(0, 10).map((item) => (
            <Pressable
              accessibilityRole="button"
              key={item.id}
              onPress={() => markNotificationRead(item)}
              style={[
                styles.notificationRow,
                !item.lida && styles.notificationUnread,
              ]}
            >
              <Text style={styles.notificationTitle}>{item.titulo}</Text>
              <Text style={styles.role}>{item.mensagem}</Text>
              {!item.lida ? (
                <Text style={styles.notificationAction}>
                  Marcar como lida
                </Text>
              ) : null}
            </Pressable>
          ))
        )}
        {notificationCount > 0 ? (
          <ActionButton
            label="Marcar todas como lidas"
            onPress={markAllNotifications}
            secondary
          />
        ) : null}
      </Card>
      <Card>
        <Field autoCapitalize="words" label="Nome" onChangeText={setName} value={name} />
        <Field keyboardType="email-address" label="E-mail" onChangeText={setEmail} value={email} />
        <Field keyboardType="phone-pad" label="Telefone" onChangeText={setPhone} value={phone} />
        <Text style={styles.role}>
          Perfil: {roleLabel(userRole(user))}
        </Text>
        <ActionButton label="Salvar alterações" loading={busy} onPress={saveProfile} />
      </Card>
      <ActionButton label="Sair da conta" onPress={logout} secondary />
    </Page>
  );
}

const styles = StyleSheet.create({
  role: { color: theme.colors.secondary, fontSize: 15 },
  notificationRow: { gap: 4, borderBottomWidth: 1, borderBottomColor: theme.colors.border, paddingVertical: 10 },
  notificationUnread: { borderLeftWidth: 4, borderLeftColor: theme.colors.primary, paddingLeft: 8 },
  notificationTitle: { color: theme.colors.text, fontSize: 15, fontWeight: "700" },
  notificationAction: { color: theme.colors.primaryDark, fontSize: 13, fontWeight: "700" },
});
