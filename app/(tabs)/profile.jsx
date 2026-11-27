import { useState } from "react";
import { StyleSheet, Text } from "react-native";
import { apiRequest } from "../../src/mobile/api";
import { ActionButton, Card, Field, Heading, Notice, Page } from "../../src/mobile/components";
import { useSession } from "../../src/mobile/SessionContext";
import { theme } from "../../src/mobile/theme";

export default function ProfileScreen() {
  const { user, logout } = useSession();
  const [name, setName] = useState(user?.nome || "");
  const [email, setEmail] = useState(user?.email || "");
  const [phone, setPhone] = useState(user?.telefone || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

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
        <Field autoCapitalize="words" label="Nome" onChangeText={setName} value={name} />
        <Field keyboardType="email-address" label="E-mail" onChangeText={setEmail} value={email} />
        <Field keyboardType="phone-pad" label="Telefone" onChangeText={setPhone} value={phone} />
        <Text style={styles.role}>
          Perfil: {user?.tipo === "paciente" ? "Paciente" : user?.tipoClinica === "admin" ? "Administrador" : "Profissional de saúde"}
        </Text>
        <ActionButton label="Salvar alterações" loading={busy} onPress={saveProfile} />
      </Card>
      <ActionButton label="Sair da conta" onPress={logout} secondary />
    </Page>
  );
}

const styles = StyleSheet.create({
  role: { color: theme.colors.secondary, fontSize: 15 },
});
