import { API_URL } from "../api.js";

const apiUrl = API_URL;

function isLoopback(hostname) {
  return ["localhost", "127.0.0.1", "::1"].includes(hostname);
}

function isLocalApi(value) {
  try {
    return import.meta.env.DEV && isLoopback(new URL(value).hostname);
  } catch {
    return false;
  }
}

const localDemoEnabled = isLocalApi(apiUrl);
export const DEMO_MODE = import.meta.env.PROD
  ? "database"
  : localDemoEnabled
    ? "local"
    : "disabled";
export const DEMO_API_URL =
  DEMO_MODE === "disabled" ? "" : apiUrl;

export const DEMO_ACCOUNTS =
  DEMO_MODE === "disabled"
    ? []
    : [
        {
          id: "admin",
          label: "Administrador",
          name: "Administradora Fictícia 1",
          initials: "A",
        },
        {
          id: "doctor",
          label: "Médico",
          name: "Dra. Carla Andrade",
          initials: "C",
        },
        {
          id: "patient",
          label: "Paciente",
          name: "Paciente Fictícia 1",
          initials: "P",
        },
      ];
