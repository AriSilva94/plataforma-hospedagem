import { expect, request, test, type BrowserContext, type Page } from "@playwright/test";
import { isOwnerEditableDay, parseIsoDate, type RoomAvailability } from "@/lib/availability";
import { archivedRoomMessage, isArchivedRoomResponse } from "@/lib/properties";
import { estimatedNetCents } from "@/lib/owner-payment-connection";
import { ownerCancelReasonError } from "@/lib/reservations";
import { apiUrl, findSeedRoom, loginAsOwner } from "./support/availability-api";

const room = { id: "room-1", title: "Suíte Azul", propertyId: "property-1", propertyTitle: "Casa Central", city: "Curitiba", state: "PR", coverUrl: null };

const fakeOwnerReservation = (id: string, overrides: Record<string, unknown> = {}) => ({
  id,
  status: "CONFIRMED",
  checkIn: "2030-01-02",
  checkOut: "2030-01-04",
  guests: 2,
  nights: 2,
  nightlyPriceCents: 10000,
  totalCents: 20000,
  holdExpiresAt: "2030-01-01T00:15:00.000Z",
  room,
  guest: { name: "Maria Hóspede" },
  cancelledBy: null,
  cancelReason: null,
  createdAt: "2030-01-01T00:00:00.000Z",
  ...overrides,
});

const reservationsFixture = () => [
  fakeOwnerReservation("res-confirmed"),
  fakeOwnerReservation("res-awaiting", { status: "AWAITING_PAYMENT", guest: { name: "João Aguardando" }, totalCents: 35000 }),
  fakeOwnerReservation("res-cancelled", { status: "CANCELLED", guest: { name: "Ana Cancelada" }, cancelledBy: "GUEST", cancelReason: "Mudança de planos" }),
];

type Cookies = Parameters<BrowserContext["addCookies"]>[0];

let sessionCookies: Cookies;
let guestCookies: Cookies;
let listCalls: number;
let seedRoom: Awaited<ReturnType<typeof findSeedRoom>>;
let listResponse: { status: number; json: unknown };
let cancelResponse: { status: number; json: unknown };
let cancelCalls: unknown[];

test.beforeAll(async () => {
  seedRoom = await findSeedRoom();
  const owner = await loginAsOwner(seedRoom.ownerEmail);
  sessionCookies = (await owner.storageState()).cookies;
  await owner.dispose();
  const guest = await request.newContext({ baseURL: apiUrl, extraHTTPHeaders: { "X-CSRF-Protection": "1" } });
  const login = await guest.post("/auth/login", { data: { email: "hospede-1@seed.local", password: "Senha123!" } });
  expect(login.ok(), `login ${login.status()}`).toBe(true);
  guestCookies = (await guest.storageState()).cookies;
  await guest.dispose();
});

test.beforeEach(async ({ context, page }) => {
  await context.addCookies(sessionCookies);
  listResponse = { status: 200, json: { items: reservationsFixture() } };
  cancelCalls = [];
  listCalls = 0;
  cancelResponse = { status: 200, json: { ...fakeOwnerReservation("res-confirmed", { status: "CANCELLED", cancelledBy: "OWNER", cancelReason: "Manutenção" }), pix: null } };
  await page.route("**/owner/reservations", (route) => {
    listCalls += 1;
    return route.fulfill({ status: listResponse.status, json: listResponse.json });
  });
  await page.route("**/owner/reservations/*/cancel", (route) => {
    cancelCalls.push(route.request().postDataJSON());
    return route.fulfill({ status: cancelResponse.status, json: cancelResponse.json });
  });
});

async function openCancelDialog(page: Page) {
  await page.goto("/meus-imoveis/reservas");
  await page.getByRole("button", { name: /^Cancelar reserva de Maria Hóspede/ }).click();
  return page.getByRole("dialog", { name: "Cancelar reserva" });
}

