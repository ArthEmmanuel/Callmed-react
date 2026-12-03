const { spawn } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");
const path = require("node:path");
const { chromium } = require("playwright");

const reactDir = path.resolve(__dirname, "..");
const backendDir = path.resolve(reactDir, "../CallMed-backend");
const nodeDir = "C:\\Program Files\\nodejs";
const npmCommand = path.join(nodeDir, "npm.cmd");
let currentStage = "initialization";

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

async function checkPublicAccessibility(page) {
  const levels = await page
    .locator("h1,h2,h3,h4,h5,h6")
    .evaluateAll((nodes) => nodes.map((node) => Number(node.tagName.slice(1))));
  for (let index = 1; index < levels.length; index += 1) {
    if (levels[index] > levels[index - 1] + 1) {
      throw new Error(`Ordem de títulos inválida: ${levels.join(" > ")}.`);
    }
  }
  const demoButtons = page.locator(".demo-account");
  const count = await demoButtons.count();
  for (let index = 0; index < count; index += 1) {
    const ariaLabel = await demoButtons.nth(index).getAttribute("aria-label");
    if (ariaLabel) {
      throw new Error("Botão demo sobrescreve o texto visível com aria-label.");
    }
  }
}

async function checkAuthFormIsolation(page) {
  await page.goto("http://127.0.0.1:5173/", {
    waitUntil: "domcontentloaded",
  });
  await page.getByLabel("Senha").fill("123456");
  await page.getByRole("button", { name: "Criar conta", exact: true }).click();
  const name = await page.locator('input[name="name"]').inputValue();
  if (name !== "") {
    throw new Error(`O cadastro herdou dados do login: "${name}".`);
  }
}

async function assertNoHorizontalOverflow(page, label) {
  const metrics = await page.evaluate(() => ({
    width: window.innerWidth,
    scrollWidth: Math.max(
      document.documentElement.scrollWidth,
      document.body.scrollWidth,
    ),
  }));
  if (metrics.scrollWidth > metrics.width + 1) {
    throw new Error(
      `Layout com rolagem horizontal em ${label}: ${metrics.scrollWidth}px > ${metrics.width}px`,
    );
  }
}

async function checkPatientResponsiveness(browser, label, viewport) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  currentStage = `responsive ${label}`;
  await login(page, "paciente.qa1@callmed.test");
  await page.waitForURL(/\/paciente$/, { timeout: 15_000 });
  await assertNoHorizontalOverflow(page, `${label}/home`);
  for (const section of [
    "professionals",
    "matchmaking",
    "triage",
    "appointments",
    "profile",
    "accessibility",
  ]) {
    const button = page.locator(`[data-section-id="${section}"]`);
    if (!(await button.count())) continue;
    await button.click();
    await page.waitForTimeout(250);
    await assertNoHorizontalOverflow(page, `${label}/${section}`);
  }
  await context.close();
}

async function checkCanonicalFixtureAccounts(browser) {
  const authContext = await browser.newContext();
  const authPage = await authContext.newPage();
  currentStage = "public config hides disabled demo login";
  await Promise.all([
    authPage.waitForResponse((response) =>
      response.url().includes("/api/public-config"),
    ),
    authPage.goto("http://127.0.0.1:5173/", { waitUntil: "domcontentloaded" }),
  ]);
  if (await authPage.getByText("Contas de demonstração").count()) {
    throw new Error("Botões demo exibidos com DEMO_LOGIN_ENABLED=false.");
  }
  await authContext.close();

  const cases = [
    {
      label: "paciente qa",
      email: "paciente.qa1@callmed.test",
      url: /\/paciente$/,
      selector: ".care-shell",
    },
    {
      label: "médico qa",
      email: "medico.qa1@callmed.test",
      url: /\/profissional$/,
      selector: ".care-shell",
    },
    {
      label: "admin qa",
      email: "admin.qa1@callmed.test",
      url: /\/admin$/,
      selector: '[aria-label="Indicadores administrativos"]',
    },
  ];

  for (const item of cases) {
    const context = await browser.newContext();
    const page = await context.newPage();
    currentStage = `canonical fixture login ${item.label}`;
    await login(page, item.email);
    await page.waitForURL(item.url, { timeout: 15_000 });
    await page.locator(item.selector).waitFor({ state: "visible", timeout: 15_000 });
    await context.close();
  }
}

