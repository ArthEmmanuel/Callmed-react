const HISTORY_KEY = "callmedNavigation";

let appExitConfirmed = false;

export function getCallMedHistoryEntry(state = window.history.state) {
  const entry = state?.[HISTORY_KEY];
  return entry && typeof entry === "object" ? entry : null;
}

function writeHistoryEntry(entry, replace = false) {
  const currentState =
    window.history.state && typeof window.history.state === "object"
      ? window.history.state
      : {};
  const state = { ...currentState, [HISTORY_KEY]: entry };
  if (replace) {
    window.history.replaceState(state, "", window.location.href);
  } else {
    window.history.pushState(state, "", window.location.href);
  }
}

export function replaceCallMedHistoryEntry(entry) {
  writeHistoryEntry(entry, true);
}

export function pushCallMedHistoryEntry(entry) {
  writeHistoryEntry(entry);
}

export function initializeCallMedHistory(area, identity, section) {
  replaceCallMedHistoryEntry({
    area,
    identity,
    section,
    kind: "root",
  });
  pushCallMedHistoryEntry({
    area,
    identity,
    section,
    kind: "guard",
  });
}

export function getInitialSection(area, identity, sections, fallback) {
  const entry = getCallMedHistoryEntry();
  if (
    entry?.area === area &&
    entry.identity === identity &&
    sections.includes(entry.section) &&
    entry.kind !== "overlay"
  ) {
    return entry.section;
  }
  return fallback;
}

export function pushCallMedOverlay(overlayId) {
  const current = getCallMedHistoryEntry();
  if (!current) return false;
  pushCallMedHistoryEntry({
    ...current,
    kind: "overlay",
    overlayId,
  });
  return true;
}

export function popCallMedOverlay(overlayId) {
  const current = getCallMedHistoryEntry();
  if (current?.kind !== "overlay" || current.overlayId !== overlayId) {
    return false;
  }
  window.history.back();
  return true;
}

export function clearAppExitConfirmation() {
  appExitConfirmed = false;
}

export function confirmAppExit() {
  appExitConfirmed = true;
  window.history.back();
}

export function continueConfirmedAppExit() {
  if (!appExitConfirmed) return false;
  window.history.back();
  return true;
}
