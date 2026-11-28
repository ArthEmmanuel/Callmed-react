import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { theme } from "./theme";

export function Page({ children, scroll = true, style }) {
  const content = <View style={[styles.content, style]}>{children}</View>;
  return (
    <View style={styles.page}>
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
  return (
    <View style={styles.heading}>
      {eyebrow ? <Text style={styles.eyebrow}>{eyebrow.toUpperCase()}</Text> : null}
      <Text style={styles.title}>{title}</Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
    </View>
  );
}

export function Field({ label, value, onChangeText, placeholder, secureTextEntry, keyboardType, multiline, autoCapitalize, onSubmitEditing, returnKeyType }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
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
        style={[styles.input, multiline && styles.multiline]}
        value={value}
      />
    </View>
  );
}

export function ActionButton({ label, onPress, loading = false, secondary = false, disabled = false }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        secondary && styles.secondaryButton,
        (disabled || loading) && styles.disabledButton,
        pressed && !disabled && !loading && styles.pressedButton,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={secondary ? theme.colors.primary : theme.colors.surface} />
      ) : (
        <Text style={[styles.buttonText, secondary && styles.secondaryButtonText]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function Card({ children, style }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Notice({ children, error = false }) {
  if (!children) return null;
  return (
    <Text accessibilityRole="alert" style={[styles.notice, error ? styles.errorNotice : styles.successNotice]}>
      {children}
    </Text>
  );
}

export const mobileStyles = styles;

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.colors.background },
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
});
