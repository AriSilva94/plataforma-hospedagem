import { expect, request, test, type BrowserContext, type Page } from "@playwright/test";
import { notificationAudience, notificationHref, notificationType } from "@/lib/notifications";
import { apiUrl } from "./support/availability-api";

const reservationId = "33333333-3333-4333-8333-333333333333";

const fakeNotification = (id: string, overrides: Record<string, unknown> = {}) => ({
  id,
  type: notificationType.RESERVATION_CONFIRMED,
  reservationId,
  readAt: null,
  createdAt: "2030-01-01T12:00:00.000Z",
  message: `Mensagem ${id}`,
  audience: notificationAudience.GUEST,
  ...overrides,
});

type ListResponse = { status: number; json: unknown };

let sessionCookies: Parameters<BrowserContext["addCookies"]>[0];
let listResponse: ListResponse;
let listCalls: number;
let readCalls: number;

async function mockNotificationsApi(page: Page) {
  await page.route("**/notifications", (route) => {
    listCalls += 1;
    return route.fulfill({ status: listResponse.status, json: listResponse.json });
  });
  await page.route("**/notifications/read", (route) => {
    readCalls += 1;
    return route.fulfill({ status: 204 });
  });
}

const twoUnread = () => ({
  unread: 2,
  items: [
    fakeNotification("a", { message: "Reserva confirmada: Suíte Azul, 10/01 a 12/01." }),
    fakeNotification("b", { message: "Nova reserva em Suíte Azul, 10/01 a 12/01.", type: notificationType.RESERVATION_RECEIVED, audience: notificationAudience.OWNER }),
    fakeNotification("c", { message: "Reserva expirada.", readAt: "2030-01-01T13:00:00.000Z" }),
  ],
});

const bell = (page: Page) => page.getByRole("button", { name: /^Notificações/ });

test.describe("regras puras", () => {
  test("notificationHref segue a audiência", () => {
    expect(notificationHref({ audience: notificationAudience.OWNER, reservationId })).toBe("/meus-imoveis/reservas");
    expect(notificationHref({ audience: notificationAudience.OWNER, reservationId: null })).toBe("/meus-imoveis/reservas");
    expect(notificationHref({ audience: notificationAudience.GUEST, reservationId })).toBe(`/reservas/${reservationId}`);
    expect(notificationHref({ audience: notificationAudience.GUEST, reservationId: null })).toBeUndefined();
  });
});

