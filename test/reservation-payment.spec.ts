import { expect, request, test, type BrowserContext, type Page } from "@playwright/test";
import { apiUrl } from "./support/availability-api";

const reservationId = "22222222-2222-4222-8222-222222222222";
const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==";
const pixPayload = "00020126580014br.gov.bcb.pix-teste";

type Overrides = Record<string, unknown>;

const fakeReservation = (overrides: Overrides = {}) => ({
  id: reservationId,
  status: "AWAITING_PAYMENT",
  checkIn: "2030-01-02",
  checkOut: "2030-01-04",
  guests: 2,
  nights: 2,
  nightlyPriceCents: 10000,
  totalCents: 20000,
  holdExpiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
  room: { id: "room-1", title: "Suíte Azul", propertyId: "property-1", propertyTitle: "Casa Central", city: "Curitiba", state: "PR", coverUrl: null },
  pix: { payload: pixPayload, encodedImage: png },
  cancelledBy: null,
  cancelReason: null,
  createdAt: "2030-01-01T00:00:00.000Z",
  ...overrides,
});

let current: Record<string, unknown>;
let reservationMissing: boolean;
let cancelCalls: unknown[];
let cancelResponse: { status: number; json: unknown };

async function mockReservationApi(page: Page) {
  await page.route("**/reservations/**", (route) => {
    const request = route.request();
    if (request.url().endsWith("/cancel")) {
      cancelCalls.push(request.postDataJSON());
      return route.fulfill({ status: cancelResponse.status, json: cancelResponse.json });
    }
    if (reservationMissing) return route.fulfill({ status: 404, json: { message: "Not Found" } });
    return route.fulfill({ status: 200, json: current });
  });
}

let sessionCookies: Parameters<BrowserContext["addCookies"]>[0];

test.beforeAll(async () => {
  const api = await request.newContext({ baseURL: apiUrl, extraHTTPHeaders: { "X-CSRF-Protection": "1" } });
  const login = await api.post("/auth/login", { data: { email: "hospede-1@seed.local", password: "Senha123!" } });
  expect(login.ok(), `login ${login.status()}`).toBe(true);
  sessionCookies = (await api.storageState()).cookies;
  await api.dispose();
});

test.beforeEach(async ({ context, page }) => {
  current = fakeReservation();
  reservationMissing = false;
  cancelCalls = [];
  cancelResponse = { status: 200, json: fakeReservation({ status: "CANCELLED", pix: null, cancelledBy: "GUEST" }) };
  await context.addCookies(sessionCookies);
  await mockReservationApi(page);
});

