export const PRODUCTION_API_URL =
  "https://callmed-backend-production-9eac826b.up.railway.app/api";
export const LOCAL_API_URL = "http://127.0.0.1:5000/api";
export const MOBILE_LOCAL_API_URL = "http://10.0.2.2:5000/api";

// Host antigo que hoje serve outra aplicação (AgendaMed). Mantido apenas para
// que uma variável de build obsoleta não continue apontando o frontend para a
// API errada.
const LEGACY_API_HOSTS = new Set(["callmed-backend.up.railway.app"]);

export function normalizeApiUrl(value) {
  if (typeof value !== "string" || !value.trim()) return "";

  let url;
  try {
    url = new URL(value.trim());
  } catch {
    return "";
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return "";

  const segments = url.pathname.split("/").filter(Boolean);
  while (
    segments.length >= 2 &&
    segments[segments.length - 1] === "api" &&
    segments[segments.length - 2] === "api"
  ) {
    segments.pop();
  }
  if (!segments.length) {
    segments.push("api");
  } else if (
    segments[segments.length - 1] !== "api" &&
    !segments.includes("api")
  ) {
    segments.push("api");
  }

  url.pathname = `/${segments.join("/")}`;
  url.search = "";
  url.hash = "";
  return url.toString().replace(/\/+$/, "");
}

export function isLegacyApiUrl(value) {
  const normalized = normalizeApiUrl(value);
  if (!normalized) return false;
  try {
    return LEGACY_API_HOSTS.has(new URL(normalized).hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function resolveApiUrl(configuredValue, fallbackValue) {
  const configured = normalizeApiUrl(configuredValue);
  if (configured && !isLegacyApiUrl(configured)) return configured;
  return normalizeApiUrl(fallbackValue);
}

export function apiHost(value) {
  try {
    return new URL(value).host;
  } catch {
    return "";
  }
}
