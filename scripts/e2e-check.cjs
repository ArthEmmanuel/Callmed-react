const { spawn } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");
const path = require("node:path");
const { chromium } = require("playwright");

const reactDir = path.resolve(__dirname, "..");
const backendDir = path.resolve(reactDir, "../CallMed-backend");
const nodeDir = "C:\\Program Files\\nodejs";
const npmCommand = path.join(nodeDir, "npm.cmd");

function start(command, args, options) {
  const child = spawn(command, args, {
    ...options,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  child.stdout.on("data", () => {});
  child.stderr.on("data", () => {});
  return child;
}

async function waitFor(url, timeoutMs = 30_000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {}
    await delay(250);
  }
  throw new Error(`Servidor não ficou disponível: ${url}`);
}

async function login(page, email) {
  await page.goto("http://127.0.0.1:5173/", {
    waitUntil: "domcontentloaded",
  });
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("123456");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
}

async function main() {
  const backend = start(
    path.join(backendDir, ".venv", "Scripts", "python.exe"),
    ["scripts/e2e_server.py"],
    { cwd: backendDir },
  );
  const frontend = start(
    path.join(nodeDir, "node.exe"),
    [
      path.join(reactDir, "node_modules", "vite", "bin", "vite.js"),
      "--host",
      "127.0.0.1",
      "--port",
      "5173",
    ],
    {
    cwd: reactDir,
    env: {
      ...process.env,
      PATH: `${nodeDir};${process.env.PATH || ""}`,
      VITE_API_URL: "http://127.0.0.1:5055/api",
    },
    },
  );

  let browser;
  try {
    await waitFor("http://127.0.0.1:5055/api/health");
    await waitFor("http://127.0.0.1:5173/");
    browser = await chromium.launch({ headless: true });

    const context = await browser.newContext();
    const page = await context.newPage();

    await login(page, "sabrina@AgendaMed.com");
    await page.waitForURL(/\/paciente$/, { timeout: 15_000 });

    await page
      .getByRole("button", { name: "Matchmaking", exact: true })
      .click();
    await page.getByLabel("Especialidade").selectOption({ label: "Cardiologia" });
    await page.getByRole("button", { name: "Encontrar profissionais" }).click();
    await page.getByText("Dra. Ana Souza").waitFor({ state: "visible", timeout: 15_000 });
    if (await page.getByText("Dr. Altemar").count()) {
      throw new Error("Filtro deixou aparecer profissional incompatível.");
    }

    await page.getByRole("button", { name: "Acessibilidade" }).click();
    await page.getByLabel("Tema").selectOption("dark");
    const theme = await page.locator("html").getAttribute("data-theme");
    if (theme !== "dark") throw new Error("Tema de acessibilidade não foi aplicado.");
    await page.reload();
    await page.waitForLoadState("domcontentloaded");
    const persistedTheme = await page.locator("html").getAttribute("data-theme");
    if (persistedTheme !== "dark") {
      throw new Error("Tema de acessibilidade não persistiu após reload.");
    }
    await context.close();

    const doctorContext = await browser.newContext();
    const doctorPage = await doctorContext.newPage();
    await login(doctorPage, "altemar@clinica.com");
    await doctorPage.waitForURL(/\/profissional$/, { timeout: 15_000 });
    await doctorContext.close();

    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();
    await login(adminPage, "admin@AgendaMed.com");
    await adminPage.waitForURL(/\/admin$/, { timeout: 15_000 });
    await adminPage
      .getByRole("region", { name: "Indicadores administrativos" })
      .waitFor({ state: "visible", timeout: 15_000 });
    await adminContext.close();

    console.log("E2E: paciente, médico, administrador, filtros e acessibilidade passaram.");
  } finally {
    if (browser) await browser.close();
    frontend.kill();
    backend.kill();
  }
}

main().catch((error) => {
  console.error(`E2E falhou: ${error.message}`);
  process.exitCode = 1;
});