test.describe("regras puras", () => {
  const availability: RoomAvailability = {
    today: "2030-01-01",
    windowEnd: "2030-12-31",
    blockedWeekdays: [],
    blockedDates: [],
    heldDates: ["2030-01-10"],
    reservedDates: ["2030-01-15"],
  };

  test("noites em reserva e reservadas não são editáveis pelo dono", () => {
    expect(isOwnerEditableDay(parseIsoDate("2030-01-10"), availability)).toBe(false);
    expect(isOwnerEditableDay(parseIsoDate("2030-01-15"), availability)).toBe(false);
    expect(isOwnerEditableDay(parseIsoDate("2030-01-12"), availability)).toBe(true);
    expect(isOwnerEditableDay(parseIsoDate("2029-12-31"), availability)).toBe(false);
  });

  test("motivo do cancelamento exige 3 a 500 caracteres após aparar", () => {
    expect(ownerCancelReasonError("  ab  ")).toBeDefined();
    expect(ownerCancelReasonError("  abc  ")).toBeUndefined();
    expect(ownerCancelReasonError("a".repeat(501))).toBeDefined();
  });

  test("estima o líquido da diária com a taxa de 0,99% arredondada ao centavo", () => {
    expect(estimatedNetCents(15000)).toBe(14851);
    expect(estimatedNetCents(10000)).toBe(9901);
    expect(estimatedNetCents(5050)).toBe(5000);
  });

  test("reconhece a resposta de quarto arquivado", () => {
    expect(isArchivedRoomResponse({ archived: true })).toBe(true);
    expect(isArchivedRoomResponse(null)).toBe(false);
  });
});

