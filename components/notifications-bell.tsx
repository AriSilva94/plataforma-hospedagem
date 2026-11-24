"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { LuBell } from "react-icons/lu";
import { useFieldPopover } from "@/components/use-field-popover";
import { apiFetch, sendApiRequest } from "@/lib/api";
import {
  formatNotificationDate,
  notificationBadgeLabel,
  notificationBellLabel,
  notificationHref,
  notificationListSchema,
  type NotificationList,
} from "@/lib/notifications";

const refreshIntervalMs = 60_000;

async function fetchNotifications(): Promise<NotificationList | undefined> {
  try {
    const response = await apiFetch("/notifications");
    if (!response.ok) return undefined;
    const parsed = notificationListSchema.safeParse(await response.json().catch(() => null));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

export function NotificationsBell() {
  const { anchorRef, isOpen, open, close, rootProps, panelProps } = useFieldPopover<HTMLButtonElement>();
  const [list, setList] = useState<NotificationList>();
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const panelId = useId();
  const isOpenRef = useRef(false);
  const latestRequest = useRef(0);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  const load = useCallback(async (opening: boolean) => {
    const requestId = ++latestRequest.current;
    const result = await fetchNotifications();
    if (requestId !== latestRequest.current) return;
    if (opening) {
      setLoading(false);
      setFailed(!result);
    }
    if (!result) return;
    setList(result);
    if (opening && result.unread > 0) {
      await sendApiRequest("/notifications/read", { method: "POST" })
        .then(() => setList((current) => current && { ...current, unread: 0 }))
        .catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    function refreshWhenIdle() {
      if (document.visibilityState === "visible" && !isOpenRef.current) void load(false);
    }
    refreshWhenIdle();
    const timer = setInterval(refreshWhenIdle, refreshIntervalMs);
    document.addEventListener("visibilitychange", refreshWhenIdle);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshWhenIdle);
    };
  }, [load]);

  function openPanel() {
    const readAt = new Date().toISOString();
    setList((current) => current && { ...current, items: current.items.map((item) => ({ ...item, readAt: item.readAt ?? readAt })) });
    setFailed(false);
    setLoading(true);
    open();
    void load(true);
  }

  const unread = list?.unread ?? 0;

  return (
    <div
      {...rootProps}
      className="relative"
      onKeyDown={(event) => {
        if (event.key === "Escape" && isOpen) {
          event.stopPropagation();
          close(true);
        }
      }}
    >
      <button
        ref={anchorRef}
        type="button"
        aria-label={notificationBellLabel(unread)}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => (isOpen ? close() : openPanel())}
        className="relative flex size-10 items-center justify-center rounded-xl text-(--text-primary)/85 transition-colors hover:bg-(--primary-soft)"
      >
        <LuBell aria-hidden="true" size={19} />
        {unread > 0 ? (
          <span
            aria-hidden="true"
            className="absolute right-0.5 top-0.5 flex min-w-4.5 items-center justify-center rounded-full bg-(--primary) px-1 text-[11px] font-bold leading-4.5 text-(--on-primary)"
          >
            {notificationBadgeLabel(unread)}
          </span>
        ) : null}
      </button>
      <div
        {...panelProps}
        id={panelId}
        role="dialog"
        aria-label="Notificações"
        data-align="end"
        className="field-popover max-h-96 w-[min(22rem,calc(100vw-2rem))] overflow-y-auto p-1.5"
      >
        <NotificationsPanelContent list={list} loading={loading && !list} failed={failed} onNavigate={() => close()} />
      </div>
    </div>
  );
}

function NotificationsPanelContent({
  list,
  loading,
  failed,
  onNavigate,
}: {
  list?: NotificationList;
  loading: boolean;
  failed: boolean;
  onNavigate: () => void;
}) {
  if (failed) return <p role="alert" className="px-3 py-4 text-sm text-(--error)">Não foi possível carregar as notificações.</p>;
  if (loading) return <p role="status" className="px-3 py-4 text-sm text-(--text-secondary)">Carregando...</p>;
  if (!list || list.items.length === 0) return <p className="px-3 py-4 text-sm text-(--text-secondary)">Você não tem notificações.</p>;

  return (
    <ul className="flex flex-col gap-1">
      {list.items.map((item) => {
        const href = notificationHref(item);
        const unread = item.readAt === null;
        const content = (
          <>
            <span aria-hidden="true" className={`mt-1.5 size-2 shrink-0 rounded-full ${unread ? "bg-(--primary)" : ""}`} />
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className={`text-sm text-(--text-primary) ${unread ? "font-bold" : "font-medium"}`}>
                {unread ? <span className="sr-only">Não lida: </span> : null}
                {item.message}
              </span>
              <span className="text-xs text-(--text-secondary)">{formatNotificationDate(item.createdAt)}</span>
            </span>
          </>
        );
        const itemClassName = "flex items-start gap-2 rounded-xl px-3 py-2.5";
        return (
          <li key={item.id}>
            {href ? (
              <Link href={href} onClick={onNavigate} className={`${itemClassName} transition-colors hover:bg-(--primary-soft)`}>
                {content}
              </Link>
            ) : (
              <div className={itemClassName}>{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
