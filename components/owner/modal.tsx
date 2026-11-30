"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { LuX } from "react-icons/lu";

const sizes = { md: "max-w-md", lg: "max-w-lg" } as const;

export function Modal({
  open,
  title,
  description,
  dismissible = true,
  size = "md",
  showCloseButton = false,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  description?: string;
  dismissible?: boolean;
  size?: keyof typeof sizes;
  showCloseButton?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault();
        if (dismissible) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && dismissible) onClose();
      }}
      className={`m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] ${sizes[size]} rounded-2xl border border-(--border) bg-(--surface) p-0 text-(--text-primary) backdrop:bg-(--black)/70`}
    >
      <div className="flex flex-col gap-5 p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id={titleId} className="text-lg font-bold">{title}</h2>
            {description ? <p id={descriptionId} className="mt-2 text-sm leading-relaxed text-pretty text-(--text-secondary)">{description}</p> : null}
          </div>
          {showCloseButton ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar"
              className="-mr-2 -mt-2 flex size-11 shrink-0 items-center justify-center rounded-full text-(--text-secondary) transition-colors hover:bg-(--primary-soft) hover:text-(--text-primary) focus-visible:outline-2 focus-visible:outline-(--focus-ring)"
            >
              <LuX aria-hidden="true" size={20} />
            </button>
          ) : null}
        </div>
        {children}
      </div>
    </dialog>
  );
}
