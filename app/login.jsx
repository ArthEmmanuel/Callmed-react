import { Link, Redirect, useRouter } from "expo-router";
import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { ActionButton, Field, Heading, Notice, Page } from "../src/mobile/components";
import { useSession } from "../src/mobile/SessionContext";
import { theme } from "../src/mobile/theme";
import { userRole } from "../src/utils/user.js";

export default function LoginScreen() {
  const router = useRouter();
  const { user, login, logout } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const currentRole = user ? userRole(user) : null;
  if (user && currentRole) {
    return <Redirect href={currentRole === "admin" ? "/admin" : "/(tabs)"} />;
  }

  if (user) {
    return (
      <Page>
        <Notice error>
          Não foi possível identificar o perfil desta conta. Entre novamente ou fale com o suporte.
        </Notice>
        <ActionButton label="Sair da conta" onPress={logout} secondary />
      </Page>
    );
  }

  async function submit() {
    setError("");
    if (!email.trim() || !password) {
      setError("Informe seu e-mail e sua senha.");
      return;
    }
    setBusy(true);
    try {
      const authenticatedUser = await login(email, password);
      const authenticatedRole = userRole(authenticatedUser);
      if (!authenticatedRole) {
        setError(
          "Não foi possível identificar o perfil desta conta. Entre em contato com o suporte.",
        );
        await logout();
        return;
      }
      router.replace(authenticatedRole === "admin" ? "/admin" : "/(tabs)");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page style={styles.page}>
      <View style={styles.brand}>
        <Image accessibilityLabel="Símbolo CallMed" source={require("../assets/icon.png")} style={styles.logo} />
        <Text style={styles.brandName}>CallMed</Text>
      </View>
      <Heading
        eyebrow="Cuidado conectado, sempre perto"
        title="Entre na sua conta"
        description="Acesse seu perfil e continue seu atendimento."
      />
      <Notice error>{error}</Notice>
      <Field
        autoCapitalize="none"
        keyboardType="email-address"
        label="E-mail"
        onChangeText={setEmail}
        placeholder="voce@email.com"
        value={email}
      />
      <Field
        label="Senha"
        onChangeText={setPassword}
        placeholder="Sua senha"
        secureTextEntry
        value={password}
      />
      <ActionButton label="Entrar" loading={busy} onPress={submit} />
      <View style={styles.switchRow}>
        <Text style={styles.switchText}>Ainda não tem conta?</Text>
        <Link asChild href="/register">
          <Pressable accessibilityRole="link">
            <Text style={styles.link}>Criar conta</Text>
          </Pressable>
        </Link>
      </View>
      <Text style={styles.privacy}>
        Sua sessão é guardada no armazenamento seguro do dispositivo.
      </Text>
    </Page>
  );
}

const styles = StyleSheet.create({
  page: { justifyContent: "center", paddingVertical: 36 },
  brand: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 },
  logo: { width: 48, height: 48, borderRadius: 12 },
  brandName: { color: theme.colors.text, fontSize: 20, fontWeight: "800" },
  switchRow: { flexDirection: "row", justifyContent: "center", gap: 7, marginTop: 4 },
  switchText: { color: theme.colors.secondary, fontSize: 15 },
  link: { color: theme.colors.primaryDark, fontSize: 15, fontWeight: "700" },
  privacy: { marginTop: 12, color: theme.colors.secondary, fontSize: 13, lineHeight: 19, textAlign: "center" },
});
