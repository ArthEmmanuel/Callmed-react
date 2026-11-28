import { Link, Redirect, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ActionButton, Card, Field, Heading, Notice, Page } from "../src/mobile/components";
import { useSession } from "../src/mobile/SessionContext";
import { theme } from "../src/mobile/theme";
import { apiRequest } from "../src/mobile/api";

export default function RegisterScreen() {
  const router = useRouter();
  const { user, register } = useSession();
  const [profileType, setProfileType] = useState("paciente");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [specialties, setSpecialties] = useState([]);
  const [specialtyIndex, setSpecialtyIndex] = useState(0);
  const [specialtiesLoading, setSpecialtiesLoading] = useState(true);
  const [specialtiesError, setSpecialtiesError] = useState("");
  const [crm, setCrm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    apiRequest("/catalogo/especialidades")
      .then((records) => {
        if (active) setSpecialties(records.filter((item) => item?.nome));
      })
      .catch((requestError) => {
        if (active) setSpecialtiesError(requestError.message);
      })
      .finally(() => {
        if (active) setSpecialtiesLoading(false);
      });
    return () => { active = false; };
  }, []);

  if (user) return <Redirect href="/(tabs)" />;

  async function submit() {
    setError("");
    if (!name.trim() || !email.trim() || !password) {
      setError("Preencha nome, e-mail e senha.");
      return;
    }
    if (password.length < 8) {
      setError("A senha deve ter pelo menos 8 caracteres.");
      return;
    }
    if (profileType === "medico") {
      if (!specialties[specialtyIndex]?.nome) {
        setError("Selecione uma especialidade ativa do catálogo.");
        return;
      }
      if (!crm.trim()) {
        setError("Informe seu CRM para cadastrar o perfil profissional.");
        return;
      }
    }
    const payload = {
      nome: name.trim(),
      email: email.trim(),
      senha: password,
      tipo: profileType === "medico" ? "clinica" : "paciente",
    };
    if (profileType === "medico") {
      payload.tipoClinica = "medico";
      payload.especialidade = specialties[specialtyIndex].nome;
      payload.crm = crm.trim();
    }

    setBusy(true);
    try {
      await register(payload);
      router.replace("/(tabs)");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page>
      <Heading
        eyebrow="Faça parte da CallMed"
        title="Crie sua conta"
        description="Escolha seu perfil e comece a usar o CallMed."
      />
      <Notice error>{error}</Notice>
      <View style={styles.profileOptions}>
        {["paciente", "medico"].map((item) => (
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ selected: profileType === item }}
            key={item}
            onPress={() => setProfileType(item)}
            style={[styles.profileOption, profileType === item && styles.profileSelected]}
          >
            <Text style={[styles.profileText, profileType === item && styles.profileTextSelected]}>
              {item === "paciente" ? "Sou paciente" : "Sou médico(a)"}
            </Text>
          </Pressable>
        ))}
      </View>
      <Card>
        <Field autoCapitalize="words" label="Nome completo" onChangeText={setName} placeholder="Seu nome" value={name} />
        <Field keyboardType="email-address" label="E-mail" onChangeText={setEmail} placeholder="voce@email.com" value={email} />
        <Field label="Senha (mínimo 8 caracteres)" onChangeText={setPassword} placeholder="Crie uma senha" secureTextEntry value={password} />
        {profileType === "medico" && (
          <>
            <View style={styles.specialty}>
              <Text style={styles.fieldLabel}>Especialidade</Text>
              <View style={styles.specialtyControls}>
                <Pressable accessibilityLabel="Especialidade anterior" disabled={specialtiesLoading || specialties.length === 0} onPress={() => setSpecialtyIndex((specialtyIndex + specialties.length - 1) % specialties.length)} style={styles.stepButton}>
                  <Text style={styles.stepText}>‹</Text>
                </Pressable>
                <Text accessibilityLiveRegion="polite" style={styles.specialtyValue}>{specialtiesLoading ? "Carregando catálogo..." : specialties[specialtyIndex]?.nome || "Sem especialidades ativas"}</Text>
                <Pressable accessibilityLabel="Próxima especialidade" disabled={specialtiesLoading || specialties.length === 0} onPress={() => setSpecialtyIndex((specialtyIndex + 1) % specialties.length)} style={styles.stepButton}>
                  <Text style={styles.stepText}>›</Text>
                </Pressable>
              </View>
              {specialtiesError ? <Text style={styles.link}>Não foi possível carregar as especialidades.</Text> : null}
            </View>
            <Field autoCapitalize="characters" label="CRM" onChangeText={setCrm} placeholder="Ex.: 123456-SP" value={crm} />
            <Text style={styles.safetyNote}>
              O perfil fica pendente até a clínica validar o CRM e a especialidade. Ele só aparece na busca depois dessa conferência.
            </Text>
          </>
        )}
      </Card>
      <ActionButton label="Criar conta" loading={busy} onPress={submit} />
      <View style={styles.switchRow}>
        <Text style={styles.switchText}>Já tem uma conta?</Text>
        <Link asChild href="/login">
          <Pressable accessibilityRole="link"><Text style={styles.link}>Entrar</Text></Pressable>
        </Link>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  profileOptions: { flexDirection: "row", gap: 10 },
  profileOption: { flex: 1, minHeight: 46, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius.medium, backgroundColor: theme.colors.surface },
  profileSelected: { borderColor: theme.colors.primary, backgroundColor: theme.colors.primarySoft },
  profileText: { color: theme.colors.secondary, fontSize: 14, fontWeight: "600" },
  profileTextSelected: { color: theme.colors.primaryDark },
  specialty: { gap: 8 },
  fieldLabel: { color: theme.colors.text, fontSize: 15, fontWeight: "600" },
  specialtyControls: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 48, borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius.medium, paddingHorizontal: 10 },
  specialtyValue: { color: theme.colors.text, fontSize: 15, fontWeight: "600" },
  stepButton: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  stepText: { color: theme.colors.primary, fontSize: 28 },
  switchRow: { flexDirection: "row", justifyContent: "center", gap: 7 },
  switchText: { color: theme.colors.secondary, fontSize: 15 },
  link: { color: theme.colors.primaryDark, fontSize: 15, fontWeight: "700" },
});
