import { expect, test, type Page } from "@playwright/test";
import { isCheckInAllowed, isCheckOutAllowed, isOccupiedNight, occupiedNightKind, occupiedNightKinds, parseIsoDate, toIsoDate, type RoomAvailability } from "@/lib/availability";
import { dayButton, findSeedRoom, getPublicAvailability } from "./support/availability-api";

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3030";

const availability: RoomAvailability = {
  today: "2030-01-01",
  windowEnd: "2030-12-31",
  blockedWeekdays: [],
  blockedDates: ["2030-01-20"],
  heldDates: ["2030-01-10", "2030-01-11"],
  reservedDates: ["2030-01-15"],
};

const fakeReservation = (id: string) => ({
  id,
  status: "AWAITING_PAYMENT",
  checkIn: "2030-01-02",
  checkOut: "2030-01-04",
  guests: 1,
  nights: 2,
  nightlyPriceCents: 10000,
  totalCents: 20000,
  holdExpiresAt: "2030-01-01T00:15:00.000Z",
  room: { id: "r1", title: "Suíte", propertyId: "p1", propertyTitle: "Casa", city: "Curitiba", state: "PR", coverUrl: null },
  pix: { payload: "000201", encodedImage: "iVBORw0KGgo=" },
  cancelledBy: null,
  cancelReason: null,
  createdAt: "2030-01-01T00:00:00.000Z",
});

const day = (iso: string) => parseIsoDate(iso);

test.describe("regras puras do calendário", () => {
  test("noite ocupada identifica reservada e em reserva", () => {
    expect(occupiedNightKind(day("2030-01-10"), availability)).toBe(occupiedNightKinds.HELD);
    expect(occupiedNightKind(day("2030-01-15"), availability)).toBe(occupiedNightKinds.RESERVED);
    expect(occupiedNightKind(day("2030-01-12"), availability)).toBeUndefined();
    expect(isOccupiedNight(day("2030-01-11"), availability)).toBe(true);
    expect(isOccupiedNight(day("2030-01-12"), availability)).toBe(false);
  });

  test("check-in rejeita noite ocupada, bloqueio, passado e fora da janela", () => {
    expect(isCheckInAllowed(day("2030-01-10"), availability)).toBe(false);
    expect(isCheckInAllowed(day("2030-01-15"), availability)).toBe(false);
    expect(isCheckInAllowed(day("2030-01-20"), availability)).toBe(false);
    expect(isCheckInAllowed(day("2029-12-31"), availability)).toBe(false);
    expect(isCheckInAllowed(day("2031-01-01"), availability)).toBe(false);
    expect(isCheckInAllowed(day("2030-01-02"), { ...availability, blockedWeekdays: [day("2030-01-02").getDay()] })).toBe(false);
  });

  test("check-in aceita o dia seguinte à última noite de outra reserva", () => {
    expect(isCheckInAllowed(day("2030-01-12"), availability)).toBe(true);
    expect(isCheckInAllowed(day("2030-01-16"), availability)).toBe(true);
  });

  test("checkout pode cair no primeiro dia de uma faixa ocupada", () => {
    expect(isCheckOutAllowed(day("2030-01-08"), day("2030-01-10"), availability)).toBe(true);
  });

  test("checkout não atravessa a primeira noite ocupada", () => {
    expect(isCheckOutAllowed(day("2030-01-08"), day("2030-01-11"), availability)).toBe(false);
    expect(isCheckOutAllowed(day("2030-01-08"), day("2030-01-14"), availability)).toBe(false);
  });

  test("checkout para antes do primeiro bloqueio manual", () => {
    expect(isCheckOutAllowed(day("2030-01-16"), day("2030-01-19"), availability)).toBe(true);
    expect(isCheckOutAllowed(day("2030-01-16"), day("2030-01-20"), availability)).toBe(false);
    expect(isCheckOutAllowed(day("2030-01-16"), day("2030-01-21"), availability)).toBe(false);
  });

  test("checkout não pode ser anterior ou igual ao check-in", () => {
    expect(isCheckOutAllowed(day("2030-01-16"), day("2030-01-16"), availability)).toBe(false);
    expect(isCheckOutAllowed(day("2030-01-16"), day("2030-01-15"), availability)).toBe(false);
  });

  test("checkout respeita o fim da janela", () => {
    expect(isCheckOutAllowed(day("2030-12-30"), day("2030-12-31"), availability)).toBe(true);
    expect(isCheckOutAllowed(day("2030-12-30"), day("2031-01-01"), availability)).toBe(false);
  });
});

