import { availabilityStatusLabels, availabilityStatusStyles, type AvailabilityStatus } from "@/lib/availability";

export function AvailabilityLegend({ className = "flex flex-wrap items-center gap-x-3 gap-y-1 text-xs", dotClassName = "size-3.5" }: { className?: string; dotClassName?: string }) {
  return (
    <ul aria-label="Legenda de disponibilidade" className={`font-semibold text-(--text-primary) ${className}`}>
      {(Object.keys(availabilityStatusLabels) as AvailabilityStatus[]).map((status) => (
        <li key={status} className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <span aria-hidden="true" className={`rounded-full border-2 ${dotClassName} ${availabilityStatusStyles[status].legend}`} />
          {availabilityStatusLabels[status]}
        </li>
      ))}
    </ul>
  );
}
