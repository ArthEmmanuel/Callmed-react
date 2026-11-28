import { Redirect, Tabs } from "expo-router";
import { useSession } from "../../src/mobile/SessionContext";
import { theme } from "../../src/mobile/theme";
import { userRole } from "../../src/utils/user.js";

export default function TabLayout() {
  const { loading, user } = useSession();
  if (loading) return null;
  if (!user) return <Redirect href="/login" />;
  const role = userRole(user);
  if (role === "admin") return <Redirect href="/admin" />;
  if (role !== "paciente" && role !== "medico") return <Redirect href="/login" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.secondary,
        tabBarLabelStyle: { fontSize: 12, fontWeight: "600", paddingBottom: 3 },
        tabBarStyle: {
          height: 64,
          paddingTop: 7,
          borderTopColor: theme.colors.border,
          backgroundColor: theme.colors.surface,
        },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Início", tabBarAccessibilityLabel: "Início" }} />
      <Tabs.Screen name="triage" options={{ title: "Pré-triagem", tabBarAccessibilityLabel: "Pré-triagem" }} />
      <Tabs.Screen name="appointments" options={{ title: "Agenda", tabBarAccessibilityLabel: "Agenda" }} />
      <Tabs.Screen name="profile" options={{ title: "Perfil", tabBarAccessibilityLabel: "Perfil" }} />
      <Tabs.Screen name="accessibility" options={{ title: "Acessibilidade", tabBarAccessibilityLabel: "Acessibilidade" }} />
    </Tabs>
  );
}
