import { z } from "@/lib/zod";

export const roomAvailabilitySchema = z.object({
  today: z.string(),
  windowEnd: z.string(),
  blockedWeekdays: z.array(z.number().int().min(0).max(6)),
  blockedDates: z.array(z.string()),
  heldDates: z.array(z.string()),
  reservedDates: z.array(z.string()),
});

export type RoomAvailability = z.infer<typeof roomAvailabilitySchema>;

export const weekdayNames = ["Domingos", "Segundas", "Terças", "Quartas", "Quintas", "Sextas", "Sábados"];
export const weekdayShortLabels = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export function parseIsoDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function toIsoDate(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function isBlockedDay(day: Date, availability: RoomAvailability) {
  return availability.blockedWeekdays.includes(day.getDay()) || availability.blockedDates.includes(toIsoDate(day));
}

export function isOutsideWindow(day: Date, availability: RoomAvailability) {
  return day < parseIsoDate(availability.today) || day > parseIsoDate(availability.windowEnd);
}

export const occupiedNightKinds = { HELD: "held", RESERVED: "reserved" } as const;

export type OccupiedNightKind = (typeof occupiedNightKinds)[keyof typeof occupiedNightKinds];

export function occupiedNightKind(day: Date, availability: RoomAvailability): OccupiedNightKind | undefined {
  const iso = toIsoDate(day);
  if (availability.reservedDates.includes(iso)) return occupiedNightKinds.RESERVED;
  if (availability.heldDates.includes(iso)) return occupiedNightKinds.HELD;
  return undefined;
}

export const availabilityStatuses = {
  AVAILABLE: "AVAILABLE",
  IN_RESERVATION: "IN_RESERVATION",
  RESERVED: "RESERVED",
  BLOCKED: "BLOCKED",
} as const;

export type AvailabilityStatus = (typeof availabilityStatuses)[keyof typeof availabilityStatuses];

export const availabilityStatusLabels: Record<AvailabilityStatus, string> = {
  AVAILABLE: "Disponível",
  IN_RESERVATION: "Em reserva",
  RESERVED: "Reservado",
  BLOCKED: "Indisponível",
};

export const availabilityStatusStyles: Record<AvailabilityStatus, { dot: string; legend: string; badge: string }> = {
  AVAILABLE: { dot: "bg-(--success)", legend: "border-(--success) bg-(--success-soft)", badge: "border-(--success)/38 bg-(--success-soft) text-(--success)" },
  IN_RESERVATION: { dot: "bg-(--primary)", legend: "border-(--primary) bg-(--primary-soft)", badge: "border-(--primary)/38 bg-(--primary-soft) text-(--primary-text)" },
  RESERVED: { dot: "bg-(--warning)", legend: "border-(--warning) bg-(--warning-soft)", badge: "border-(--warning)/38 bg-(--warning-soft) text-(--warning)" },
  BLOCKED: { dot: "bg-(--error)", legend: "border-(--error) bg-(--error)/15", badge: "border-(--error)/38 bg-(--error-soft) text-(--error)" },
};

export const occupiedNightStatuses: Record<OccupiedNightKind, AvailabilityStatus> = {
  [occupiedNightKinds.HELD]: availabilityStatuses.IN_RESERVATION,
  [occupiedNightKinds.RESERVED]: availabilityStatuses.RESERVED,
};

export function dayAvailabilityStatus(day: Date, availability: RoomAvailability): AvailabilityStatus {
  const occupied = occupiedNightKind(day, availability);
  if (occupied) return occupiedNightStatuses[occupied];
  return isBlockedDay(day, availability) ? availabilityStatuses.BLOCKED : availabilityStatuses.AVAILABLE;
}

export function isOccupiedNight(day: Date, availability: RoomAvailability) {
  return occupiedNightKind(day, availability) !== undefined;
}

export function isOwnerEditableDay(day: Date, availability: RoomAvailability) {
  return !isOutsideWindow(day, availability) && !isOccupiedNight(day, availability);
}

export function isCheckInAllowed(day: Date, availability: RoomAvailability) {
  return !isOutsideWindow(day, availability) && !isBlockedDay(day, availability) && !isOccupiedNight(day, availability);
}

export function isCheckOutAllowed(checkIn: Date, day: Date, availability: RoomAvailability) {
  if (day <= checkIn || isOutsideWindow(day, availability)) return false;
  for (const current = new Date(checkIn); current <= day; current.setDate(current.getDate() + 1)) {
    if (isBlockedDay(current, availability)) return false;
    if (current < day && isOccupiedNight(current, availability)) return false;
  }
  return true;
}
