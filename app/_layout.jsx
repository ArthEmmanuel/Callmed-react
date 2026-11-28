import { Stack } from "expo-router";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, View } from "react-native";
import { SessionProvider, useSession } from "../src/mobile/SessionContext";
import {
  MobileAccessibilityProvider,
  useMobileAccessibility,
} from "../src/mobile/AccessibilityContext";
import { theme } from "../src/mobile/theme";

function RootStack() {
  const { loading } = useSession();
  const { preferences } = useMobileAccessibility();
  const [fontsLoaded] = useFonts({
    Inter: require("../assets/fonts/Inter-VariableFont_opsz,wght.ttf"),
    "Plus Jakarta Sans": require("../assets/fonts/PlusJakartaSans-VariableFont_wght.ttf"),
  });

  if (loading || !fontsLoaded) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: preferences.theme === "dark" ? "#141827" : theme.colors.background }}>
        <ActivityIndicator color={theme.colors.primary} size="large" />
      </View>
    );
  }

  return (
    <>
      <StatusBar style={preferences.theme === "dark" ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: preferences.theme === "dark" ? "#141827" : theme.colors.background } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="admin" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <MobileAccessibilityProvider>
      <SessionProvider>
        <RootStack />
      </SessionProvider>
    </MobileAccessibilityProvider>
  );
}
