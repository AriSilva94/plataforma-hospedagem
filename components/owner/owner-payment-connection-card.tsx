"use client";

import { useEffect, useRef, useState } from "react";
import { LuWallet } from "react-icons/lu";
import { StatusBadge } from "@/components/owner/status-badge";
import { cardClassName, primaryButtonClassName, secondaryButtonClassName } from "@/components/owner/styles";
import { ApiRequestError, apiFetch, sendApiRequest } from "@/lib/api";
import { getMercadoPagoAuthorizationUrl, ownerPaymentConnectionSchema, type OwnerPaymentConnection } from "@/lib/owner-payment-connection";

type LoadState = { phase: "loading" } | { phase: "error" } | { phase: "ready"; connection: OwnerPaymentConnection };

const connectionLabels = {
  NOT_CONNECTED: { label: "Nenhuma conta conectada", tone: "neutral" },
  CONNECTED: { label: "Conta conectada", tone: "success" },
  REAUTH_REQUIRED: { label: "Reconexão necessária", tone: "warning" },
} as const;

export function OwnerPaymentConnectionCard({ connectionFailed }: { connectionFailed: boolean }) {
  const [state, setState] = useState<LoadState>({ phase: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const authorizing = useRef(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await apiFetch("/owner/payment-connection");
        if (!response.ok) throw new Error("connection_unavailable");
        const connection = ownerPaymentConnectionSchema.parse(await response.json());
        if (active) setState({ phase: "ready", connection });
      } catch {
        if (active) setState({ phase: "error" });
      }
    }
    void load();
    return () => { active = false; };
  }, [attempt]);

  async function connect() {
    if (authorizing.current) return;
    authorizing.current = true;
    setBusy(true);
    setError(undefined);
    try {
      const response = await sendApiRequest("/owner/payment-connection/authorize", { method: "POST" });
      window.location.assign(getMercadoPagoAuthorizationUrl(response));
    } catch (cause) {
      setError(cause instanceof ApiRequestError ? cause.message : "Não foi possível iniciar a conexão com o Mercado Pago. Tente novamente.");
      authorizing.current = false;
      setBusy(false);
    }
  }

  function retry() {
    setState({ phase: "loading" });
    setAttempt((current) => current + 1);
  }

  if (state.phase === "loading") {
    return <section role="status" aria-busy="true" className={`${cardClassName} mt-6 text-sm text-(--text-secondary)`}>Carregando sua conexão com o Mercado Pago...</section>;
  }

  if (state.phase === "error") {
    return (
      <section className={`${cardClassName} mt-6 flex flex-col items-start gap-4`}>
        <p role="alert" className="text-sm text-(--error)">Não foi possível carregar sua conexão com o Mercado Pago. Tente novamente.</p>
        <button type="button" onClick={retry} className={secondaryButtonClassName}>Tentar novamente</button>
      </section>
    );
  }

  const { connection } = state;
  const { label, tone } = connection.testConnection
    ? { label: connection.status === "CONNECTED" ? "Credencial de teste cadastrada" : "Configuração de teste necessária", tone: "warning" as const }
    : connectionLabels[connection.status];
  const connected = connection.status === "CONNECTED";
  const reconnecting = connection.status === "REAUTH_REQUIRED";

  return (
    <section aria-labelledby="recebimentos-conta-titulo" className={`${cardClassName} mt-6 flex max-w-2xl flex-col items-start gap-5`}>
      <div className="flex w-full flex-wrap items-center justify-between gap-3">
        <h2 id="recebimentos-conta-titulo" className="flex items-center gap-2 text-lg font-bold text-(--text-primary)">
          <LuWallet aria-hidden="true" size={21} /> Mercado Pago
        </h2>
        <StatusBadge tone={tone}>{label}</StatusBadge>
      </div>
      {connectionFailed ? <p role="alert" className="text-sm text-(--error)">A conexão não foi concluída. Você pode tentar novamente.</p> : null}
      {connection.testConnection ? <p role="status" className="text-sm leading-relaxed text-(--warning)">Vínculo temporário de teste. Esse cadastro não valida o OAuth. Use o botão abaixo para autorizar a conta Mercado Pago.</p> : null}
      <p className="text-sm leading-relaxed text-(--text-secondary)">
        {connection.testConnection
          ? connected
            ? "Esta credencial está cadastrada para o ambiente de teste. Isso não comprova que a conta está autorizada a receber pagamentos."
            : "Autorize a mesma conta Mercado Pago para habilitar os pagamentos. Novas reservas estão indisponíveis até a conexão ser concluída."
          : connected
          ? "Esta é a conta conectada para receber os pagamentos das suas reservas."
          : reconnecting
            ? "Autorize novamente a mesma conta Mercado Pago para continuar recebendo novas reservas."
            : "Autorize o CliqueQuarto no Mercado Pago para receber os pagamentos diretamente na sua conta. Seus hóspedes poderão reservar depois que a conexão estiver concluída."}
      </p>
      {connection.sellerId ? (
        <dl className="text-sm">
          <dt className="font-semibold text-(--text-secondary)">Número da conta Mercado Pago</dt>
          <dd className="mt-1 wrap-anywhere font-semibold text-(--text-primary)">{connection.sellerId}</dd>
        </dl>
      ) : null}
      <p className="text-sm leading-relaxed text-(--text-secondary)">O CliqueQuarto não cobra comissão por reserva. As taxas do Mercado Pago são descontadas do valor recebido na sua conta.</p>
      {!connected || connection.testConnection ? (
        <div className="flex flex-col items-start gap-3">
          <button type="button" onClick={() => void connect()} disabled={busy} aria-busy={busy} className={primaryButtonClassName}>
            {busy ? "Abrindo Mercado Pago..." : connection.testConnection ? "Autorizar Mercado Pago" : reconnecting ? "Reconectar Mercado Pago" : "Conectar Mercado Pago"}
          </button>
          <p className="text-xs leading-relaxed text-(--text-secondary)">Você será direcionado ao Mercado Pago para autorizar a conexão.</p>
          {connection.testConnection ? <p className="text-xs leading-relaxed text-(--text-secondary)">Autorize a mesma conta do vendedor de teste indicada acima.</p> : null}
          {error ? <p role="alert" className="text-sm text-(--error)">{error}</p> : null}
        </div>
      ) : null}
    </section>
  );
}
