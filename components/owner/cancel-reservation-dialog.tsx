"use client";

import { useId, useState, type SubmitEvent } from "react";
import { LuCircleAlert } from "react-icons/lu";
import { Modal } from "@/components/owner/modal";
import { dangerButtonClassName, fieldClassName, labelClassName, secondaryButtonClassName } from "@/components/owner/styles";
import { toErrorMessage } from "@/lib/api";
import { cancelOwnerReservation, ownerCancelReasonError, ownerCancelReasonLimits, type OwnerReservation, type Reservation } from "@/lib/reservations";

export function CancelReservationDialog({
  reservation,
  onClose,
  onCancelled,
  onFailed,
}: {
  reservation: OwnerReservation | undefined;
  onClose: () => void;
  onCancelled: (updated: Reservation) => void;
  onFailed: () => void;
}) {
  const uid = useId();
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const validationError = ownerCancelReasonError(reason);
  const showValidation = touched && validationError;

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    if (!reservation || validationError) return;
    setPending(true);
    setError(undefined);
    try {
      onCancelled(await cancelOwnerReservation(reservation.id, reason));
    } catch (requestError) {
      setError(toErrorMessage(requestError));
      onFailed();
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal
      open={Boolean(reservation)}
      title="Cancelar reserva"
      description="O hóspede será avisado do cancelamento e do motivo. Nesta etapa o reembolso não é automático: combine a devolução diretamente com o hóspede."
      dismissible={!pending}
      onClose={onClose}
    >
      <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
        <div>
          <label htmlFor={`${uid}-reason`} className={labelClassName}>
            Motivo do cancelamento
          </label>
          <textarea
            id={`${uid}-reason`}
            rows={4}
            value={reason}
            disabled={pending}
            onChange={(event) => {
              setReason(event.target.value);
              setTouched(true);
            }}
            aria-invalid={showValidation ? "true" : undefined}
            aria-describedby={`${uid}-reason-help`}
            className={`${fieldClassName} resize-y leading-relaxed`}
          />
          <div id={`${uid}-reason-help`} className="mt-1.5 flex justify-between gap-3 text-xs">
            <span role={showValidation ? "alert" : undefined} className={showValidation ? "text-(--error)" : "text-(--text-secondary)"}>
              {showValidation ? validationError : `Mínimo de ${ownerCancelReasonLimits.min} caracteres.`}
            </span>
            <span className="text-(--text-secondary) tabular-nums">
              {reason.trim().length}/{ownerCancelReasonLimits.max}
            </span>
          </div>
        </div>
        {error ? (
          <p role="alert" className="flex items-start gap-1.5 text-sm text-(--error)">
            <LuCircleAlert aria-hidden="true" size={16} className="mt-0.5 shrink-0" />
            {error}
          </p>
        ) : null}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button type="button" disabled={pending} onClick={onClose} className={secondaryButtonClassName}>
            Voltar
          </button>
          <button type="submit" disabled={pending || Boolean(validationError)} className={dangerButtonClassName}>
            {pending ? "Cancelando..." : "Cancelar reserva"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
