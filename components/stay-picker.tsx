"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LuChevronLeft, LuChevronRight, LuMinus, LuPlus, LuX } from "react-icons/lu";
import { useFieldPopover } from "@/components/use-field-popover";
import { ApiRequestError, toErrorMessage } from "@/lib/api";
import {
  isBlockedDay,
  isCheckInAllowed,
  isCheckOutAllowed,
  isOutsideWindow,
  occupiedNightKind,
  occupiedNightKinds,
  parseIsoDate,
  toIsoDate,
  type OccupiedNightKind,
  type RoomAvailability,
} from "@/lib/availability";
import { formatCents } from "@/lib/properties";
import { createReservation } from "@/lib/reservations";
import { loginHref } from "@/lib/return-path";

const dayInMs = 86_400_000;
const weekdays = ["D", "S", "T", "Q", "Q", "S", "S"];
const monthFormatter = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" });
const longDateFormatter = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", year: "numeric" });
const shortDateFormatter = new Intl.DateTimeFormat("pt-BR");
const occupiedLabels: Record<OccupiedNightKind, string> = { [occupiedNightKinds.HELD]: "em reserva", [occupiedNightKinds.RESERVED]: "reservado" };

const navigationButtonClassName =
  "flex size-9 shrink-0 items-center justify-center rounded-xl text-(--text-secondary) outline-hidden transition-colors hover:bg-(--primary-soft) hover:text-(--text-primary) focus-visible:ring-2 focus-visible:ring-(--focus-ring) disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent";
const fieldButtonClassName =
  "flex min-w-0 flex-col items-start px-3 py-2.5 text-left outline-hidden transition-colors hover:bg-(--primary-soft) focus-visible:ring-2 focus-visible:ring-(--focus-ring) focus-visible:ring-inset data-[active=true]:bg-(--primary-soft) data-[active=true]:ring-2 data-[active=true]:ring-(--primary) data-[active=true]:ring-inset disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent";
const stepperButtonClassName =
  "flex size-9 items-center justify-center rounded-full border border-(--border) text-(--text-primary) outline-hidden transition-colors hover:border-(--text-secondary) focus-visible:ring-2 focus-visible:ring-(--focus-ring) disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-(--border)";

function startOfToday() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function addMonths(month: Date, offset: number) {
  return new Date(month.getFullYear(), month.getMonth() + offset, 1);
}

