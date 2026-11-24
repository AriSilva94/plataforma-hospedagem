import { sendApiRequest } from "@/lib/api";
import { z } from "@/lib/zod";

export const reservationStatus = {
  AWAITING_PAYMENT: "AWAITING_PAYMENT",
  CONFIRMED: "CONFIRMED",
  CHECKED_IN: "CHECKED_IN",
  CHECKED_OUT: "CHECKED_OUT",
  EXPIRED: "EXPIRED",
  CANCELLED: "CANCELLED",
} as const;

export type ReservationStatus = (typeof reservationStatus)[keyof typeof reservationStatus];

export const reservationStatusLabels: Record<ReservationStatus, string> = {
  AWAITING_PAYMENT: "Aguardando pagamento",
  CONFIRMED: "Confirmada",
  CHECKED_IN: "Hospedado",
  CHECKED_OUT: "Concluída",
  EXPIRED: "Expirada",
  CANCELLED: "Cancelada",
};

export const reservationSchema = z.object({
  id: z.string(),
  status: z.enum(reservationStatus),
  checkIn: z.string(),
  checkOut: z.string(),
  guests: z.number(),
  nights: z.number(),
  nightlyPriceCents: z.number(),
  totalCents: z.number(),
  holdExpiresAt: z.string(),
  room: z.object({
    id: z.string(),
    title: z.string(),
    propertyId: z.string(),
    propertyTitle: z.string(),
    city: z.string(),
    state: z.string(),
    coverUrl: z.string().nullable(),
  }),
  pix: z.object({ payload: z.string(), encodedImage: z.string() }).nullable(),
  cancelledBy: z.string().nullable(),
  cancelReason: z.string().nullable(),
  createdAt: z.string(),
});

export type Reservation = z.infer<typeof reservationSchema>;

export const reservationListSchema = z.object({ items: z.array(reservationSchema) });

export const ownerReservationSchema = reservationSchema.omit({ pix: true }).extend({ guest: z.object({ name: z.string() }) });

export type OwnerReservation = z.infer<typeof ownerReservationSchema>;

export const ownerReservationListSchema = z.object({ items: z.array(ownerReservationSchema) });

export const ownerCancelReasonLimits = { min: 3, max: 500 } as const;

export function ownerCancelReasonError(reason: string): string | undefined {
  const length = reason.trim().length;
  if (length < ownerCancelReasonLimits.min) return `Informe o motivo com pelo menos ${ownerCancelReasonLimits.min} caracteres.`;
  if (length > ownerCancelReasonLimits.max) return `O motivo pode ter no máximo ${ownerCancelReasonLimits.max} caracteres.`;
  return undefined;
}

export async function cancelOwnerReservation(id: string, reason: string): Promise<Reservation> {
  const body = await sendApiRequest(`/owner/reservations/${id}/cancel`, { method: "POST", body: JSON.stringify({ reason: reason.trim() }) });
  return reservationSchema.parse(body);
}

export type CreateReservationInput = { roomId: string; checkIn: string; checkOut: string; guests: number };

export async function createReservation(input: CreateReservationInput): Promise<Reservation> {
  const body = await sendApiRequest("/reservations", { method: "POST", body: JSON.stringify(input) });
  return reservationSchema.parse(body);
}

export const reservationStatusTones = {
  AWAITING_PAYMENT: "warning",
  CONFIRMED: "success",
  CHECKED_IN: "success",
  CHECKED_OUT: "neutral",
  EXPIRED: "neutral",
  CANCELLED: "danger",
} as const satisfies Record<ReservationStatus, "success" | "warning" | "danger" | "neutral">;

export function formatReservationDate(isoDate: string): string {
  return isoDate.split("-").reverse().join("/");
}

export function formatReservationPlace({ city, state }: Pick<Reservation["room"], "city" | "state">): string {
  return [city, state].filter(Boolean).join(" · ");
}
