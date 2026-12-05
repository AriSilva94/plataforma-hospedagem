"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { LuCircleAlert, LuInfo, LuLoaderCircle, LuTriangleAlert } from "react-icons/lu";
import { SiMercadopago } from "react-icons/si";
import { StatusBadge } from "@/components/owner/status-badge";
import { cardClassName, dangerButtonClassName, providerButtonClassName, secondaryButtonClassName } from "@/components/owner/styles";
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
  const [confirmingDisconnect, setConfirmingDisconnect] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [disconnectError, setDisconnectError] = useState<string>();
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

  async function disconnect() {
    setDisconnecting(true);
    setDisconnectError(undefined);
    try {
      await sendApiRequest("/owner/payment-connection", { method: "DELETE" });
      setConfirmingDisconnect(false);
      retry();
    } catch (cause) {
      setDisconnectError(cause instanceof ApiRequestError ? cause.message : "Não foi possível desconectar a conta. Tente novamente.");
    } finally {
      setDisconnecting(false);
    }
  }

  function retry() {
    setState({ phase: "loading" });
    setAttempt((current) => current + 1);
  }

  if (state.phase === "loading") {
    return (
      <section role="status" aria-busy="true" className={`${cardClassName} mt-6 max-w-2xl`}>
        <ConnectionHeader />
        <p className="mt-5 text-sm text-(--text-secondary)">Carregando sua conexão com o Mercado Pago...</p>
      </section>
    );
  }

  if (state.phase === "error") {
    return (
      <section className={`${cardClassName} mt-6 max-w-2xl`}>
        <ConnectionHeader />
        <Notice tone="error">Não foi possível carregar sua conexão com o Mercado Pago. Tente novamente.</Notice>
        <button type="button" onClick={retry} className={`${secondaryButtonClassName} mt-5`}>Tentar novamente</button>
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
    <section aria-labelledby="recebimentos-conta-titulo" className={`${cardClassName} mt-6 max-w-2xl`}>
      <ConnectionHeader badge={<StatusBadge tone={tone}>{label}</StatusBadge>} />
      {connectionFailed ? <Notice tone="error">A conexão não foi concluída. Você pode tentar novamente.</Notice> : null}
      {connection.testConnection ? <Notice tone="warning" role="status">Vínculo temporário de teste. Esse cadastro não valida o OAuth. Use o botão abaixo para autorizar a conta Mercado Pago.</Notice> : null}
      <p className="mt-5 max-w-prose text-base leading-relaxed text-(--text-primary)">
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
        <dl className="mt-5 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 rounded-xl bg-(--surface-raised) px-4 py-3 text-sm">
          <dt className="text-(--text-secondary)">Número da conta Mercado Pago</dt>
          <dd className="wrap-anywhere font-semibold tabular-nums text-(--text-primary)">{connection.sellerId}</dd>
        </dl>
      ) : null}
      {!connected || connection.testConnection ? (
        <div className="mt-6 flex flex-col gap-2.5 sm:items-start">
          <button type="button" onClick={() => void connect()} disabled={busy} aria-busy={busy} className={providerButtonClassName}>
            {busy
              ? <LuLoaderCircle aria-hidden="true" size={22} className="motion-safe:animate-spin" />
              : <SiMercadopago aria-hidden="true" size={22} className="text-(--brand-mercado-pago)" />}
            <span>{busy ? "Abrindo Mercado Pago..." : connection.testConnection ? "Autorizar Mercado Pago" : reconnecting ? "Reconectar Mercado Pago" : "Conectar Mercado Pago"}</span>
          </button>
          <p className="text-xs leading-relaxed text-(--text-secondary)">Você será direcionado ao Mercado Pago para autorizar a conexão.</p>
          {connection.testConnection ? <p className="text-xs leading-relaxed text-(--text-secondary)">Autorize a mesma conta do vendedor de teste indicada acima.</p> : null}
          {error ? <p role="alert" className="text-sm text-(--error)">{error}</p> : null}
        </div>
      ) : null}
      {connection.sellerId ? (
        confirmingDisconnect ? (
          <div role="group" aria-labelledby="desconectar-conta-titulo" className="mt-6 rounded-xl border border-(--error)/40 bg-(--surface-raised) p-4">
            <p id="desconectar-conta-titulo" className="text-sm font-bold text-(--text-primary)">Desconectar esta conta Mercado Pago?</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-(--text-secondary)">
              <li>Seus quartos deixam de aceitar novas reservas até você conectar uma conta.</li>
              <li>Reservas aguardando pagamento serão canceladas e os hóspedes, avisados.</li>
              <li>Reservas já pagas continuam confirmadas.</li>
            </ul>
            <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
              <button type="button" onClick={() => void disconnect()} disabled={disconnecting} aria-busy={disconnecting} className={dangerButtonClassName}>
                {disconnecting ? <LuLoaderCircle aria-hidden="true" size={18} className="motion-safe:animate-spin" /> : null}
                {disconnecting ? "Desconectando..." : "Confirmar desconexão"}
              </button>
              <button type="button" onClick={() => setConfirmingDisconnect(false)} disabled={disconnecting} autoFocus className={secondaryButtonClassName}>Manter conectada</button>
            </div>
            {disconnectError ? <p role="alert" className="mt-3 text-sm text-(--error)">{disconnectError}</p> : null}
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmingDisconnect(true)} className={`${dangerButtonClassName} mt-6`}>Desconectar conta</button>
        )
      ) : null}
      <p className="mt-6 flex gap-2.5 border-t border-(--border) pt-4 text-sm leading-relaxed text-(--text-secondary)">
        <LuInfo aria-hidden="true" size={18} className="mt-0.5 shrink-0" />
        <span>O CliqueQuarto não cobra comissão por reserva. As taxas do Mercado Pago são descontadas do valor recebido na sua conta.</span>
      </p>
    </section>
  );
}

function ConnectionHeader({ badge }: { badge?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <span className="grid size-12 shrink-0 place-items-center rounded-xl border border-(--border) bg-(--surface)">
        <SiMercadopago aria-hidden="true" size={28} className="text-(--brand-mercado-pago)" />
      </span>
      <div className="min-w-48 flex-1">
        <h2 id="recebimentos-conta-titulo" className="text-lg font-bold leading-tight text-(--text-primary)">Mercado Pago</h2>
        <p className="mt-0.5 text-sm text-(--text-secondary)">Conta para recebimento das reservas</p>
      </div>
      {badge}
    </div>
  );
}

const noticeTones = {
  error: { className: "bg-(--error-soft) text-(--error)", Icon: LuCircleAlert },
  warning: { className: "bg-(--warning-soft) text-(--warning)", Icon: LuTriangleAlert },
} as const;

function Notice({ tone, role = "alert", children }: { tone: keyof typeof noticeTones; role?: "alert" | "status"; children: string }) {
  const { className, Icon } = noticeTones[tone];
  return (
    <p role={role} className={`mt-5 flex gap-2.5 rounded-xl px-4 py-3 text-sm leading-relaxed ${className}`}>
      <Icon aria-hidden="true" size={18} className="mt-0.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
