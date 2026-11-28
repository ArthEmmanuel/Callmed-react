import { useCallback, useEffect, useRef } from "react";
import {
  clearAppExitConfirmation,
  confirmAppExit,
  continueConfirmedAppExit,
  getCallMedHistoryEntry,
  initializeCallMedHistory,
  pushCallMedHistoryEntry,
  replaceCallMedHistoryEntry,
} from "../utils/browserHistory.js";

export default function useSectionHistory({
  area,
  identity,
  section,
  setSection,
  sections,
  homeSection,
  canLeave,
}) {
  const sectionRef = useRef(section);
  const canLeaveRef = useRef(canLeave);
  sectionRef.current = section;
  canLeaveRef.current = canLeave;

  useEffect(() => {
    const current = getCallMedHistoryEntry();
    const validCurrent =
      current?.area === area &&
      current.identity === identity &&
      sections.includes(current.section);

    if (validCurrent && current.kind === "overlay") {
      replaceCallMedHistoryEntry({
        area,
        identity,
        section: current.section,
        kind: "section",
      });
      if (sectionRef.current !== current.section) {
        setSection(current.section);
      }
    } else if (!validCurrent) {
      initializeCallMedHistory(area, identity, homeSection);
      if (sectionRef.current !== homeSection) setSection(homeSection);
    }

    function handlePopState(event) {
      if (continueConfirmedAppExit()) return;

      const entry = getCallMedHistoryEntry(event.state);
      if (
        entry?.area === area &&
        entry.identity === identity &&
        sections.includes(entry.section)
      ) {
        if (
          entry.kind === "root" &&
          entry.section === homeSection &&
          sectionRef.current === homeSection
        ) {
          if (window.confirm("Deseja sair do CallMed?")) {
            confirmAppExit();
          } else {
            clearAppExitConfirmation();
            window.history.forward();
          }
          return;
        }
        if (
          sectionRef.current !== entry.section &&
          canLeaveRef.current &&
          !canLeaveRef.current(entry.section)
        ) {
          window.history.forward();
          return;
        }
        clearAppExitConfirmation();
        setSection(entry.section);
        return;
      }

      if (
        sectionRef.current !== homeSection &&
        canLeaveRef.current &&
        !canLeaveRef.current(homeSection)
      ) {
        window.history.forward();
        return;
      }
      initializeCallMedHistory(area, identity, homeSection);
      setSection(homeSection);
    }

    clearAppExitConfirmation();
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [area, homeSection, identity, sections, setSection]);

  return useCallback(
    (nextSection) => {
      if (!sections.includes(nextSection) || nextSection === sectionRef.current) {
        return;
      }
      if (canLeaveRef.current && !canLeaveRef.current(nextSection)) return;
      clearAppExitConfirmation();
      pushCallMedHistoryEntry({
        area,
        identity,
        section: nextSection,
        kind: "section",
      });
      setSection(nextSection);
    },
    [area, identity, sections, setSection],
  );
}
