const apiUrl =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:5000/api";
const localDemoEnabled = import.meta.env.DEV && (() => {
  try {
    return ["localhost", "127.0.0.1", "::1"].includes(
      new URL(apiUrl).hostname,
    );
  } catch {
    return false;
  }
})();

export const DEMO_ACCOUNTS = localDemoEnabled
  ? [
      {
        id: "admin",
        label: "Administrador",
        name: "Admin",
        email: "admin@AgendaMed.com",
        password: "123456",
        initials: "A",
      },
      {
        id: "doctor",
        label: "Médico",
        name: "Dr. Altemar",
        email: "altemar@clinica.com",
        password: "123456",
        initials: "M",
      },
      {
        id: "patient",
        label: "Paciente",
        name: "Sabrina",
        email: "sabrina@AgendaMed.com",
        password: "123456",
        initials: "P",
      },
    ]
  : [];
