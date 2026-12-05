import { createServer, type Server } from "node:http";
import { expect, test } from "@playwright/test";

let server: Server;
let connection: { status: string; sellerId: string | null; expiresAt: string | null; testConnection?: boolean };
let getStatus = 200;
let authorizeStatus = 200;
let authorizationUrl = "https://auth.mercadopago.com.br/authorization?client_id=123&state=opaque";
let authorizeCalls = 0;
let disconnectStatus = 204;
let disconnectCalls = 0;

test.beforeAll(async () => {
  server = createServer((request, response) => {
    response.setHeader("Content-Type", "application/json");
    response.setHeader("Access-Control-Allow-Origin", "http://localhost:3001");
    response.setHeader("Access-Control-Allow-Credentials", "true");
    response.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
    response.setHeader("Access-Control-Allow-Headers", "Content-Type, X-CSRF-Protection");
    if (request.method === "OPTIONS") return response.writeHead(204).end();
    if (request.url === "/users/me") return response.end(JSON.stringify({ id: "owner-1", name: "Ana Proprietária", email: "ana@example.com", roles: ["OWNER"] }));
    if (request.url === "/notifications") return response.end(JSON.stringify({ items: [], unreadCount: 0 }));
    if (request.url === "/owner/properties") return response.end("[]");
    if (request.url === "/owner/payment-connection" && request.method === "DELETE") {
      disconnectCalls += 1;
      if (disconnectStatus !== 204) return response.writeHead(disconnectStatus).end(JSON.stringify({ message: "Nenhuma conta Mercado Pago conectada." }));
      connection = { status: "NOT_CONNECTED", sellerId: null, expiresAt: null };
      return response.writeHead(204).end();
    }
    if (request.url === "/owner/payment-connection") return response.writeHead(getStatus).end(JSON.stringify(connection));
    if (request.url === "/owner/payment-connection/authorize" && request.method === "POST") {
      authorizeCalls += 1;
      return response.writeHead(authorizeStatus).end(JSON.stringify(authorizeStatus === 200 ? { authorizationUrl } : { message: "Não foi possível iniciar a conexão." }));
    }
    response.writeHead(404).end("{}");
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(3049, "127.0.0.1", resolve);
  });
});