test.describe("pagamento da reserva", () => {
  test("mostra QR, código copia e cola e contagem regressiva", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto(`/reservas/${reservationId}`);

    await expect(page.getByRole("heading", { name: "Pague com PIX" })).toBeVisible();
    await expect(page.locator('img[alt="QR Code PIX"]')).toHaveAttribute("src", `data:image/png;base64,${png}`);
    await expect(page.getByLabel("Código PIX copia e cola")).toHaveValue(pixPayload);
    await expect(page.getByText(/Tempo restante para pagar: \d{2}:\d{2}/)).toBeVisible();

    await page.getByRole("button", { name: "Copiar código PIX" }).click();
    await expect(page.getByText("Código copiado", { exact: true })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(pixPayload);
  });

  test("mostra só o copia e cola quando o PIX vem sem imagem", async ({ page }) => {
    current = fakeReservation({ pix: { payload: pixPayload, encodedImage: null } });
    await page.goto(`/reservas/${reservationId}`);

    await expect(page.getByRole("heading", { name: "Pague com PIX" })).toBeVisible();
    await expect(page.getByLabel("Código PIX copia e cola")).toHaveValue(pixPayload);
    await expect(page.locator('img[alt="QR Code PIX"]')).toHaveCount(0);
  });

  test("troca para reserva confirmada quando a API muda o status", async ({ page }) => {
    await page.goto(`/reservas/${reservationId}`);
    await expect(page.getByRole("heading", { name: "Pague com PIX" })).toBeVisible();

    current = fakeReservation({ status: "CONFIRMED", pix: null });

    await expect(page.getByRole("heading", { name: "Reserva confirmada" })).toBeVisible({ timeout: 8000 });
    await expect(page.locator('img[alt="QR Code PIX"]')).toHaveCount(0);
  });

  test("contagem zerada aguarda a API em vez de expirar sozinha", async ({ page }) => {
    current = fakeReservation({ holdExpiresAt: new Date(Date.now() + 2000).toISOString() });
    await page.goto(`/reservas/${reservationId}`);

    await expect(page.getByText("Aguardando confirmação do pagamento…")).toBeVisible({ timeout: 6000 });
    await expect(page.getByRole("heading", { name: "Pague com PIX" })).toBeVisible();
  });

  test("reserva expirada mostra aviso e link para o quarto", async ({ page }) => {
    current = fakeReservation({ status: "EXPIRED", pix: null });
    await page.goto(`/reservas/${reservationId}`);

    await expect(page.getByRole("heading", { name: "O prazo de pagamento terminou" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Tentar novamente" })).toHaveAttribute("href", "/imoveis/property-1/quartos/room-1");
  });

  test("reserva cancelada mostra quem cancelou e o motivo", async ({ page }) => {
    current = fakeReservation({ status: "CANCELLED", pix: null, cancelledBy: "OWNER", cancelReason: "Imprevisto no imóvel" });
    await page.goto(`/reservas/${reservationId}`);

    await expect(page.getByRole("heading", { name: "Reserva cancelada" })).toBeVisible();
    await expect(page.getByText("Cancelada pelo anfitrião.")).toBeVisible();
    await expect(page.getByText("Imprevisto no imóvel")).toBeVisible();
  });

  test("reserva inexistente mostra mensagem", async ({ page }) => {
    reservationMissing = true;
    await page.goto(`/reservas/${reservationId}`);

    await expect(page.getByText("Reserva não encontrada.")).toBeVisible();
  });

  test("cancelar pede confirmação e envia o cancelamento uma vez", async ({ page }) => {
    await page.goto(`/reservas/${reservationId}`);
    await page.getByRole("button", { name: "Cancelar reserva" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText(/código PIX deixará de valer/)).toBeVisible();
    expect(cancelCalls).toHaveLength(0);

    await dialog.getByRole("button", { name: "Cancelar reserva" }).click();

    await expect(page.getByRole("heading", { name: "Reserva cancelada" })).toBeVisible();
    expect(cancelCalls).toEqual([{}]);
  });

  test("cancelar reserva confirmada avisa que o reembolso não é automático", async ({ page }) => {
    current = fakeReservation({ status: "CONFIRMED", pix: null });
    await page.goto(`/reservas/${reservationId}`);
    await page.getByRole("button", { name: "Cancelar reserva" }).click();

    await expect(page.getByRole("dialog").getByText(/reembolso não é automático/)).toBeVisible();
  });

  test("erro 409 no cancelamento mostra a mensagem da API", async ({ page }) => {
    cancelResponse = { status: 409, json: { message: "Esta reserva não pode mais ser cancelada." } };
    await page.goto(`/reservas/${reservationId}`);
    await page.getByRole("button", { name: "Cancelar reserva" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Cancelar reserva" }).click();

    await expect(page.getByRole("alert").filter({ hasText: "Esta reserva não pode mais ser cancelada." })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Pague com PIX" })).toBeVisible();
  });

  test("erro 409 ao cancelar reserva confirmada recarrega a reserva", async ({ page }) => {
    current = fakeReservation({ status: "CONFIRMED", pix: null });
    cancelResponse = { status: 409, json: { message: "Esta reserva não pode mais ser cancelada." } };
    await page.goto(`/reservas/${reservationId}`);
    await expect(page.getByRole("heading", { name: "Reserva confirmada" })).toBeVisible();
    current = fakeReservation({ status: "CANCELLED", pix: null, cancelledBy: "OWNER" });

    await page.getByRole("button", { name: "Cancelar reserva" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Cancelar reserva" }).click();

    await expect(page.getByRole("alert").filter({ hasText: "Esta reserva não pode mais ser cancelada." })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Reserva cancelada" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Cancelar reserva" })).toHaveCount(0);
  });

  test("reserva com check-in feito mostra que o hóspede está hospedado", async ({ page }) => {
    current = fakeReservation({ status: "CHECKED_IN", pix: null });
    await page.goto(`/reservas/${reservationId}`);

    await expect(page.getByRole("heading", { name: "Você está hospedado" })).toBeVisible();
    await expect(page.getByText("Pagamento confirmado. Sua estadia está garantida.")).toHaveCount(0);
  });

  test("reserva com check-out feito mostra a estadia concluída", async ({ page }) => {
    current = fakeReservation({ status: "CHECKED_OUT", pix: null });
    await page.goto(`/reservas/${reservationId}`);

    await expect(page.getByRole("heading", { name: "Estadia concluída" })).toBeVisible();
    await expect(page.getByText("Pagamento confirmado. Sua estadia está garantida.")).toHaveCount(0);
  });
});

test.describe("minhas reservas", () => {
  test("lista vazia mostra o estado vazio", async ({ page }) => {
    await page.goto("/reservas");

    await expect(page.getByText("Você ainda não tem reservas.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Ver quartos disponíveis" })).toHaveAttribute("href", "/anuncios");
  });

  test("menu da conta leva para as reservas", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto("/");
    await page.getByRole("button", { name: "Minha conta" }).click();

    await expect(page.getByRole("menuitem", { name: "Minhas reservas" })).toHaveAttribute("href", "/reservas");
  });

  test.describe("sem login", () => {
    test.beforeEach(async ({ context }) => {
      await context.clearCookies();
    });

    test("lista pede login", async ({ page }) => {
      await page.goto("/reservas");
      await expect(page.getByText("Entre para ver suas reservas")).toBeVisible();
    });

    test("detalhe pede login", async ({ page }) => {
      await page.goto(`/reservas/${reservationId}`);
      await expect(page.getByText("Entre para ver suas reservas")).toBeVisible();
    });
  });
});
