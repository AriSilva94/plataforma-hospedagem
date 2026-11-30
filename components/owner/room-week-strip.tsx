import Link from "next/link";
import { AvailabilityLegend } from "@/components/availability-legend";
import { availabilityStatusLabels, dayAvailabilityStatus, parseIsoDate, type RoomAvailability } from "@/lib/availability";

const weekdayInitials = ["D", "S", "T", "Q", "Q", "S", "S"];
const spokenDateFormatter = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric" });

export function RoomWeekStrip({ href, availability, roomTitle }: { href: string; availability: RoomAvailability; roomTitle: string }) {
  const start = parseIsoDate(availability.today);
  const days = Array.from({ length: 7 }, (_, offset) => {
    const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + offset);
    return { day, status: dayAvailabilityStatus(day, availability) };
  });
  const summary = days.map(({ day, status }) => `${spokenDateFormatter.format(day)} ${availabilityStatusLabels[status].toLowerCase()}`).join(", ");

  return (
    <Link
      href={href}
      aria-label={`Disponibilidade de ${roomTitle} nos próximos 7 dias: ${summary}. Abrir calendário`}
      className="inline-flex items-center gap-2.5 rounded-lg py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring)"
    >
      <span aria-hidden="true" className="text-xs font-semibold text-(--text-secondary)">
        Próximos 7 dias
      </span>
      <span aria-hidden="true" className="flex gap-1">
        {days.map(({ day, status }) => (
          <span
            key={day.getTime()}
            data-status={status}
            className="flex h-9 w-6 flex-col items-center justify-center rounded-md border border-(--success) bg-(--success-soft) text-(--success) data-[status=BLOCKED]:border-(--error) data-[status=BLOCKED]:bg-(--error)/15 data-[status=BLOCKED]:text-(--error) data-[status=IN_RESERVATION]:border-(--primary) data-[status=IN_RESERVATION]:bg-(--primary-soft) data-[status=IN_RESERVATION]:text-(--primary-text) data-[status=RESERVED]:border-(--warning) data-[status=RESERVED]:bg-(--warning-soft) data-[status=RESERVED]:text-(--warning)"
          >
            <span className="text-[10px] leading-none font-semibold">{weekdayInitials[day.getDay()]}</span>
            <span className="mt-0.5 text-xs leading-none font-bold tabular-nums">{day.getDate()}</span>
          </span>
        ))}
      </span>
      <div aria-hidden="true">
        <AvailabilityLegend className="flex flex-col gap-1 text-[11px] leading-none" dotClassName="size-3" />
      </div>
    </Link>
  );
}
