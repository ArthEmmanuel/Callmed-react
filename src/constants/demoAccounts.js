const apiUrl = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV
    ? "http://127.0.0.1:5000/api"
    : "https://callmed-backend.up.railway.app/api")
).replace(/\/+$/, "");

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
          name: "Helena",
          initials: "H",
        },
        {
          id: "doctor",
          label: "Médico",
          name: "Dr. Altemar",
          initials: "M",
        },
        {
          id: "patient",
          label: "Paciente",
          name: "Sabrina",
          initials: "P",
        },
      ];
