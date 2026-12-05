"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/owner/confirm-dialog";
import { StatusBadge } from "@/components/owner/status-badge";
import { cardClassName, dangerButtonClassName, fieldClassName, primaryButtonClassName, secondaryButtonClassName } from "@/components/owner/styles";
import { ApiRequestError, apiFetch, getErrorMessage, sendApiRequest, toErrorMessage } from "@/lib/api";
import { formatCents } from "@/lib/properties";
import {
  cancelledByLabel,
  formatReservationDate,
  formatReservationPlace,
  reservationActor,
  reservationSchema,
  reservationStatus,
  reservationStatusLabels,
  reservationStatusTones,
  type Reservation,
} from "@/lib/reservations";

const pollIntervalMs = 5000;
const maxSilentPollFailures = 3;

const cancelDescriptions: Partial<Record<Reservation["status"], string>> = {
  AWAITING_PAYMENT: "O código PIX deixará de valer e as datas voltarão a ficar disponíveis para outros hóspedes.",
  CONFIRMED: "O cancelamento libera as datas para outros hóspedes. O reembolso não é automático nesta etapa.",
};

async function fetchReservation(reservationId: string): Promise<Reservation | null> {
  const response = await apiFetch(`/reservations/${reservationId}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new ApiRequestError(await getErrorMessage(response), response.status);
  return reservationSchema.parse(await response.json());
}

function pixImageSource(encodedImage: string): string {
  return encodedImage.startsWith("data:") ? encodedImage : `data:image/png;base64,${encodedImage}`;
}

export function ReservationPayment({ reservationId }: { reservationId: string }) {
  const [reservation, setReservation] = useState<Reservation | null>();
  const [loadError, setLoadError] = useState<string>();
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [pollFailed, setPollFailed] = useState(false);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string>();
  const status = reservation?.status;

  useEffect(() => {
    let stopped = false;
    fetchReservation(reservationId)
      .then((loaded) => !stopped && setReservation(loaded))
      .catch((error: unknown) => !stopped && setLoadError(toErrorMessage(error)));
    return () => {
      stopped = true;
    };
  }, [reservationId, loadAttempt]);

  function retryLoad() {
    setLoadError(undefined);
    setLoadAttempt((attempt) => attempt + 1);
  }

  useEffect(() => {
    if (status !== reservationStatus.AWAITING_PAYMENT) return;
    let stopped = false;
    let failures = 0;
    let timer: ReturnType<typeof setTimeout>;

    async function poll() {
      try {
        const next = await fetchReservation(reservationId);
        if (stopped) return;
        failures = 0;
        setPollFailed(false);
        if (next) setReservation(next);
      } catch {
        if (stopped) return;
        failures += 1;
        if (failures >= maxSilentPollFailures) setPollFailed(true);
      }
      timer = setTimeout(() => void poll(), pollIntervalMs);
    }

    timer = setTimeout(() => void poll(), pollIntervalMs);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [reservationId, status]);

  async function refreshReservation() {
    try {
      const next = await fetchReservation(reservationId);
      if (next) setReservation(next);
    } catch {
      return;
    }
  }

  async function cancelReservation() {
    setCancelling(true);
    setCancelError(undefined);
    try {
      const body = await sendApiRequest(`/reservations/${reservationId}/cancel`, { method: "POST", body: JSON.stringify({}) });
      setReservation(reservationSchema.parse(body));
    } catch (error) {
      setCancelError(toErrorMessage(error));
      if (error instanceof ApiRequestError && error.status === 409) void refreshReservation();
    } finally {
      setCancelling(false);
      setConfirmingCancel(false);
    }
  }

  if (loadError) {
    return (
      <section className={cardClassName}>
        <p role="alert" className="text-sm font-semibold text-(--error)">{loadError}</p>
        <button type="button" onClick={retryLoad} className={`${secondaryButtonClassName} mt-4`}>
          Tentar novamente
        </button>
      </section>
    );
  }

  if (reservation === undefined) {
    return <p role="status" className="text-sm text-(--text-secondary)">Carregando reserva…</p>;
  }

  if (reservation === null) {
    return (
      <section className={cardClassName}>
        <h1 className="text-2xl font-extrabold text-(--text-primary)">Reserva não encontrada.</h1>
        <Link href="/reservas" className={`${primaryButtonClassName} mt-5`}>
          Ver minhas reservas
        </Link>
      </section>
    );
  }

  const cancelDescription = cancelDescriptions[reservation.status];

  return (
    <div className="flex flex-col gap-5">
      <ReservationStatusPanel reservation={reservation} pollFailed={pollFailed} />
      <ReservationSummary reservation={reservation} />
      {cancelError ? (
        <p role="alert" className="text-sm font-semibold text-(--error)">{cancelError}</p>
      ) : null}
      {cancelDescription ? (
        <div>
          <button type="button" onClick={() => setConfirmingCancel(true)} className={dangerButtonClassName}>
            Cancelar reserva
          </button>
          <ConfirmDialog
            open={confirmingCancel}
            title="Cancelar reserva?"
            description={cancelDescription}
            confirmLabel="Cancelar reserva"
            pendingLabel="Cancelando..."
            cancelLabel="Manter reserva"
            pending={cancelling}
            onConfirm={() => void cancelReservation()}
            onCancel={() => setConfirmingCancel(false)}
          />
        </div>
      ) : null}
    </div>
  );
}

function ReservationStatusPanel({ reservation, pollFailed }: { reservation: Reservation; pollFailed: boolean }) {
  switch (reservation.status) {
    case reservationStatus.AWAITING_PAYMENT:
      return reservation.pix ? (
        <PixPayment reservation={reservation} pix={reservation.pix} pollFailed={pollFailed} />
      ) : (
        <section className={cardClassName}>
          <h1 className="text-2xl font-extrabold text-(--text-primary)">Aguardando pagamento</h1>
          <p className="mt-2 text-sm text-(--text-secondary)">O código PIX desta reserva não está disponível agora.</p>
        </section>
      );
    case reservationStatus.EXPIRED:
      return (
        <section className={cardClassName}>
          <h1 className="text-2xl font-extrabold text-(--text-primary)">O prazo de pagamento terminou</h1>
          <p className="mt-2 text-sm text-(--text-secondary)">As datas voltaram a ficar disponíveis. Você pode tentar reservar novamente.</p>
          <Link href={`/imoveis/${reservation.room.propertyId}/quartos/${reservation.room.id}`} className={`${primaryButtonClassName} mt-5`}>
            Tentar novamente
          </Link>
        </section>
      );
    case reservationStatus.CANCELLED:
      return (
        <section className={cardClassName}>
          <h1 className="text-2xl font-extrabold text-(--text-primary)">Reserva cancelada</h1>
          {reservation.cancelledBy ? (
            <p className="mt-2 text-sm text-(--text-secondary)">
              Cancelada {cancelledByLabel(reservation.cancelledBy, reservationActor.GUEST)}.
            </p>
          ) : null}
          {reservation.cancelReason ? <p className="mt-1 text-sm text-(--text-secondary)">Motivo: {reservation.cancelReason}</p> : null}
        </section>
      );
    case reservationStatus.CHECKED_IN:
      return (
        <section className={cardClassName}>
          <h1 className="text-2xl font-extrabold text-(--text-primary)">Você está hospedado</h1>
          <p className="mt-2 text-sm text-(--text-secondary)">Aproveite a estadia.</p>
        </section>
      );
    case reservationStatus.CHECKED_OUT:
      return (
        <section className={cardClassName}>
          <h1 className="text-2xl font-extrabold text-(--text-primary)">Estadia concluída</h1>
          <p className="mt-2 text-sm text-(--text-secondary)">Obrigado por se hospedar conosco.</p>
        </section>
      );
    default:
      return (
        <section className={cardClassName}>
          <h1 className="text-2xl font-extrabold text-(--text-primary)">Reserva confirmada</h1>
          <p className="mt-2 text-sm text-(--text-secondary)">Pagamento confirmado. Sua estadia está garantida.</p>
        </section>
      );
  }
}

function secondsUntil(isoDate: string, now: number): number {
  return Math.max(0, Math.ceil((new Date(isoDate).getTime() - now) / 1000));
}

function formatCountdown(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  return `${String(minutes).padStart(2, "0")}:${String(totalSeconds % 60).padStart(2, "0")}`;
}

function announcementFor(seconds: number): string {
  if (seconds <= 10) return `${seconds} ${seconds === 1 ? "segundo restante" : "segundos restantes"}`;
  const minutes = Math.ceil(seconds / 60);
  return `${minutes} ${minutes === 1 ? "minuto restante" : "minutos restantes"}`;
}

function PixPayment({ reservation, pix, pollFailed }: { reservation: Reservation; pix: NonNullable<Reservation["pix"]>; pollFailed: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  const [copyFeedback, setCopyFeedback] = useState<string>();
  const remaining = secondsUntil(reservation.holdExpiresAt, now);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  async function copyPayload() {
    try {
      await navigator.clipboard.writeText(pix.payload);
      setCopyFeedback("Código copiado");
    } catch {
      setCopyFeedback("Não foi possível copiar automaticamente. Selecione o código e copie manualmente.");
    }
  }

  return (
    <section className={cardClassName}>
      <h1 className="text-2xl font-extrabold text-(--text-primary)">Pague com PIX</h1>
      <p className="mt-1 text-lg font-bold text-(--text-primary) tabular-nums">{formatCents(reservation.totalCents)}</p>
      <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row sm:items-start">
        {pix.encodedImage ? (
          <Image unoptimized width={192} height={192} src={pixImageSource(pix.encodedImage)} alt="QR Code PIX" className="size-48 shrink-0 rounded-xl border border-(--border) bg-white p-2" />
        ) : null}
        <div className="w-full min-w-0">
          <ol className="list-decimal space-y-1 pl-5 text-sm text-(--text-secondary)">
            <li>Abra o app do seu banco e escolha pagar com PIX.</li>
            <li>Leia o QR Code ou use o código copia e cola.</li>
            <li>Confirme o pagamento. Esta página atualiza sozinha.</li>
          </ol>
          <label htmlFor="pix-payload" className="mt-4 block text-sm font-semibold text-(--text-primary)">
            Código PIX copia e cola
          </label>
          <textarea id="pix-payload" readOnly rows={3} value={pix.payload} onFocus={(event) => event.currentTarget.select()} className={`${fieldClassName} resize-none font-mono break-all`} />
          <button type="button" onClick={() => void copyPayload()} className={`${secondaryButtonClassName} mt-3`}>
            Copiar código PIX
          </button>
          <p role="status" className="mt-2 text-sm font-semibold text-(--text-secondary)">{copyFeedback}</p>
        </div>
      </div>
      <div className="mt-5 border-t border-(--border) pt-4">
        {remaining > 0 ? (
          <>
            <p className="text-sm font-semibold text-(--text-primary) tabular-nums">Tempo restante para pagar: {formatCountdown(remaining)}</p>
            <p aria-live="polite" className="sr-only">{announcementFor(remaining)}</p>
          </>
        ) : (
          <p role="status" className="text-sm font-semibold text-(--text-primary)">Aguardando confirmação do pagamento…</p>
        )}
        {pollFailed ? (
          <p role="alert" className="mt-2 text-sm font-semibold text-(--error)">
            Não conseguimos atualizar o status agora. Continuaremos tentando; se já pagou, recarregue a página em instantes.
          </p>
        ) : null}
      </div>
    </section>
  );
}

function ReservationSummary({ reservation }: { reservation: Reservation }) {
  const { room } = reservation;
  const rows = [
    ["Período", `${formatReservationDate(reservation.checkIn)} → ${formatReservationDate(reservation.checkOut)}`],
    ["Noites", String(reservation.nights)],
    ["Hóspedes", String(reservation.guests)],
    ["Total", formatCents(reservation.totalCents)],
  ];

  return (
    <section className={cardClassName}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-(--text-primary)">Resumo da reserva</h2>
        <StatusBadge tone={reservationStatusTones[reservation.status]}>{reservationStatusLabels[reservation.status]}</StatusBadge>
      </div>
      <p className="mt-2 text-sm text-(--text-secondary)">
        <Link href={`/imoveis/${room.propertyId}/quartos/${room.id}`} className="font-semibold text-(--primary-text) hover:underline">{room.title}</Link>
        {" · "}
        <Link href={`/imoveis/${room.propertyId}`} className="hover:underline">{room.propertyTitle}</Link>
        {` · ${formatReservationPlace(room)}`}
      </p>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-4">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-(--text-secondary)">{label}</dt>
            <dd className="font-semibold text-(--text-primary) tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