async function checkGenderFilterRefetch(browser) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const requests = [];
  let resolveFirstRequest;
  const firstRequestSeen = new Promise((resolve) => {
    resolveFirstRequest = resolve;
  });
  currentStage = "strict gender filter refetch and stale-response handling";

  await login(page, "paciente.qa1@callmed.test");
  await page.waitForURL(/\/paciente$/, { timeout: 15_000 });
  await page.route("**/api/medicos/*/disponibilidade*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ horarios: [] }),
    });
  });
  await page.route("**/api/matchmaking", async (route) => {
    const request = route.request().postDataJSON();
    requests.push(request);
    if (requests.length === 1) {
      resolveFirstRequest(request);
      await delay(800);
    }
    const feminine = request.generoProfissional === "feminino";
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        recomendacoes: [
          {
            id: feminine ? 901 : 902,
            nome: feminine ? "Resultado obsoleto" : "Resultado masculino atual",
            especialidade: "Cardiologia",
            modalidades: ["ONLINE"],
            justificativa: "Resultado controlado para teste.",
            compatibilidade: {
              dados_suficientes: false,
              criterios: [],
              criterios_nao_verificados: [],
            },
          },
        ],
        paginacao: {
          pagina: request.pagina,
          por_pagina: request.porPagina,
          total: 1,
          total_paginas: 1,
        },
      }),
    });
  });

  await page.locator('[data-section-id="matchmaking"]').click();
  const specialty = page.getByLabel("Especialidade");
  await specialty.selectOption({ label: "Cardiologia" });
  const specialtyId = await specialty.inputValue();
  await page.getByLabel(/Modalidade/).selectOption("ONLINE");
  const gender = page.getByLabel("Gênero profissional declarado");
  await gender.selectOption("feminino");
  const firstRequest = await firstRequestSeen;
  await gender.selectOption("masculino");
  await page.getByText("Resultado masculino atual", { exact: true }).waitFor({
    state: "visible",
    timeout: 10_000,
  });
  await page.waitForTimeout(1_000);

  if (requests.length !== 2) {
    throw new Error(`Esperadas duas buscas de gênero, recebidas ${requests.length}.`);
  }
  for (const request of requests) {
    if (
      request.especialidade !== specialtyId ||
      request.modalidade !== "ONLINE" ||
      request.pagina !== 1 ||
      "generoObrigatorio" in request
    ) {
      throw new Error(
        `A busca automática não preservou os filtros ou não reiniciou a página: ${JSON.stringify(request)}`,
      );
    }
  }
  if (
    firstRequest.generoProfissional !== "feminino" ||
    requests[1].generoProfissional !== "masculino"
  ) {
    throw new Error("A alteração de gênero não enviou filtros estritos atualizados.");
  }
  if (await page.getByText("Resultado obsoleto", { exact: true }).count()) {
    throw new Error("Uma resposta antiga substituiu o resultado da preferência atual.");
  }

  await context.close();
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
    const pageErrors = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    await page.goto("http://127.0.0.1:5173/", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "Acessibilidade", exact: true }).click();
    await page.locator(".accessibility-dialog").waitFor({ state: "visible" });
    await page.locator(".accessibility-heading-actions button").first().click();
    await page.locator(".accessibility-dialog").waitFor({ state: "hidden" });
    await page.getByRole("button", { name: "Acessibilidade", exact: true }).click();
    await page.keyboard.press("Escape");
    await page.locator(".accessibility-dialog").waitFor({ state: "hidden" });
    await page.getByRole("button", { name: "Acessibilidade", exact: true }).click();
    await page.locator(".accessibility-panel-close").click();
    await page.locator(".accessibility-dialog").waitFor({ state: "hidden" });

    await checkPublicAccessibility(page);
    await checkAuthFormIsolation(page);

    await login(page, "sabrina@AgendaMed.com");
    await page.waitForURL(/\/paciente$/, { timeout: 15_000 });

    await page.locator('[data-section-id="triage"]').click();
    await page.getByRole("button", { name: "Iniciar pré-triagem" }).click();
    const triageInput = page.getByLabel("Sua resposta");
    await triageInput.fill(
      "Estou procurando acompanhamento para um problema no coração.",
    );
    await page.getByRole("button", { name: "Enviar resposta" }).click();
    await page
      .locator(".triage-messages .from-user p")
      .filter({ hasText: "Estou procurando acompanhamento" })
      .waitFor({ state: "visible", timeout: 15_000 });
    await page
      .locator(".triage-messages .from-assistant")
      .last()
      .waitFor({ state: "visible", timeout: 15_000 });

    await page
      .getByRole("button", { name: "Matchmaking", exact: true })
      .click();
    await page.getByLabel("Especialidade").selectOption({ label: "Cardiologia" });
    await page.getByRole("button", { name: "Encontrar profissionais" }).click();
    await page.getByText("Dra. Luiza Ferreira").waitFor({ state: "visible", timeout: 15_000 });
    if (await page.getByText("Dr. Altemar").count()) {
      throw new Error("Filtro deixou aparecer profissional incompatível.");
    }

    await page
      .getByRole("button", { name: "Solicitar consulta", exact: true })
      .first()
      .click();
    await page.getByText(/Aguarde a confirma/).waitFor({ state: "visible", timeout: 15_000 });
    await page.getByRole("button", { name: "Acessibilidade", exact: true }).click();
    await page.getByLabel("Tema").selectOption("dark");
    const theme = await page.locator("html").getAttribute("data-theme");
    if (theme !== "dark") throw new Error("Tema de acessibilidade não foi aplicado.");
    await page.waitForFunction(
      () => document.querySelector(".accessibility-status")?.textContent.includes("salvas neste dispositivo e na sua conta"),
      null,
      { timeout: 10_000 },
    ).catch(async () => {
      const status = await page.locator(".accessibility-status").textContent().catch(() => "ausente");
      throw new Error(`Preferência não foi salva antes da atualização: ${status}`);
    });
    await page.reload();
    await page.waitForLoadState("domcontentloaded");
    const persistedTheme = await page.locator("html").getAttribute("data-theme");
    if (persistedTheme !== "dark") {
      throw new Error("Tema de acessibilidade não persistiu após reload.");
    }
    await page.getByRole("button", { name: "Acessibilidade", exact: true }).click();
    await page.waitForFunction(
      () => document.querySelector(".accessibility-status")?.textContent.includes("na sua conta"),
      null,
      { timeout: 10_000 },
    ).catch(async () => {
      const status = await page.locator(".accessibility-status").textContent().catch(() => "ausente");
      throw new Error(`Preferência não foi sincronizada com a conta: ${status}`);
    });
    const accountPreferences = await page.evaluate(async () => {
      const response = await fetch(
        "http://127.0.0.1:5055/api/preferencias/acessibilidade",
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("callmed_token")}`,
          },
        },
      );
      return response.json();
    });
    if (accountPreferences?.preferences?.theme !== "dark") {
      throw new Error(`A API não persistiu a preferência da conta: ${JSON.stringify(accountPreferences)}`);
    }
    await page.evaluate(() => localStorage.removeItem("callmed_accessibility_preferences"));
    await page.getByRole("button", { name: "Sair", exact: true }).click();
    await page.getByLabel("E-mail").waitFor({ state: "visible" });
    await page.reload();
    await login(page, "sabrina@AgendaMed.com");
    await page.waitForURL(/\/paciente$/, { timeout: 15_000 });
    await page.getByRole("button", { name: "Acessibilidade", exact: true }).click();
    await page.waitForFunction(
      () => document.documentElement.dataset.theme === "dark",
      null,
      { timeout: 10_000 },
    ).catch(async () => {
      const value = await page.locator("#accessibility-theme").inputValue().catch(() => "ausente");
      throw new Error(`Preferência da conta não foi restaurada: ${value}`);
    });
    await page.getByLabel("Tema").selectOption("light");
    await page.evaluate(() => localStorage.removeItem("callmed_accessibility_preferences"));
    await page.getByRole("button", { name: "Sair", exact: true }).click();
    await page.getByLabel("E-mail").waitFor({ state: "visible" });
    await page.reload();
    await login(page, "sabrina@AgendaMed.com");
    await page.waitForURL(/\/paciente$/, { timeout: 15_000 });
    await page.getByRole("button", { name: "Acessibilidade", exact: true }).click();
    await page.waitForFunction(
      () => document.documentElement.dataset.theme === "light",
      null,
      { timeout: 10_000 },
    ).catch(async () => {
      const value = await page.locator("#accessibility-theme").inputValue().catch(() => "ausente");
      throw new Error(`Preferência não sincronizada antes do logout não foi recuperada: ${value}`);
    });
    await page.getByRole("button", { name: "Fechar acessibilidade" }).click();
    const homeButton = page.locator('[data-section-id="home"]');
    await homeButton.waitFor({ state: "visible" });
    await page.waitForFunction(
      () => document.querySelector('[data-section-id="home"]')?.getAttribute("aria-current") === "true",
    );
    await page.getByRole("button", { name: "Acessibilidade", exact: true }).click();
    await page.keyboard.press("Escape");
    await page.waitForFunction(
      () => document.querySelector('[data-section-id="home"]')?.getAttribute("aria-current") === "true",
    );
    if (pageErrors.length) {
      throw new Error(`Erro no navegador: ${pageErrors.join("; ")}`);
    }
    await context.close();

    const doctorContext = await browser.newContext();
    const doctorPage = await doctorContext.newPage();
    currentStage = "doctor login";
    await login(doctorPage, "altemar@clinica.com");
    await doctorPage.waitForURL(/\/profissional$/, { timeout: 15_000 });
    await doctorPage.waitForFunction(
      () => Boolean(document.querySelector(".care-shell")),
      null,
      { timeout: 15_000 },
    );
    await doctorPage.evaluate(() => {
      const user = JSON.parse(localStorage.getItem("callmed_user") || "{}");
      localStorage.setItem(
        "callmed_user",
        JSON.stringify({ ...user, id: "stale-id", tipo: "unrecognized" }),
      );
    });
    await doctorPage.reload();
    await doctorPage.waitForFunction(
      () => Boolean(document.querySelector(".care-shell")),
      null,
      { timeout: 15_000 },
    );
    const recoveredDoctor = await doctorPage.evaluate(() =>
      JSON.parse(localStorage.getItem("callmed_user") || "{}"),
    );
    if (
      recoveredDoctor.papel !== "medico" ||
      recoveredDoctor.medicoId !== 2 ||
      recoveredDoctor.id !== 2
    ) {
      throw new Error("A sessÃ£o mÃ©dica nÃ£o recuperou o perfil profissional do backend.");
    }
    await doctorContext.close();

    const legacyContext = await browser.newContext();
    let unavailableCurrentProfileCalls = 0;
    await legacyContext.route("**/api/auth/me", async (route) => {
      unavailableCurrentProfileCalls += 1;
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({ erro: "Rota de sessão ainda não implantada" }),
      });
    });
    const legacyPage = await legacyContext.newPage();
    currentStage = "legacy endpoint fallback login";
    await login(legacyPage, "altemar@clinica.com");
    await legacyPage.waitForURL(/\/profissional$/, { timeout: 15_000 });
    await legacyPage.waitForFunction(
      () => Boolean(document.querySelector(".care-shell")),
      null,
      { timeout: 15_000 },
    );
    currentStage = "legacy endpoint fallback session restore";
    await legacyPage.reload();
    await legacyPage.waitForFunction(
      () => Boolean(document.querySelector(".care-shell")),
      null,
      { timeout: 15_000 },
    );
    if (unavailableCurrentProfileCalls < 2) {
      throw new Error("A compatibilidade com o endpoint legado não foi exercitada.");
    }
    await legacyContext.close();

    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();
    currentStage = "admin login";
    await login(adminPage, "admin@AgendaMed.com");
    await adminPage.waitForURL(/\/admin$/, { timeout: 15_000 });
    await adminPage
      .getByRole("region", { name: "Indicadores administrativos" })
      .waitFor({ state: "visible", timeout: 15_000 });
    await adminPage.evaluate(() => {
      const user = JSON.parse(localStorage.getItem("callmed_user") || "{}");
      localStorage.setItem(
        "callmed_user",
        JSON.stringify({ ...user, id: "stale-id", tipo: "unrecognized" }),
      );
    });
    await adminPage.reload();
    await adminPage.waitForFunction(
      () => Boolean(document.querySelector('[aria-label="Indicadores administrativos"]')),
      null,
      { timeout: 15_000 },
    );
    const recoveredAdmin = await adminPage.evaluate(() =>
      JSON.parse(localStorage.getItem("callmed_user") || "{}"),
    );
    if (recoveredAdmin.papel !== "admin" || recoveredAdmin.id !== 1) {
      throw new Error("A sessÃ£o administrativa nÃ£o recuperou o perfil do backend.");
    }
    await adminPage.getByRole("button", { name: "Agenda", exact: true }).click();
    await adminPage.locator(".agenda-calendar-panel").waitFor({ state: "visible" });
    await adminPage.getByRole("button", { name: "Acessibilidade", exact: true }).click();
    await adminPage.locator(".accessibility-heading-actions button").first().click();
    await adminPage.waitForFunction(
      () => document.querySelector('[data-section-id="overview"]')?.getAttribute("aria-current") === "true",
    );
    await adminPage.getByRole("button", { name: "Acessibilidade", exact: true }).click();
    await adminPage.keyboard.press("Escape");
    await adminPage.waitForFunction(
      () => document.querySelector('[data-section-id="overview"]')?.getAttribute("aria-current") === "true",
    );
    await adminContext.close();

    await checkCanonicalFixtureAccounts(browser);
    await checkGenderFilterRefetch(browser);

    const viewports = [
      { label: "320", width: 320, height: 740 },
      { label: "375", width: 375, height: 812 },
      { label: "390", width: 390, height: 844 },
      { label: "430", width: 430, height: 932 },
      { label: "768", width: 768, height: 1024 },
      { label: "834", width: 834, height: 1112 },
      { label: "1024", width: 1024, height: 768 },
      { label: "1280", width: 1280, height: 720 },
      { label: "1366", width: 1366, height: 768 },
      { label: "1440", width: 1440, height: 900 },
    ];
    for (const viewport of viewports) {
      await checkPatientResponsiveness(browser, viewport.label, viewport);
    }

    console.log("E2E: paciente, médico, administrador, filtros, acessibilidade e responsividade passaram.");
  } finally {
    if (browser) await browser.close();
    frontend.kill();
    backend.kill();
  }
}

main().catch((error) => {
  console.error(`E2E falhou em ${currentStage}: ${error.message}`);
  process.exitCode = 1;
});
