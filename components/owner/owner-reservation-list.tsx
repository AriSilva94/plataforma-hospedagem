"use client";

import { useEffect, useState } from "react";
import { CancelReservationDialog } from "@/components/owner/cancel-reservation-dialog";
import { StatusBadge } from "@/components/owner/status-badge";
import { secondaryButtonClassName } from "@/components/owner/styles";
import { ApiRequestError, apiFetch, getErrorMessage } from "@/lib/api";
import { formatCents } from "@/lib/properties";
import {
  cancelledByLabel,
  formatReservationDate,
  formatReservationPlace,
  ownerReservationListSchema,
  reservationActor,
  reservationStatus,
  reservationStatusLabels,
  reservationStatusTones,
  type OwnerReservation,
  type Reservation,
  type ReservationStatus,
} from "@/lib/reservations";

type LoadState = { phase: "loading" } | { phase: "error"; message: string } | { phase: "ready"; items: OwnerReservation[] };

const filters: { label: string; status?: ReservationStatus }[] = [
  { label: "Todas" },
  { label: "Aguardando pagamento", status: reservationStatus.AWAITING_PAYMENT },
  { label: "Confirmadas", status: reservationStatus.CONFIRMED },
  { label: "Hospedados", status: reservationStatus.CHECKED_IN },
  { label: "Concluídas", status: reservationStatus.CHECKED_OUT },
  { label: "Canceladas", status: reservationStatus.CANCELLED },
  { label: "Expiradas", status: reservationStatus.EXPIRED },
];

const chipClassName =
  "inline-flex min-h-10 items-center rounded-full border border-(--border) bg-(--surface) px-3.5 text-sm font-semibold text-(--text-primary) transition-colors hover:border-(--text-secondary) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring) aria-pressed:border-(--primary) aria-pressed:bg-(--primary-soft)";

const loadFailedMessage = "Não foi possível carregar as reservas. Tente novamente em alguns instantes.";

async function fetchItems(): Promise<OwnerReservation[]> {
  const response = await apiFetch("/owner/reservations");
  if (!response.ok) throw new ApiRequestError(await getErrorMessage(response), response.status);
  return ownerReservationListSchema.parse(await response.json()).items;
}