test.describe("sino de notificações", () => {
  test.beforeAll(async () => {
    const api = await request.newContext({ baseURL: apiUrl, extraHTTPHeaders: { "X-CSRF-Protection": "1" } });
    const login = await api.post("/auth/login", { data: { email: "hospede-1@seed.local", password: "Senha123!" } });
    expect(login.ok(), `login ${login.status()}`).toBe(true);
    sessionCookies = (await api.storageState()).cookies;
    await api.dispose();
  });

  test.beforeEach(async ({ context, page }) => {
    await context.addCookies(sessionCookies);
    listResponse = { status: 200, json: twoUnread() };
    listCalls = 0;
    readCalls = 0;
    await mockNotificationsApi(page);
  });

  test("mostra o contador e marca como lidas ao abrir", async ({ page }) => {
    await page.goto("/");
    const button = bell(page);
    await expect(button).toHaveAttribute("aria-label", "Notificações, 2 não lidas");
    await expect(button).toContainText("2");
    expect(readCalls).toBe(0);

    await button.click();
    const panel = page.getByRole("dialog", { name: "Notificações" });
    await expect(panel).toContainText("Reserva confirmada: Suíte Azul, 10/01 a 12/01.");
    await expect(panel).toContainText("Nova reserva em Suíte Azul, 10/01 a 12/01.");
    await expect(panel).toContainText("Reserva expirada.");
    await expect(button).toHaveAttribute("aria-label", "Notificações");
    await expect(button).not.toContainText("2");
    await expect(panel.getByText("Não lida:")).toHaveCount(2);
    expect(readCalls).toBe(1);
  });

  test("leva cada item ao destino da sua audiência", async ({ page }) => {
    listResponse = {
      status: 200,
      json: {
        unread: 4,
        items: [
          fakeNotification("guest-cancel", { type: notificationType.RESERVATION_CANCELLED, message: "Cancelada pelo anfitrião." }),
          fakeNotification("owner-cancel", {
            type: notificationType.RESERVATION_CANCELLED,
            audience: notificationAudience.OWNER,
            message: "Cancelada pelo hóspede.",
          }),
          fakeNotification("owner-received", {
            type: notificationType.RESERVATION_RECEIVED,
            audience: notificationAudience.OWNER,
            message: "Nova reserva.",
          }),
          fakeNotification("no-link", { reservationId: null, message: "Sem reserva." }),
        ],
      },
    };
    await page.goto("/");
    await bell(page).click();
    const panel = page.getByRole("dialog", { name: "Notificações" });

    await expect(panel.getByRole("link", { name: /Cancelada pelo anfitrião\./ })).toHaveAttribute("href", `/reservas/${reservationId}`);
    await expect(panel.getByRole("link", { name: /Cancelada pelo hóspede\./ })).toHaveAttribute("href", "/meus-imoveis/reservas");
    await expect(panel.getByRole("link", { name: /Nova reserva\./ })).toHaveAttribute("href", "/meus-imoveis/reservas");
    await expect(panel.getByText("Sem reserva.")).toBeVisible();
    await expect(panel.getByRole("link", { name: /Sem reserva\./ })).toHaveCount(0);
  });

  test("mostra o estado vazio sem marcar como lidas", async ({ page }) => {
    listResponse = { status: 200, json: { unread: 0, items: [] } };
    await page.goto("/");
    await expect(bell(page)).toHaveAttribute("aria-label", "Notificações");
    await bell(page).click();

    await expect(page.getByRole("dialog", { name: "Notificações" })).toContainText("Você não tem notificações.");
    expect(readCalls).toBe(0);
  });

  test("limita o contador a 9+", async ({ page }) => {
    listResponse = { status: 200, json: { unread: 25, items: [fakeNotification("a")] } };
    await page.goto("/");

    await expect(bell(page)).toHaveAttribute("aria-label", "Notificações, 25 não lidas");
    await expect(bell(page)).toContainText("9+");
  });

  test("falha na busca não quebra a página e só aparece ao abrir", async ({ page }) => {
    listResponse = { status: 500, json: { message: "erro" } };
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/");

    await expect(bell(page)).toHaveAttribute("aria-label", "Notificações");
    await expect(page.getByText("Não foi possível carregar as notificações.")).toBeHidden();

    await bell(page).click();
    await expect(page.getByRole("dialog", { name: "Notificações" })).toContainText("Não foi possível carregar as notificações.");
    await expect(page.getByRole("navigation", { name: "Navegação principal" })).toBeAttached();
    expect(errors).toEqual([]);
  });

  test("busca de novo ao abrir e ao voltar para a aba", async ({ page }) => {
    await page.goto("/");
    await expect(bell(page)).toHaveAttribute("aria-label", "Notificações, 2 não lidas");
    const afterMount = listCalls;

    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect.poll(() => listCalls).toBeGreaterThan(afterMount);
    const afterVisibility = listCalls;

    await bell(page).click();
    await expect.poll(() => listCalls).toBeGreaterThan(afterVisibility);
  });

  test("cabe na largura de um celular", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto("/");
    await bell(page).click();

    const box = await page.getByRole("dialog", { name: "Notificações" }).boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(360);
  });
});

test.describe("visitante", () => {
  test("não vê o sino", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("button", { name: /^Notificações/ })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Entrar" }).first()).toBeAttached();
  });
});