test.describe("reserva pelo calendário", () => {
  let room: Awaited<ReturnType<typeof findSeedRoom>>;
  let seedAvailability: Awaited<ReturnType<typeof getPublicAvailability>>;

  test.beforeAll(async () => {
    room = await findSeedRoom();
    seedAvailability = await getPublicAvailability(room.roomId);
  });

  function offsetDay(offset: number) {
    const date = parseIsoDate(seedAvailability.today);
    date.setDate(date.getDate() + offset);
    return date;
  }

  async function chooseStay(page: Page) {
    await page.goto(`/imoveis/${room.propertyId}/quartos/${room.roomId}`);
    await page.getByRole("button", { name: /Check-in/ }).click();
    await dayButton(page, offsetDay(1)).click();
    await dayButton(page, offsetDay(3)).click();
    await page.keyboard.press("Escape");
  }

  test("botão Reservar fica desabilitado até escolher as datas", async ({ page }) => {
    await page.goto(`/imoveis/${room.propertyId}/quartos/${room.roomId}`);
    const reserve = page.getByRole("button", { name: "Reservar" });
    await expect(reserve).toBeDisabled();
    await page.getByRole("button", { name: /Check-in/ }).click();
    await dayButton(page, offsetDay(1)).click();
    await expect(reserve).toBeDisabled();
    await dayButton(page, offsetDay(3)).click();
    await page.keyboard.press("Escape");
    await expect(reserve).toBeEnabled();
  });

  test("legenda mostra os quatro estados", async ({ page }) => {
    await page.goto(`/imoveis/${room.propertyId}/quartos/${room.roomId}`);
    await page.getByRole("button", { name: /Check-in/ }).click();
    const dialog = page.getByRole("dialog", { name: "Selecionar datas da estadia" });
    for (const label of ["Disponível", "Em reserva", "Reservado", "Indisponível"]) {
      await expect(dialog.getByText(label, { exact: true })).toBeVisible();
    }
  });

  test("sem login, Reservar leva para o login", async ({ page }) => {
    await chooseStay(page);
    await page.getByRole("button", { name: "Reservar" }).click();
    await expect(page).toHaveURL(/\/login\?next=/);
  });

  test("com login, envia a reserva e navega para a reserva criada", async ({ page }) => {
    const reservationId = "11111111-1111-4111-8111-111111111111";
    let body: unknown;
    await page.route(`${apiUrl}/reservations`, async (route) => {
      body = route.request().postDataJSON();
      await route.fulfill({ status: 201, contentType: "application/json", json: fakeReservation(reservationId) });
    });
    await chooseStay(page);
    await page.getByRole("button", { name: "Reservar" }).click();
    await expect(page).toHaveURL(new RegExp(`/reservas/${reservationId}$`));
    expect(body).toEqual({ roomId: room.roomId, checkIn: toIsoDate(offsetDay(1)), checkOut: toIsoDate(offsetDay(3)), guests: 1 });
  });

  test("erro 409 mostra a mensagem da API", async ({ page }) => {
    await page.route(`${apiUrl}/reservations`, (route) =>
      route.fulfill({ status: 409, contentType: "application/json", json: { message: "Essas datas não estão mais disponíveis." } }),
    );
    await chooseStay(page);
    await page.getByRole("button", { name: "Reservar" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Essas datas não estão mais disponíveis." })).toBeVisible();
  });
});