export function OwnerReservationList() {
  const [state, setState] = useState<LoadState>({ phase: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [filter, setFilter] = useState<ReservationStatus>();
  const [cancelling, setCancelling] = useState<OwnerReservation>();

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const items = await fetchItems();
        if (active) setState({ phase: "ready", items });
      } catch (error) {
        if (active) setState({ phase: "error", message: error instanceof ApiRequestError ? error.message : loadFailedMessage });
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [attempt]);

  function retry() {
    setState({ phase: "loading" });
    setAttempt((current) => current + 1);
  }

  async function refreshQuietly() {
    try {
      setState({ phase: "ready", items: await fetchItems() });
    } catch {
      return;
    }
  }

  function applyCancellation(updated: Reservation) {
    setState((current) =>
      current.phase === "ready"
        ? {
            phase: "ready",
            items: current.items.map((item) =>
              item.id === updated.id ? { ...item, status: updated.status, cancelledBy: updated.cancelledBy, cancelReason: updated.cancelReason } : item,
            ),
          }
        : current,
    );
    setCancelling(undefined);
  }

  if (state.phase === "loading") {
    return (
      <ul aria-busy="true" aria-label="Carregando reservas" className="mt-6 grid gap-4">
        {[0, 1, 2].map((index) => (
          <li key={index} className="h-36 animate-pulse rounded-2xl border border-(--border) bg-(--surface-raised)" />
        ))}
      </ul>
    );
  }

  if (state.phase === "error") {
    return (
      <section className="mt-6 rounded-2xl border border-dashed border-(--border) p-8 text-center">
        <h2 className="text-lg font-bold text-(--text-primary)">Não foi possível carregar as reservas.</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-(--text-secondary)">{state.message}</p>
        <button type="button" onClick={retry} className={`${secondaryButtonClassName} mt-6`}>
          Tentar novamente
        </button>
      </section>
    );
  }

  if (state.items.length === 0) {
    return (
      <section className="mt-6 rounded-2xl border border-dashed border-(--border) p-8 text-center">
        <h2 className="text-lg font-bold text-(--text-primary)">Você ainda não recebeu reservas.</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-(--text-secondary)">
          Quando um hóspede pagar o Pix, a reserva é confirmada automaticamente e aparece aqui.
        </p>
      </section>
    );
  }

  const visible = filter ? state.items.filter((item) => item.status === filter) : state.items;

  return (
    <div className="mt-6">
      <div role="group" aria-label="Filtrar por situação" className="flex flex-wrap gap-2">
        {filters.map(({ label, status }) => (
          <button key={label} type="button" aria-pressed={filter === status} onClick={() => setFilter(status)} className={chipClassName}>
            {label}
          </button>
        ))}
      </div>
      {visible.length === 0 ? (
        <p className="mt-6 text-sm text-(--text-secondary)">Nenhuma reserva com esta situação.</p>
      ) : (
        <ul className="mt-6 grid gap-4">
          {visible.map((reservation) => (
            <li key={reservation.id} className="flex flex-col gap-3 rounded-2xl border border-(--border) bg-(--surface) p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-base font-bold wrap-break-word text-(--primary-text)">{reservation.room.title}</h2>
                  <p className="text-sm text-(--text-secondary)">
                    {reservation.room.propertyTitle} · {formatReservationPlace(reservation.room)}
                  </p>
                </div>
                <StatusBadge tone={reservationStatusTones[reservation.status]}>{reservationStatusLabels[reservation.status]}</StatusBadge>
              </div>
              <p className="text-sm text-(--text-primary)">
                Hóspede: <strong className="font-semibold">{reservation.guest.name}</strong>
              </p>
              <p className="text-sm text-(--text-primary)">
                {formatReservationDate(reservation.checkIn)} → {formatReservationDate(reservation.checkOut)}
                <span className="text-(--text-secondary)">
                  {" "}
                  · {reservation.nights} {reservation.nights === 1 ? "noite" : "noites"} · {reservation.guests}{" "}
                  {reservation.guests === 1 ? "hóspede" : "hóspedes"}
                </span>
              </p>
              {reservation.status === reservationStatus.CANCELLED ? (
                <div className="text-sm text-(--text-secondary)">
                  {reservation.cancelledBy ? <p>Cancelada {cancelledByLabel(reservation.cancelledBy, reservationActor.OWNER)}.</p> : null}
                  {reservation.cancelReason ? <p>Motivo: {reservation.cancelReason}</p> : null}
                </div>
              ) : null}
              <div className="flex flex-wrap items-center justify-between gap-3">
                {reservation.netReceivedCents === null ? (
                  <p className="text-base font-extrabold text-(--text-primary) tabular-nums">{formatCents(reservation.totalCents)}</p>
                ) : (
                  <div>
                    <p className="text-base font-extrabold text-(--text-primary) tabular-nums">
                      <span className="sr-only">Você recebeu </span>
                      {formatCents(reservation.netReceivedCents)}
                    </p>
                    <p className="text-xs text-(--text-secondary) tabular-nums">
                      Recebido no Mercado Pago · pago <span className="whitespace-nowrap">{formatCents(reservation.totalCents)}</span>, taxa{" "}
                      <span className="whitespace-nowrap">{formatCents(reservation.totalCents - reservation.netReceivedCents)}</span>
                    </p>
                  </div>
                )}
                {reservation.status === reservationStatus.CONFIRMED ? (
                  <button
                    type="button"
                    aria-label={`Cancelar reserva de ${reservation.guest.name} em ${reservation.room.title}`}
                    onClick={() => setCancelling(reservation)}
                    className={secondaryButtonClassName}
                  >
                    Cancelar reserva
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
      <CancelReservationDialog key={cancelling?.id} reservation={cancelling} onClose={() => setCancelling(undefined)} onCancelled={applyCancellation} onFailed={() => void refreshQuietly()} />
    </div>
  );
}