export function MonthGrid({
  month,
  isDisabled,
  isBlocked,
  occupiedKind,
  checkIn,
  rangeEnd,
  onSelect,
  onHover,
}: {
  month: Date;
  isDisabled: (day: Date) => boolean;
  isBlocked?: (day: Date) => boolean;
  occupiedKind?: (day: Date) => OccupiedNightKind | undefined;
  checkIn?: Date;
  rangeEnd?: Date;
  onSelect: (day: Date) => void;
  onHover: (day?: Date) => void;
}) {
  const dayCount = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const days = Array.from({ length: dayCount }, (_, index) => new Date(month.getFullYear(), month.getMonth(), index + 1));

  function rangePosition(day: Date) {
    if (!checkIn || !rangeEnd) return undefined;
    const time = day.getTime();
    if (time === checkIn.getTime()) return "start";
    if (time === rangeEnd.getTime()) return "end";
    if (time > checkIn.getTime() && time < rangeEnd.getTime()) return "middle";
    return undefined;
  }

  return (
    <div className="calendar-view" onPointerLeave={() => onHover(undefined)}>
      <div className="grid grid-cols-7" aria-hidden="true">
        {weekdays.map((weekday, index) => (
          <span key={index} className="flex h-7 items-center justify-center text-xs font-bold text-(--text-secondary)">
            {weekday}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 grid-rows-[repeat(6,2.5rem)] gap-y-0.5 md:grid-rows-[repeat(6,2.25rem)]">
        {Array.from({ length: month.getDay() }, (_, index) => (
          <span key={index} />
        ))}
        {days.map((day) => {
          const occupied = occupiedKind?.(day);
          const selected = day.getTime() === checkIn?.getTime() || day.getTime() === rangeEnd?.getTime();
          return (
            <div
              key={day.getTime()}
              data-range={rangePosition(day)}
              className="flex justify-center data-[range=end]:bg-linear-to-l data-[range=end]:from-transparent data-[range=end]:from-50% data-[range=end]:to-(--primary-soft) data-[range=end]:to-50% data-[range=middle]:bg-(--primary-soft) data-[range=start]:bg-linear-to-r data-[range=start]:from-transparent data-[range=start]:from-50% data-[range=start]:to-(--primary-soft) data-[range=start]:to-50%"
            >
              <button
                type="button"
                disabled={isDisabled(day)}
                data-selected={selected}
                data-blocked={isBlocked?.(day) ?? false}
                data-occupied={occupied}
                aria-pressed={selected}
                aria-label={occupied ? `${longDateFormatter.format(day)}, ${occupiedLabels[occupied]}` : longDateFormatter.format(day)}
                onClick={() => onSelect(day)}
                onPointerEnter={() => onHover(day)}
                onFocus={() => onHover(day)}
                className="flex size-10 items-center md:size-9 justify-center rounded-full text-sm font-semibold text-(--text-primary) tabular-nums outline-hidden transition-colors hover:ring-1 hover:ring-(--text-primary) focus-visible:ring-2 focus-visible:ring-(--focus-ring) disabled:cursor-not-allowed disabled:text-(--text-secondary) disabled:line-through disabled:opacity-50 disabled:hover:ring-0 data-[blocked=true]:bg-(--error)/15 data-[blocked=true]:text-(--error) data-[blocked=true]:disabled:opacity-100 data-[occupied=held]:bg-(--warning-soft) data-[occupied=held]:text-(--warning) data-[occupied=held]:disabled:opacity-100 data-[occupied=reserved]:bg-(--primary-soft) data-[occupied=reserved]:text-(--primary-text) data-[occupied=reserved]:disabled:opacity-100 data-[selected=true]:bg-(--primary) data-[selected=true]:text-(--on-primary)"
              >
                {day.getDate()}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

type StayPickerProps = {
  capacity: number;
  availability?: RoomAvailability;
  disabled?: boolean;
  roomId: string;
  priceCents: number;
  loginReturnPath: string;
};

export function StayPicker({ capacity, availability, disabled = false, roomId, priceCents, loginReturnPath }: StayPickerProps) {
  const router = useRouter();
  const { anchorRef, isOpen, open, close, rootProps, panelProps } = useFieldPopover<HTMLButtonElement>();
  const [clientToday, setClientToday] = useState(startOfToday);
  const today = availability ? parseIsoDate(availability.today) : clientToday;
  const [visibleMonth, setVisibleMonth] = useState(() => startOfMonth(today));
  const [checkIn, setCheckIn] = useState<Date>();
  const [checkOut, setCheckOut] = useState<Date>();
  const [hovered, setHovered] = useState<Date>();
  const [guests, setGuests] = useState(1);
  const [reserving, setReserving] = useState(false);
  const [reserveError, setReserveError] = useState<string>();

  const previewEnd = checkIn && !checkOut && hovered && hovered > checkIn ? hovered : undefined;
  const rangeEnd = checkOut ?? previewEnd;
  const nights = checkIn && checkOut ? Math.round((checkOut.getTime() - checkIn.getTime()) / dayInMs) : 0;
  const choosingCheckOut = isOpen && Boolean(checkIn) && !checkOut;
  const lastMonth = availability ? startOfMonth(parseIsoDate(availability.windowEnd)) : undefined;

  function isDayDisabled(day: Date) {
    if (day < today) return true;
    if (!availability) return false;
    if (checkIn && !checkOut && day > checkIn) return !isCheckOutAllowed(checkIn, day, availability);
    return !isCheckInAllowed(day, availability);
  }

  function occupiedKind(day: Date) {
    return availability && day >= today && !isOutsideWindow(day, availability) && !isBlockedDay(day, availability) ? occupiedNightKind(day, availability) : undefined;
  }

  function isDayBlocked(day: Date) {
    return Boolean(availability) && day >= today && !isOutsideWindow(day, availability!) && isBlockedDay(day, availability!);
  }

  function openCalendar() {
    const currentDay = startOfToday();
    setClientToday(currentDay);
    setVisibleMonth(startOfMonth(checkIn ?? (availability ? today : currentDay)));
    open();
  }

  function selectDay(day: Date) {
    setReserveError(undefined);
    if (!checkIn || checkOut || day <= checkIn) {
      setCheckIn(day);
      setCheckOut(undefined);
      return;
    }
    setCheckOut(day);
  }

  async function reserve() {
    if (!checkIn || !checkOut) return;
    setReserving(true);
    setReserveError(undefined);
    try {
      const reservation = await createReservation({ roomId, checkIn: toIsoDate(checkIn), checkOut: toIsoDate(checkOut), guests });
      router.push(`/reservas/${reservation.id}`);
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 401) {
        router.push(loginHref(loginReturnPath));
        return;
      }
      setReserveError(toErrorMessage(error));
      setReserving(false);
    }
  }

  function changeGuests(value: number) {
    setReserveError(undefined);
    setGuests(value);
  }

  function clearDates() {
    setReserveError(undefined);
    setCheckIn(undefined);
    setCheckOut(undefined);
  }

  return (
    <div className="rounded-xl border border-(--border)">
      <div
        {...rootProps}
        className="relative"
        onKeyDown={(event) => {
          if (event.key === "Escape" && isOpen) {
            event.preventDefault();
            event.stopPropagation();
            close(true);
          }
        }}
      >
        <div className="grid grid-cols-2 divide-x divide-(--border) overflow-hidden rounded-t-xl">
          <button
            ref={anchorRef}
            type="button"
            aria-haspopup="dialog"
            aria-expanded={isOpen}
            data-active={isOpen && !choosingCheckOut}
            disabled={disabled}
            onClick={() => (isOpen ? close() : openCalendar())}
            className={`${fieldButtonClassName} rounded-tl-xl`}
          >
            <span className="text-[11px] font-bold tracking-wide text-(--text-primary) uppercase">Check-in</span>
            <span className="text-sm text-(--text-secondary) tabular-nums">{checkIn ? shortDateFormatter.format(checkIn) : "Adicionar data"}</span>
          </button>
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={isOpen}
            data-active={choosingCheckOut}
            disabled={disabled}
            onClick={() => (isOpen ? close() : openCalendar())}
            className={`${fieldButtonClassName} rounded-tr-xl`}
          >
            <span className="text-[11px] font-bold tracking-wide text-(--text-primary) uppercase">Checkout</span>
            <span className="text-sm text-(--text-secondary) tabular-nums">{checkOut ? shortDateFormatter.format(checkOut) : "Adicionar data"}</span>
          </button>
        </div>

        <div {...panelProps} data-align="end" role="dialog" aria-label="Selecionar datas da estadia" className="field-popover w-full p-4 md:w-160 md:p-5">
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
            <div aria-live="polite">
              <p className="text-base font-bold text-(--text-primary)">
                {nights ? `${nights} ${nights === 1 ? "noite" : "noites"}` : checkIn ? "Selecione o checkout" : "Selecione o check-in"}
              </p>
              <p className="text-sm text-(--text-secondary)">
                {checkIn && checkOut ? `${longDateFormatter.format(checkIn)} – ${longDateFormatter.format(checkOut)}` : "Adicione as datas da viagem"}
              </p>
            </div>
            {availability ? (
              <div aria-hidden="true" className="flex items-center gap-3 text-xs font-semibold whitespace-nowrap text-(--text-primary)">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-3.5 rounded-full border-2 border-(--border-strong) bg-(--surface)" />
                  Disponível
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-3.5 rounded-full border-2 border-(--warning) bg-(--warning-soft)" />
                  Em reserva
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-3.5 rounded-full border-2 border-(--primary) bg-(--primary-soft)" />
                  Reservado
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-3.5 rounded-full border-2 border-(--error) bg-(--error)/15" />
                  Indisponível
                </span>
              </div>
            ) : null}
          </div>

          {isOpen ? (
            <div className="mt-3 grid gap-6 md:grid-cols-2">
              {[visibleMonth, addMonths(visibleMonth, 1)].map((month, index) => (
                <div key={index} className={index === 1 ? "hidden md:block" : undefined}>
                  <div className="mb-1 flex items-center justify-between gap-1">
                    <button
                      type="button"
                      aria-label="Mês anterior"
                      disabled={visibleMonth <= startOfMonth(today)}
                      onClick={() => setVisibleMonth(addMonths(visibleMonth, -1))}
                      className={`${navigationButtonClassName} ${index === 1 ? "invisible" : ""}`}
                    >
                      <LuChevronLeft aria-hidden="true" size={18} />
                    </button>
                    <p className="text-sm font-bold text-(--text-primary) first-letter:uppercase">{monthFormatter.format(month)}</p>
                    <button
                      type="button"
                      aria-label="Próximo mês"
                      disabled={lastMonth !== undefined && visibleMonth >= lastMonth}
                      onClick={() => setVisibleMonth(addMonths(visibleMonth, 1))}
                      className={`${navigationButtonClassName} ${index === 0 ? "md:invisible" : ""}`}
                    >
                      <LuChevronRight aria-hidden="true" size={18} />
                    </button>
                  </div>
                  <MonthGrid key={month.getTime()} month={month} isDisabled={isDayDisabled} isBlocked={isDayBlocked} occupiedKind={occupiedKind} checkIn={checkIn} rangeEnd={rangeEnd} onSelect={selectDay} onHover={setHovered} />
                </div>
              ))}
            </div>
          ) : null}

          <div className="mt-3 flex items-center justify-between gap-2 border-t border-(--border) pt-3">
            <button
              type="button"
              onClick={clearDates}
              disabled={!checkIn}
              className="rounded-xl px-3 py-2 text-sm font-bold text-(--text-primary) underline-offset-2 outline-hidden transition-colors hover:underline focus-visible:ring-2 focus-visible:ring-(--focus-ring) disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:no-underline"
            >
              Limpar datas
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => close(true)}
                className="rounded-xl bg-(--primary) px-4 py-2 text-sm font-bold text-(--on-primary) outline-hidden transition-colors hover:bg-(--primary-hover) focus-visible:ring-2 focus-visible:ring-(--focus-ring) focus-visible:ring-offset-2"
              >
                Salvar
              </button>
              <button type="button" aria-label="Fechar calendário" onClick={() => close(true)} className={navigationButtonClassName}>
                <LuX aria-hidden="true" size={18} />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-(--border) px-3 py-2.5">
        <div>
          <p className="text-[11px] font-bold tracking-wide text-(--text-primary) uppercase">Hóspedes</p>
          <p className="text-sm text-(--text-secondary)" aria-live="polite">
            {guests} {guests === 1 ? "hóspede" : "hóspedes"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Remover hóspede" disabled={disabled || guests <= 1} onClick={() => changeGuests(guests - 1)} className={stepperButtonClassName}>
            <LuMinus aria-hidden="true" size={16} />
          </button>
          <button type="button" aria-label="Adicionar hóspede" disabled={disabled || guests >= capacity} onClick={() => changeGuests(guests + 1)} className={stepperButtonClassName}>
            <LuPlus aria-hidden="true" size={16} />
          </button>
        </div>
      </div>
      {disabled ? null : (
        <div className="grid gap-2 border-t border-(--border) p-3">
          {nights ? (
            <p className="flex items-center justify-between gap-2 text-sm text-(--text-secondary)">
              <span>Total estimado ({nights} {nights === 1 ? "noite" : "noites"})</span>
              <strong className="text-base text-(--text-primary) tabular-nums">{formatCents(priceCents * nights)}</strong>
            </p>
          ) : null}
          <button
            type="button"
            disabled={!checkIn || !checkOut || reserving}
            onClick={reserve}
            className="min-h-11 rounded-xl bg-(--primary) px-4 text-sm font-bold text-(--on-primary) outline-hidden transition-colors hover:bg-(--primary-hover) focus-visible:ring-2 focus-visible:ring-(--focus-ring) focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-(--primary)"
          >
            {reserving ? "Reservando…" : "Reservar"}
          </button>
          {reserveError ? (
            <p role="alert" className="text-sm font-semibold text-(--error)">
              {reserveError}
            </p>
          ) : null}
        </div>
      )}
      {disabled ? (
        <p className="border-t border-(--border) px-3 py-2.5 text-xs text-(--text-secondary)">Na prévia não é possível escolher datas nem hóspedes.</p>
      ) : null}
    </div>
  );
}
