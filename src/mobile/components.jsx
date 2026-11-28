import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { theme } from "./theme";
import { useMobileAccessibility } from "./AccessibilityContext";

export function mobileFontScale(fontSize) {
  return {
    small: 0.9,
    medium: 1.1,
    large: 1.25,
    "very-large": 1.45,
  }[fontSize] || 1;
}

export function mobileLineScale(lineSpacing) {
  return {
    comfortable: 1.12,
    wide: 1.28,
  }[lineSpacing] || 1;
}

function useMobileScale() {
  const { preferences } = useMobileAccessibility();
  return {
    fontScale: mobileFontScale(preferences.fontSize),
    lineScale: mobileLineScale(preferences.lineSpacing),
    dark: preferences.theme === "dark",
    highContrast: preferences.contrast !== "normal",
  };
}

export function Page({ children, scroll = true, style }) {
  const { dark } = useMobileScale();
  const content = <View style={[styles.content, style]}>{children}</View>;
  return (
    <View style={[styles.page, dark && styles.darkPage]}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {content}
        </ScrollView>
      ) : content}
    </View>
  );
}

export function Heading({ eyebrow, title, description }) {
  const { fontScale, lineScale, dark } = useMobileScale();
  return (
    <View style={styles.heading}>
      {eyebrow ? <Text style={[styles.eyebrow, dark && styles.darkText]}>{eyebrow.toUpperCase()}</Text> : null}
      <Text style={[styles.title, dark && styles.darkText, { fontSize: 25 * fontScale, lineHeight: 32 * lineScale }]}>{title}</Text>
      {description ? <Text style={[styles.description, dark && styles.darkSecondary, { fontSize: 16 * fontScale, lineHeight: 23 * lineScale }]}>{description}</Text> : null}
    </View>
  );
}

export function Field({ label, value, onChangeText, placeholder, secureTextEntry, keyboardType, multiline, autoCapitalize, onSubmitEditing, returnKeyType }) {
  const { fontScale, lineScale, dark, highContrast } = useMobileScale();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, dark && styles.darkText, { fontSize: 15 * fontScale, lineHeight: 21 * lineScale }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize={autoCapitalize || "none"}
        onSubmitEditing={onSubmitEditing}
        keyboardType={keyboardType}
        multiline={multiline}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.secondary}
        secureTextEntry={secureTextEntry}
        returnKeyType={returnKeyType}
        submitBehavior={multiline && onSubmitEditing ? "submit" : undefined}
        style={[
          styles.input,
          multiline && styles.multiline,
          dark && styles.darkInput,
          highContrast && styles.highContrastInput,
          { fontSize: 16 * fontScale, lineHeight: 22 * lineScale },
        ]}
        value={value}
      />
    </View>
  );
}

export function ActionButton({ label, onPress, loading = false, secondary = false, disabled = false }) {
  const { fontScale, dark, highContrast } = useMobileScale();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        secondary && styles.secondaryButton,
        dark && secondary && styles.darkSecondaryButton,
        highContrast && styles.highContrastButton,
        (disabled || loading) && styles.disabledButton,
        pressed && !disabled && !loading && styles.pressedButton,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={secondary ? theme.colors.primary : theme.colors.surface} />
      ) : (
        <Text style={[styles.buttonText, secondary && styles.secondaryButtonText, dark && styles.darkText, { fontSize: 16 * fontScale }]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function Card({ children, style }) {
  const { dark, highContrast } = useMobileScale();
  return (
    <View
      style={[
        styles.card,
        dark && styles.darkCard,
        highContrast && styles.highContrastCard,
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Notice({ children, error = false }) {
  if (!children) return null;
  const { fontScale, lineScale, dark } = useMobileScale();
  return (
    <Text
      accessibilityRole="alert"
      style={[
        styles.notice,
        error ? styles.errorNotice : styles.successNotice,
        dark && styles.darkNotice,
        { fontSize: 14 * fontScale, lineHeight: 21 * lineScale },
      ]}
    >
      {children}
    </Text>
  );
}

export const mobileStyles = styles;

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.colors.background },
  darkPage: { backgroundColor: "#141827" },
  scrollContent: { flexGrow: 1, paddingBottom: theme.spacing.large },
  content: { flex: 1, gap: theme.spacing.medium, padding: theme.spacing.medium },
  heading: { gap: 7, marginBottom: 4 },
  eyebrow: { color: theme.colors.primary, fontSize: 12, fontWeight: "700", letterSpacing: 1.2 },
  title: { color: theme.colors.text, fontSize: 25, fontWeight: "700", lineHeight: 32 },
  description: { color: theme.colors.secondary, fontSize: 16, lineHeight: 23 },
  field: { gap: 8 },
  label: { color: theme.colors.text, fontSize: 15, fontWeight: "600" },
  input: {
    minHeight: 50,
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderRadius: theme.radius.medium,
    paddingHorizontal: 14,
    color: theme.colors.text,
    backgroundColor: theme.colors.surface,
    fontSize: 16,
  },
  multiline: { minHeight: 96, paddingTop: 12, textAlignVertical: "top" },
  button: {
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radius.medium,
    paddingHorizontal: 18,
    backgroundColor: theme.colors.primary,
  },
  buttonText: { color: theme.colors.surface, fontSize: 16, fontWeight: "700" },
  secondaryButton: { borderWidth: 1, borderColor: theme.colors.primary, backgroundColor: theme.colors.surface },
  secondaryButtonText: { color: theme.colors.primary },
  disabledButton: { opacity: 0.65 },
  pressedButton: { backgroundColor: theme.colors.primaryDark },
  card: {
    gap: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.large,
    padding: theme.spacing.medium,
    backgroundColor: theme.colors.surface,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  notice: { borderRadius: theme.radius.medium, padding: 12, fontSize: 14, lineHeight: 21 },
  errorNotice: { color: theme.colors.error, backgroundColor: theme.colors.errorSoft },
  successNotice: { color: "#147253", backgroundColor: theme.colors.successSoft },
  darkText: { color: "#f4f7ff" },
  darkSecondary: { color: "#c4cbea" },
  darkInput: {
    borderColor: "#6070a1",
    color: "#f4f7ff",
    backgroundColor: "#20283e",
  },
  highContrastInput: { borderWidth: 2, borderColor: "#171b43" },
  darkCard: {
    borderColor: "#6070a1",
    backgroundColor: "#20283e",
  },
  highContrastCard: { borderWidth: 2, borderColor: "#171b43" },
  highContrastButton: { borderWidth: 2, borderColor: "#171b43" },
  darkSecondaryButton: {
    borderColor: "#dce7ff",
    backgroundColor: "#20283e",
  },
  darkNotice: { borderWidth: 1, borderColor: "#6070a1" },
});
