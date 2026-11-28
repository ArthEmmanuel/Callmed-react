import { Pressable, StyleSheet, Text, View } from "react-native";
import { ActionButton, Card, Heading, Notice, Page } from "../../src/mobile/components";
import { useMobileAccessibility } from "../../src/mobile/AccessibilityContext";
import { theme } from "../../src/mobile/theme";

const OPTIONS = {
  fontSize: [
    ["default", "Padrão"],
    ["small", "Pequeno"],
    ["medium", "Médio"],
    ["large", "Grande"],
    ["very-large", "Muito grande"],
  ],
  lineSpacing: [
    ["normal", "Padrão"],
    ["comfortable", "Confortável"],
    ["wide", "Ampliado"],
  ],
  theme: [
    ["callmed", "Padrão CallMed"],
    ["light", "Claro"],
    ["dark", "Escuro"],
  ],
  contrast: [
    ["normal", "Padrão"],
    ["high", "Alto"],
    ["enhanced", "Ampliado"],
  ],
  colorPalette: [
    ["standard", "Padrão"],
    ["colorblind", "Acessível para daltonismo"],
  ],
};

function ChoiceGroup({ label, field, value, options, onChange }) {
  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.choices}>
        {options.map(([optionValue, optionLabel]) => (
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ selected: value === optionValue }}
            key={optionValue}
            onPress={() => onChange(field, optionValue)}
            style={[
              styles.choice,
              value === optionValue && styles.choiceSelected,
            ]}
          >
            <Text
              style={[
                styles.choiceText,
                value === optionValue && styles.choiceTextSelected,
              ]}
            >
              {optionLabel}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function Toggle({ label, checked, onChange }) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      style={[styles.toggle, checked && styles.toggleSelected]}
    >
      <Text style={styles.toggleText}>
        {checked ? "Ativado: " : "Desativado: "}
        {label}
      </Text>
    </Pressable>
  );
}

const STATUS_MESSAGES = {
  device: "As alterações ficam salvas neste dispositivo.",
  syncing: "Sincronizando suas preferências com a conta...",
  pending: "Alteração aplicada. Salvando na sua conta...",
  saved: "Preferências salvas no dispositivo e na conta.",
  error: "Preferências locais preservadas; a sincronização com a conta falhou.",
  "device-error": "As alterações estão aplicadas, mas o dispositivo não conseguiu persistí-las.",
};

export default function AccessibilityScreen() {
  const {
    preferences,
    syncStatus,
    syncError,
    updatePreferences,
    resetPreferences,
  } = useMobileAccessibility();

  function change(field, value) {
    updatePreferences({ [field]: value });
  }

  return (
    <Page>
      <Heading
        eyebrow="PREFERÊNCIAS"
        title="Acessibilidade"
        description="Personalize leitura e visualização. As alterações são aplicadas imediatamente."
      />
      <Card>
        <ChoiceGroup
          field="fontSize"
          label="Tamanho do texto"
          onChange={change}
          options={OPTIONS.fontSize}
          value={preferences.fontSize}
        />
        <ChoiceGroup
          field="lineSpacing"
          label="Espaçamento entre linhas"
          onChange={change}
          options={OPTIONS.lineSpacing}
          value={preferences.lineSpacing}
        />
        <ChoiceGroup
          field="theme"
          label="Tema"
          onChange={change}
          options={OPTIONS.theme}
          value={preferences.theme}
        />
        <ChoiceGroup
          field="contrast"
          label="Contraste"
          onChange={change}
          options={OPTIONS.contrast}
          value={preferences.contrast}
        />
        <ChoiceGroup
          field="colorPalette"
          label="Paleta"
          onChange={change}
          options={OPTIONS.colorPalette}
          value={preferences.colorPalette}
        />
        <Toggle
          checked={preferences.reduceMotion}
          label="Reduzir animações e movimentos"
          onChange={(value) => change("reduceMotion", value)}
        />
        <Toggle
          checked={preferences.underlineLinks}
          label="Destacar links"
          onChange={(value) => change("underlineLinks", value)}
        />
        <Toggle
          checked={preferences.readableFont}
          label="Usar tipografia alternativa"
          onChange={(value) => change("readableFont", value)}
        />
      </Card>
      <Card>
        <Text
          accessibilityLiveRegion="polite"
          style={styles.status}
        >
          {STATUS_MESSAGES[syncStatus]}
        </Text>
        {syncError ? <Notice error>{syncError}</Notice> : null}
        <ActionButton
          label="Restaurar configurações padrão"
          onPress={resetPreferences}
          secondary
        />
      </Card>
    </Page>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  label: { color: theme.colors.text, fontSize: 15, fontWeight: "700" },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  choice: {
    minHeight: 44,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.medium,
    paddingHorizontal: 12,
    backgroundColor: theme.colors.surface,
  },
  choiceSelected: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primarySoft,
  },
  choiceText: {
    color: theme.colors.secondary,
    fontSize: 14,
    fontWeight: "600",
  },
  choiceTextSelected: { color: theme.colors.primaryDark },
  toggle: {
    minHeight: 52,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.medium,
    paddingHorizontal: 12,
    backgroundColor: theme.colors.surface,
  },
  toggleSelected: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primarySoft,
  },
  toggleText: { color: theme.colors.text, fontSize: 14, lineHeight: 20 },
  status: { color: theme.colors.secondary, fontSize: 14, lineHeight: 21 },
});
