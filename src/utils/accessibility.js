export const ACCESSIBILITY_STORAGE_KEY = "callmed_accessibility_preferences";

export const DEFAULT_ACCESSIBILITY_PREFERENCES = Object.freeze({
  fontSize: "default",
  lineSpacing: "normal",
  theme: "callmed",
  contrast: "normal",
  colorPalette: "standard",
  reduceMotion: false,
  underlineLinks: false,
  readableFont: false,
});

const OPTIONS = {
  fontSize: ["default", "small", "medium", "large", "very-large"],
  lineSpacing: ["normal", "comfortable", "wide"],
  theme: ["callmed", "light", "dark"],
  contrast: ["normal", "high", "enhanced"],
  colorPalette: ["standard", "colorblind"],
};

const BOOLEAN_OPTIONS = ["reduceMotion", "underlineLinks", "readableFont"];

export function normalizeAccessibilityPreferences(value) {
  const preferences = { ...DEFAULT_ACCESSIBILITY_PREFERENCES };
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return preferences;
  }
  for (const [key, options] of Object.entries(OPTIONS)) {
    if (options.includes(value[key])) preferences[key] = value[key];
  }
  for (const key of BOOLEAN_OPTIONS) {
    if (typeof value[key] === "boolean") preferences[key] = value[key];
  }
  return preferences;
}

export function applyAccessibilityPreferences(
  value,
  root = globalThis.document?.documentElement,
) {
  if (!root) return;
  const preferences = normalizeAccessibilityPreferences(value);
  root.dataset.fontSize = preferences.fontSize;
  root.dataset.lineSpacing = preferences.lineSpacing;
  root.dataset.theme = preferences.theme;
  root.dataset.contrast = preferences.contrast;
  root.dataset.colorPalette = preferences.colorPalette;
  root.dataset.reduceMotion = String(preferences.reduceMotion);
  root.dataset.underlineLinks = String(preferences.underlineLinks);
  root.dataset.readableFont = String(preferences.readableFont);
  const themeColor = root.ownerDocument?.querySelector('meta[name="theme-color"]');
  if (themeColor) {
    themeColor.content =
      preferences.theme === "dark" ? "#141827" : "#3422bb";
  }
}
