"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { IconButton } from "./button";

/** Janela modal sobre <dialog>: o navegador prende o foco e fecha com Esc. */
export function Dialog({ open, onClose, title, children, footer, variant = "center", bare, actions }:
  { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; variant?: "center" | "medium" | "wide" | "task" | "right" | "left" | "top"; bare?: boolean; actions?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  if (!open) return null;
  return (
    <dialog ref={ref} aria-labelledby={id} onClose={(e) => { if (e.target === ref.current) onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className={cn(
        "overflow-hidden border border-line bg-raised p-0 shadow-pop open:flex open:flex-col",
        variant === "center" && "m-auto max-h-[88dvh] w-[min(30rem,calc(100vw-1rem))] rounded-2xl",
        variant === "medium" && "m-auto max-h-[88dvh] w-[min(44rem,calc(100vw-1rem))] rounded-2xl",
        variant === "wide" && "m-auto h-[92dvh] max-h-[92dvh] w-[min(64rem,calc(100vw-1rem))] rounded-2xl",
        variant === "task" && "m-auto h-[94dvh] max-h-[94dvh] w-[min(86rem,calc(100vw-1rem))] rounded-2xl",
        variant === "top" && "mx-auto mt-[10dvh] mb-auto max-h-[75dvh] w-[min(36rem,calc(100vw-1rem))] rounded-2xl",
        variant === "right" && "my-0 ml-auto mr-0 h-dvh max-h-dvh w-[min(26rem,100vw)]",
        variant === "left" && "my-0 ml-0 mr-auto h-dvh max-h-dvh w-[min(19rem,88vw)]",
      )}>
      <div className={cn("flex shrink-0 items-center gap-2 border-b border-line py-2 pl-4 pr-2", bare && "sr-only")}>
        <h2 id={id} className="min-w-0 flex-1 truncate text-base font-semibold">{title}</h2>
        {actions}
        {bare ? null : <IconButton icon={X} label="Fechar" onClick={onClose} />}
      </div>
      <div className={cn("min-h-0 flex-1 overflow-y-auto", !bare && variant !== "task" && "p-4")}>{children}</div>
      {footer ? <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-line p-3">{footer}</div> : null}
    </dialog>
  );
}