test.describe("reservas recebidas", () => {
  test("mostra o valor líquido recebido do Mercado Pago com total e taxa, e só o total quando ainda não há recebimento", async ({ page }) => {
    listResponse = {
      status: 200,
      json: { items: [fakeOwnerReservation("res-confirmed", { netReceivedCents: 19802 }), fakeOwnerReservation("res-awaiting", { status: "AWAITING_PAYMENT", guest: { name: "João Aguardando" }, totalCents: 35000 })] },
    };
    await page.goto("/meus-imoveis/reservas");
    const confirmed = page.getByRole("listitem").filter({ hasText: "Maria Hóspede" });
    await expect(confirmed.getByText("Você recebeu R$ 198,02")).toBeVisible();
    await expect(confirmed.getByText("Recebido no Mercado Pago · pago R$ 200,00, taxa R$ 1,98")).toBeVisible();
    const awaiting = page.getByRole("listitem").filter({ hasText: "João Aguardando" });
    await expect(awaiting.getByText("R$ 350,00", { exact: true })).toBeVisible();
    await expect(awaiting.getByText(/Recebido no Mercado Pago/)).toHaveCount(0);
  });

  test("lista hóspede pelo nome, datas, total e status sem e-mail ou telefone", async ({ page }) => {
    await page.goto("/meus-imoveis/reservas");

    await expect(page.getByRole("heading", { name: "Reservas recebidas" })).toBeVisible();
    await expect(page.getByText("Maria Hóspede")).toBeVisible();
    await expect(page.getByText("02/01/2030 → 04/01/2030").first()).toBeVisible();
    await expect(page.getByText(/R\$\s*200,00/).first()).toBeVisible();
    await expect(page.getByText("Confirmada", { exact: true })).toBeVisible();
    await expect(page.getByText("Aguardando pagamento", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Cancelada", { exact: true })).toBeVisible();
    await expect(page.getByText("Motivo: Mudança de planos")).toBeVisible();
    await expect(page.locator("main")).not.toContainText(/@|\(\d{2}\)\s?\d{4,5}-?\d{4}/);
  });

  test("filtros reduzem a lista e o botão de cancelar aparece só em confirmadas", async ({ page }) => {
    await page.goto("/meus-imoveis/reservas");
    await expect(page.getByRole("button", { name: /^Cancelar reserva de/ })).toHaveCount(1);

    await page.getByRole("button", { name: "Canceladas", exact: true }).click();
    await expect(page.getByText("Ana Cancelada")).toBeVisible();
    await expect(page.getByText("Maria Hóspede")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Cancelar reserva de/ })).toHaveCount(0);

    await page.getByRole("button", { name: "Expiradas", exact: true }).click();
    await expect(page.getByText("Nenhuma reserva com esta situação.")).toBeVisible();

    await page.getByRole("button", { name: "Todas", exact: true }).click();
    await expect(page.getByText("João Aguardando")).toBeVisible();
  });

  test("motivo curto bloqueia o envio e mostra a validação", async ({ page }) => {
    const dialog = await openCancelDialog(page);
    const submit = dialog.getByRole("button", { name: "Cancelar reserva", exact: true });
    await expect(submit).toBeDisabled();

    await dialog.getByLabel("Motivo do cancelamento").fill("  ab  ");
    await expect(submit).toBeDisabled();
    await expect(dialog.getByRole("alert")).toHaveText("Informe o motivo com pelo menos 3 caracteres.");
    await expect(dialog.getByLabel("Motivo do cancelamento")).toHaveAttribute("aria-invalid", "true");
    expect(cancelCalls).toHaveLength(0);
  });

  test("motivo válido envia uma vez e marca a reserva como cancelada", async ({ page }) => {
    const dialog = await openCancelDialog(page);
    await dialog.getByLabel("Motivo do cancelamento").fill("  Manutenção  ");
    await dialog.getByRole("button", { name: "Cancelar reserva", exact: true }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByText("Motivo: Manutenção")).toBeVisible();
    await expect(page.getByText("Cancelada por você.")).toBeVisible();
    expect(cancelCalls).toEqual([{ reason: "Manutenção" }]);
    await expect(page.getByRole("button", { name: /^Cancelar reserva de/ })).toHaveCount(0);
  });

  test("mostra a mensagem do backend dentro do diálogo quando o cancelamento falha", async ({ page }) => {
    cancelResponse = { status: 409, json: { message: "Esta reserva não pode mais ser cancelada." } };
    const dialog = await openCancelDialog(page);
    await dialog.getByLabel("Motivo do cancelamento").fill("Manutenção");
    await dialog.getByRole("button", { name: "Cancelar reserva", exact: true }).click();

    await expect(dialog.getByRole("alert").filter({ hasText: "Esta reserva não pode mais ser cancelada." })).toBeVisible();
    expect(cancelCalls).toHaveLength(1);
  });

  test("bloqueia reenvio e fechamento enquanto o cancelamento está pendente", async ({ page }) => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    let posts = 0;
    await page.route("**/owner/reservations/*/cancel", async (route) => {
      posts += 1;
      await held;
      await route.fulfill({ status: cancelResponse.status, json: cancelResponse.json });
    });
    const dialog = await openCancelDialog(page);
    await dialog.getByLabel("Motivo do cancelamento").fill("Manutenção");
    await dialog.getByRole("button", { name: "Cancelar reserva", exact: true }).click();

    const pending = dialog.getByRole("button", { name: "Cancelando..." });
    await expect(pending).toBeDisabled();
    await expect(dialog.getByLabel("Motivo do cancelamento")).toBeDisabled();
    await expect(dialog.getByRole("button", { name: "Voltar" })).toBeDisabled();
    await pending.click({ force: true });
    await pending.click({ force: true });
    await page.keyboard.press("Escape");
    await page.mouse.click(5, 5);
    await expect(dialog).toBeVisible();

    release();
    await expect(dialog).toBeHidden();
    await expect(page.getByText("Cancelada por você.")).toBeVisible();
    expect(posts).toBe(1);
  });

  test("atualiza a lista quando o cancelamento falha por conflito", async ({ page }) => {
    cancelResponse = { status: 409, json: { message: "Esta reserva não pode mais ser cancelada." } };
    const dialog = await openCancelDialog(page);
    listResponse = {
      status: 200,
      json: { items: [fakeOwnerReservation("res-confirmed", { status: "CANCELLED", cancelledBy: "GUEST", cancelReason: "Desistência" })] },
    };
    await dialog.getByLabel("Motivo do cancelamento").fill("Manutenção");
    const callsBefore = listCalls;
    await dialog.getByRole("button", { name: "Cancelar reserva", exact: true }).click();

    await expect(dialog.getByRole("alert").filter({ hasText: "Esta reserva não pode mais ser cancelada." })).toBeVisible();
    await expect.poll(() => listCalls).toBe(callsBefore + 1);
    await dialog.getByRole("button", { name: "Voltar" }).click();
    await expect(page.getByText("Cancelada pelo hóspede.")).toBeVisible();
    await expect(page.getByText("Motivo: Desistência")).toBeVisible();
    await expect(page.getByText("Confirmada", { exact: true })).toHaveCount(0);
  });

  test("mostra estado vazio", async ({ page }) => {
    listResponse = { status: 200, json: { items: [] } };
    await page.goto("/meus-imoveis/reservas");
    await expect(page.getByText("Você ainda não recebeu reservas.")).toBeVisible();
    await expect(page.getByText(/confirmada automaticamente/)).toBeVisible();
  });

  test("mostra erro e recarrega ao tentar novamente", async ({ page }) => {
    listResponse = { status: 500, json: { message: "Serviço indisponível." } };
    await page.goto("/meus-imoveis/reservas");
    await expect(page.getByText("Não foi possível carregar as reservas.")).toBeVisible();
    await expect(page.getByText("Serviço indisponível.")).toBeVisible();

    listResponse = { status: 200, json: { items: reservationsFixture() } };
    await page.getByRole("button", { name: "Tentar novamente" }).click();
    await expect(page.getByText("Maria Hóspede")).toBeVisible();
  });

  test("link da página de imóveis leva às reservas recebidas", async ({ page }) => {
    await page.goto("/meus-imoveis");
    await expect(page.getByRole("link", { name: "Reservas recebidas" })).toHaveAttribute("href", "/meus-imoveis/reservas");
  });
});

