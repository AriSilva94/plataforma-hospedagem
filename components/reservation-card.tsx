import Link from "next/link";
import { LuImage } from "react-icons/lu";
import { CoverMedia } from "@/components/cover-media";
import { StatusBadge } from "@/components/owner/status-badge";
import { MediaKind, formatCents } from "@/lib/properties";
import {
  formatReservationDate,
  formatReservationPlace,
  reservationStatusLabels,
  reservationStatusTones,
  type Reservation,
} from "@/lib/reservations";

export function ReservationCard({ reservation }: { reservation: Reservation }) {
  const { room } = reservation;

  return (
    <Link
      href={`/reservas/${reservation.id}`}
      className="group flex gap-4 rounded-2xl border border-(--border) bg-(--surface) p-3 transition-[border-color,box-shadow] duration-200 hover:border-(--primary)/40 hover:shadow-[0_10px_24px_-16px_color-mix(in_srgb,var(--shadow)_45%,transparent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring) sm:p-4"
    >
      <div className="relative aspect-4/3 w-28 shrink-0 self-start overflow-hidden rounded-xl bg-(--surface-raised) sm:w-40">
        {room.coverUrl ? (
          <CoverMedia url={room.coverUrl} type={MediaKind.IMAGE} sizes="160px" className="transition-transform duration-300 group-hover:scale-103" />
        ) : (
          <div className="flex size-full items-center justify-center text-(--text-secondary)">
            <LuImage aria-hidden="true" size={24} />
          </div>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <StatusBadge tone={reservationStatusTones[reservation.status]}>{reservationStatusLabels[reservation.status]}</StatusBadge>
        <h2 className="truncate text-base font-bold text-(--primary-text)">{room.title}</h2>
        <p className="truncate text-sm text-(--text-secondary)">
          {room.propertyTitle} · {formatReservationPlace(room)}
        </p>
        <p className="text-sm text-(--text-primary)">
          {formatReservationDate(reservation.checkIn)} → {formatReservationDate(reservation.checkOut)}
        </p>
        <p className="text-sm text-(--text-secondary)">
          {reservation.nights} {reservation.nights === 1 ? "noite" : "noites"} · {reservation.guests} {reservation.guests === 1 ? "hóspede" : "hóspedes"}
        </p>
        <p className="mt-auto text-base font-extrabold text-(--text-primary) tabular-nums">{formatCents(reservation.totalCents)}</p>
      </div>
    </Link>
  );
}
