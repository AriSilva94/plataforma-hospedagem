import { z } from "@/lib/zod";

export const notificationType = {
  RESERVATION_CONFIRMED: "RESERVATION_CONFIRMED",
  RESERVATION_RECEIVED: "RESERVATION_RECEIVED",
  RESERVATION_EXPIRED: "RESERVATION_EXPIRED",
  RESERVATION_CANCELLED: "RESERVATION_CANCELLED",
  PAYMENT_REFUNDED: "PAYMENT_REFUNDED",
} as const;

export const notificationAudience = { GUEST: "GUEST", OWNER: "OWNER" } as const;

export const notificationSchema = z.object({
  id: z.string(),
  type: z.enum(notificationType),
  reservationId: z.string().nullable(),
  readAt: z.string().nullable(),
  createdAt: z.string(),
  message: z.string(),
  audience: z.enum(notificationAudience),
});

export type NotificationItem = z.infer<typeof notificationSchema>;

export const notificationListSchema = z.object({ unread: z.number(), items: z.array(notificationSchema) });

export type NotificationList = z.infer<typeof notificationListSchema>;

export function notificationHref({ audience, reservationId }: Pick<NotificationItem, "audience" | "reservationId">): string | undefined {
  if (audience === notificationAudience.OWNER) return "/meus-imoveis/reservas";
  return reservationId ? `/reservas/${reservationId}` : undefined;
}

const maxBadgeCount = 9;

export function notificationBadgeLabel(unread: number): string {
  return unread > maxBadgeCount ? `${maxBadgeCount}+` : String(unread);
}

export function notificationBellLabel(unread: number): string {
  return unread > 0 ? `Notificações, ${unread} não ${unread === 1 ? "lida" : "lidas"}` : "Notificações";
}

const dateFormatter = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export function formatNotificationDate(isoDate: string): string {
  return dateFormatter.format(new Date(isoDate));
}