test.afterAll(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test.beforeEach(async ({ context }) => {
  connection = { status: "NOT_CONNECTED", sellerId: null, expiresAt: null };
  getStatus = 200;
  authorizeStatus = 200;
  authorizationUrl = "https://auth.mercadopago.com.br/authorization?client_id=123&state=opaque";
  authorizeCalls = 0;
  disconnectStatus = 204;
  disconnectCalls = 0;
  await context.addCookies([{ name: "access_token", value: "test-session", domain: "localhost", path: "/" }]);
});

test("orienta conectar a conta e redireciona somente ao Mercado Pago", async ({ page }) => {
  await page.route("https://auth.mercadopago.com.br/**", (route) => route.fulfill({ body: "Autorização Mercado Pago" }));
  await page.goto("/meus-imoveis/recebimentos");
  await expect(page.getByRole("heading", { name: "Recebimentos", exact: true })).toBeVisible();
  await expect(page.getByText("Nenhuma conta conectada", { exact: true })).toBeVisible();
  await expect(page.getByText(/não cobra comissão por reserva/)).toBeVisible();
  await page.getByRole("button", { name: "Conectar Mercado Pago", exact: true }).click();
  await expect(page).toHaveURL(authorizationUrl);
  expect(authorizeCalls).toBe(1);
});

test("mostra conexão confirmada pelo backend oferecendo apenas desconectar", async ({ page }) => {
  connection = { status: "CONNECTED", sellerId: "3903519640", expiresAt: "2030-01-01T00:00:00.000Z" };
  await page.goto("/meus-imoveis/recebimentos?connection=connected");
  await expect(page.getByText("Conta conectada", { exact: true })).toBeVisible();
  await expect(page.getByText("3903519640", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Conectar|Reconectar|Trocar/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Desconectar conta", exact: true })).toBeVisible();
});

test("desconecta somente após confirmar e explica o efeito nas reservas", async ({ page }) => {
  connection = { status: "CONNECTED", sellerId: "3903519640", expiresAt: "2030-01-01T00:00:00.000Z" };
  await page.goto("/meus-imoveis/recebimentos");
  await page.getByRole("button", { name: "Desconectar conta", exact: true }).click();
  const confirmation = page.getByRole("group", { name: "Desconectar esta conta Mercado Pago?" });
  await expect(confirmation.getByText(/deixam de aceitar novas reservas/)).toBeVisible();
  await expect(confirmation.getByText(/aguardando pagamento serão canceladas/)).toBeVisible();
  await expect(confirmation.getByText(/já pagas continuam confirmadas/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Manter conectada", exact: true })).toBeFocused();
  await page.getByRole("button", { name: "Manter conectada", exact: true }).click();
  await expect(confirmation).toHaveCount(0);
  expect(disconnectCalls).toBe(0);
  await page.getByRole("button", { name: "Desconectar conta", exact: true }).click();
  await page.getByRole("button", { name: "Confirmar desconexão", exact: true }).click();
  await expect(page.getByText("Nenhuma conta conectada", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Conectar Mercado Pago", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Desconectar conta", exact: true })).toHaveCount(0);
  expect(disconnectCalls).toBe(1);
});

test("mantém a conta exibida quando a desconexão falha", async ({ page }) => {
  connection = { status: "REAUTH_REQUIRED", sellerId: "3903519640", expiresAt: "2020-01-01T00:00:00.000Z" };
  disconnectStatus = 404;
  await page.goto("/meus-imoveis/recebimentos");
  await page.getByRole("button", { name: "Desconectar conta", exact: true }).click();
  await page.getByRole("button", { name: "Confirmar desconexão", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Nenhuma conta Mercado Pago conectada." })).toBeVisible();
  await expect(page.getByText("3903519640", { exact: true })).toBeVisible();
});

test("parâmetro de retorno não transforma conta sem conexão em conectada", async ({ page }) => {
  await page.goto("/meus-imoveis/recebimentos?connection=connected");
  await expect(page.getByText("Nenhuma conta conectada", { exact: true })).toBeVisible();
  await expect(page.getByText("Conta conectada", { exact: true })).toHaveCount(0);
});

test("identifica credencial de teste que precisa de revisão sem apresentá-la como conta conectada", async ({ page }) => {
  connection = { status: "REAUTH_REQUIRED", sellerId: "3903519640", expiresAt: "2020-01-01T00:00:00.000Z", testConnection: true };
  await page.goto("/meus-imoveis/recebimentos");
  await expect(page.getByText("Configuração de teste necessária", { exact: true })).toBeVisible();
  await expect(page.getByText("Conta conectada", { exact: true })).toHaveCount(0);
  await expect(page.getByText(/não valida o OAuth/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Conectar|Reconectar/ })).toHaveCount(0);
});

test("diferencia credencial de teste cadastrada de conexão autorizada", async ({ page }) => {
  connection = { status: "CONNECTED", sellerId: "3903519640", expiresAt: "2030-01-01T00:00:00.000Z", testConnection: true };
  await page.goto("/meus-imoveis/recebimentos");
  await expect(page.getByText("Credencial de teste cadastrada", { exact: true })).toBeVisible();
  await expect(page.getByText("Conta conectada", { exact: true })).toHaveCount(0);
  await expect(page.getByText(/cadastrada para o ambiente de teste/)).toBeVisible();
});

for (const status of ["CONNECTED", "REAUTH_REQUIRED"]) {
  test(`permite autorizar a conta por OAuth após vínculo provisório ${status}`, async ({ page }) => {
    connection = { status, sellerId: "3903519640", expiresAt: "2030-01-01T00:00:00.000Z", testConnection: true };
    await page.route("https://auth.mercadopago.com.br/**", (route) => route.fulfill({ body: "Autorização Mercado Pago" }));
    await page.goto("/meus-imoveis/recebimentos");
    await page.getByRole("button", { name: "Autorizar Mercado Pago", exact: true }).click();
    await expect(page).toHaveURL(authorizationUrl);
    expect(authorizeCalls).toBe(1);
  });
}

for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
  test(`permite abrir recebimentos pelo menu da conta em ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/meus-imoveis");
    const menu = page.getByRole("button", { name: "Minha conta", exact: true });
    await menu.focus();
    await menu.press("Enter");
    const link = page.getByRole("menuitem", { name: "Recebimentos", exact: true });
    await expect(link).toBeVisible();
    await link.click();
    await expect(page).toHaveURL("/meus-imoveis/recebimentos");
    await expect(page.getByRole("heading", { name: "Recebimentos", exact: true })).toBeVisible();
  });
}

test("solicita reconexão sem prometer que pagamentos antigos estão perdidos", async ({ page }) => {
  connection = { status: "REAUTH_REQUIRED", sellerId: "3903519640", expiresAt: "2020-01-01T00:00:00.000Z" };
  await page.goto("/meus-imoveis/recebimentos");
  await expect(page.getByText("Reconexão necessária", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Reconectar Mercado Pago" })).toBeVisible();
});

test("exibe falha de retorno e mantém o estado consultado no backend", async ({ page }) => {
  await page.goto("/meus-imoveis/recebimentos?connection=failed");
  await expect(page.getByRole("alert").filter({ hasText: "A conexão não foi concluída" })).toBeVisible();
  await expect(page.getByText("Nenhuma conta conectada", { exact: true })).toBeVisible();
});

test("recusa URL externa devolvida pelo backend sem sair da página", async ({ page }) => {
  authorizationUrl = "https://evil.example/authorization";
  await page.goto("/meus-imoveis/recebimentos");
  await page.getByRole("button", { name: "Conectar Mercado Pago", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Não foi possível iniciar a conexão com o Mercado Pago" })).toBeVisible();
  await expect(page).toHaveURL(/\/meus-imoveis\/recebimentos$/);
});

test("falha de consulta permite tentar novamente e não oferece conectar às cegas", async ({ page }) => {
  getStatus = 503;
  await page.goto("/meus-imoveis/recebimentos");
  await expect(page.getByRole("alert").filter({ hasText: "Não foi possível carregar sua conexão" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Conectar Mercado Pago", exact: true })).toHaveCount(0);
  getStatus = 200;
  await page.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(page.getByText("Nenhuma conta conectada", { exact: true })).toBeVisible();
});

test("falha ao iniciar autorização mantém a conta sem conexão e permite repetir", async ({ page }) => {
  authorizeStatus = 503;
  await page.goto("/meus-imoveis/recebimentos");
  await page.getByRole("button", { name: "Conectar Mercado Pago", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Não foi possível iniciar a conexão." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Conectar Mercado Pago", exact: true })).toBeEnabled();
  await expect(page.getByText("Nenhuma conta conectada", { exact: true })).toBeVisible();
  expect(authorizeCalls).toBe(1);
});

test("bloqueia reenvio enquanto a autorização está sendo preparada", async ({ page }) => {
  let release!: () => void;
  const held = new Promise<void>((resolve) => { release = resolve; });
  let posts = 0;
  await page.route("**/owner/payment-connection/authorize", async (route) => {
    posts += 1;
    await held;
    await route.fulfill({ status: 503, json: { message: "Não foi possível iniciar a conexão." } });
  });
  await page.goto("/meus-imoveis/recebimentos");
  await page.getByRole("button", { name: "Conectar Mercado Pago", exact: true }).click();
  const pending = page.getByRole("button", { name: "Abrindo Mercado Pago..." });
  await expect(pending).toBeDisabled();
  await pending.click({ force: true });
  expect(posts).toBe(1);
  release();
  await expect(page.getByRole("button", { name: "Conectar Mercado Pago", exact: true })).toBeEnabled();
});