test.describe("menu da conta", () => {
  const viewports = [
    { name: "desktop", size: { width: 1280, height: 800 } },
    { name: "mobile", size: { width: 390, height: 844 } },
  ];

  for (const { name, size } of viewports) {
    test(`${name}: dono vê reservas recebidas e minhas reservas`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto("/");
      await page.getByRole("button", { name: "Minha conta" }).click();
      await expect(page.getByRole("menuitem", { name: "Minhas reservas" })).toBeVisible();
      await expect(page.getByRole("menuitem", { name: "Reservas recebidas" })).toHaveAttribute("href", "/meus-imoveis/reservas");
    });

    test(`${name}: hóspede vê só minhas reservas`, async ({ page, context }) => {
      await context.clearCookies();
      await context.addCookies(guestCookies);
      await page.setViewportSize(size);
      await page.goto("/");
      await page.getByRole("button", { name: "Minha conta" }).click();
      await expect(page.getByRole("menuitem", { name: "Minhas reservas" })).toBeVisible();
      await expect(page.getByRole("menuitem", { name: "Reservas recebidas" })).toHaveCount(0);
    });
  }
});

test.describe("exclusão de quarto", () => {
  let deleteResponse: { status: number; json?: unknown };
  let deleteCalls: number;

  test.beforeEach(async ({ page }) => {
    deleteCalls = 0;
    await page.route("**/owner/rooms/*", (route) => {
      if (route.request().method() !== "DELETE") return route.fallback();
      deleteCalls += 1;
      return route.fulfill(deleteResponse);
    });
    await page.goto(`/meus-imoveis/${seedRoom.propertyId}/quartos/${seedRoom.roomId}`);
    await page.getByRole("button", { name: "Excluir", exact: true }).click();
  });

  test("quarto com histórico é arquivado e mostra o aviso", async ({ page }) => {
    deleteResponse = { status: 200, json: { archived: true } };
    await page.getByRole("button", { name: "Excluir quarto", exact: true }).click();

    await expect(page.getByText(archivedRoomMessage)).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/meus-imoveis/${seedRoom.propertyId}$`));
    expect(deleteCalls).toBe(1);
  });

  test("reserva em andamento mostra a mensagem da API e fecha a confirmação", async ({ page }) => {
    deleteResponse = { status: 409, json: { message: "Há uma reserva em andamento neste quarto." } };
    await page.getByRole("button", { name: "Excluir quarto", exact: true }).click();

    await expect(page.getByText("Há uma reserva em andamento neste quarto.")).toBeVisible();
    await expect(page.getByRole("dialog", { name: "Excluir este quarto?" })).toBeHidden();
    await expect(page).toHaveURL(new RegExp(`/quartos/${seedRoom.roomId}`));
  });
});
