import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { isOwnerEditableDay, parseIsoDate, type RoomAvailability } from "@/lib/availability";
import { archivedRoomMessage, isArchivedRoomResponse } from "@/lib/properties";
import { ownerCancelReasonError } from "@/lib/reservations";
import { findSeedRoom, loginAsOwner } from "./support/availability-api";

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

let sessionCookies: Parameters<BrowserContext["addCookies"]>[0];
let seedRoom: Awaited<ReturnType<typeof findSeedRoom>>;
let listResponse: { status: number; json: unknown };
let cancelResponse: { status: number; json: unknown };
let cancelCalls: unknown[];

test.beforeAll(async () => {
  seedRoom = await findSeedRoom();
  const owner = await loginAsOwner(seedRoom.ownerEmail);
  sessionCookies = (await owner.storageState()).cookies;
  await owner.dispose();
});

test.beforeEach(async ({ context, page }) => {
  await context.addCookies(sessionCookies);
  listResponse = { status: 200, json: { items: reservationsFixture() } };
  cancelCalls = [];
  cancelResponse = { status: 200, json: { ...fakeOwnerReservation("res-confirmed", { status: "CANCELLED", cancelledBy: "OWNER", cancelReason: "Manutenção" }), pix: null } };
  await page.route("**/owner/reservations", (route) => route.fulfill({ status: listResponse.status, json: listResponse.json }));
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

  test("reconhece a resposta de quarto arquivado", () => {
    expect(isArchivedRoomResponse({ archived: true })).toBe(true);
    expect(isArchivedRoomResponse(null)).toBe(false);
  });
});

test.describe("reservas recebidas", () => {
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

  test("mostra estado vazio", async ({ page }) => {
    listResponse = { status: 200, json: { items: [] } };
    await page.goto("/meus-imoveis/reservas");
    await expect(page.getByText("Você ainda não recebeu reservas.")).toBeVisible();
    await expect(page.getByText(/confirmada automaticamente/)).toBeVisible();
  });

  test("mostra erro e recarrega ao tentar novamente", async ({ page }) => {
    listResponse = { status: 500, json: { message: "Erro" } };
    await page.goto("/meus-imoveis/reservas");
    await expect(page.getByText("Não foi possível carregar as reservas.")).toBeVisible();

    listResponse = { status: 200, json: { items: reservationsFixture() } };
    await page.getByRole("button", { name: "Tentar novamente" }).click();
    await expect(page.getByText("Maria Hóspede")).toBeVisible();
  });

  test("menu da conta e página de imóveis levam às reservas recebidas", async ({ page }) => {
    await page.goto("/meus-imoveis");
    await expect(page.getByRole("link", { name: "Reservas recebidas" })).toHaveAttribute("href", "/meus-imoveis/reservas");
  });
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
