const apiUrl = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV
    ? "http://127.0.0.1:5000/api"
    : "https://callmed-backend.onrender.com/api")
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

function getConfiguredSandboxUrl() {
  try {
    const configuredUrl =
      import.meta.env.VITE_DEMO_API_URL ||
      (import.meta.env.PROD
        ? "https://callmed-demo.onrender.com/api"
        : "");
    if (!configuredUrl) return "";
    const sandboxUrl = new URL(configuredUrl);
    const productionUrl = new URL(apiUrl);
    const isLocalSandbox =
      import.meta.env.DEV && isLoopback(sandboxUrl.hostname);
    const isNamedSandbox = /(^|[-.])demo([-.]|$)/i.test(sandboxUrl.hostname);
    if (
      sandboxUrl.pathname.replace(/\/+$/, "") !== "/api" ||
      sandboxUrl.origin === productionUrl.origin ||
      (!isLocalSandbox && (sandboxUrl.protocol !== "https:" || !isNamedSandbox))
    ) {
      return "";
    }

    return `${sandboxUrl.origin}/api`;
  } catch {
    return "";
  }
}

const localDemoEnabled = isLocalApi(apiUrl);
const configuredSandboxUrl = getConfiguredSandboxUrl();
const demoEnabled =
  import.meta.env.PROD
    ? Boolean(configuredSandboxUrl)
    : localDemoEnabled || Boolean(configuredSandboxUrl);

export const DEMO_API_URL =
  configuredSandboxUrl || (localDemoEnabled ? apiUrl : "");
export const DEMO_IS_SANDBOX = Boolean(configuredSandboxUrl);
export const DEMO_ACCOUNTS = demoEnabled
  ? [
      {
        id: "admin",
        label: "Administrador",
        name: "Admin",
        initials: "A",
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
    ]
  : [];
