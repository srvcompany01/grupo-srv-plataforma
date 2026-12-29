"use client";

import { Check, type LucideIcon } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface TriggerProps { "aria-expanded": boolean; "aria-haspopup": "menu" | "dialog"; "aria-controls"?: string; onClick: () => void }

/** Caixa flutuante ligada a um botão. Fecha com Esc ou clique fora e devolve o foco. */
export function Popover({ trigger, children, label, align = "start", role = "dialog", className, full }:
  { trigger: (p: TriggerProps) => ReactNode; children: (close: () => void) => ReactNode; label: string; align?: "start" | "end"; role?: "menu" | "dialog"; className?: string; full?: boolean }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();

  const close = () => {
    setOpen(false);
    root.current?.querySelector<HTMLElement>("[aria-haspopup]")?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    panel.current?.querySelector<HTMLElement>('[aria-checked="true"], [role^="menuitem"], input, button')?.focus();
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (!open) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); return; }
    if (role !== "menu") return;
    if (e.key === "Tab") { setOpen(false); return; }
    const items = Array.from(panel.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? []);
    const at = items.indexOf(document.activeElement as HTMLElement);
    const next = e.key === "ArrowDown" ? at + 1 : e.key === "ArrowUp" ? at - 1 : e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : null;
    if (next === null) return;
    e.preventDefault();
    items[(next + items.length) % items.length]?.focus();
  };

  return (
    <div ref={root} className={cn("relative", full && "w-full")} onKeyDown={onKeyDown}>
      {trigger({ "aria-expanded": open, "aria-haspopup": role, "aria-controls": open ? id : undefined, onClick: () => setOpen((o) => !o) })}
      {open ? (
        <div ref={panel} id={id} role={role} aria-label={label}
          className={cn("absolute top-full z-40 mt-1 min-w-56 max-w-[calc(100vw-1rem)] rounded-xl border border-line bg-raised p-1.5 shadow-pop max-md:fixed max-md:inset-x-2 max-md:top-auto max-md:bottom-2 max-md:max-h-[70vh] max-md:overflow-y-auto", align === "end" ? "right-0" : "left-0", className)}>
          {children(close)}
        </div>
      ) : null}
    </div>
  );
}

export function MenuItem({ icon: Icon, children, onSelect, checked, hint, leading }:
  { icon?: LucideIcon; children: ReactNode; onSelect: () => void; checked?: boolean; hint?: ReactNode; leading?: ReactNode }) {
  return (
    <button type="button" role={checked === undefined ? "menuitem" : "menuitemradio"} aria-checked={checked} onClick={onSelect}
      className={cn("flex min-h-8 w-full items-center gap-2 rounded-lg px-2 text-left hover:bg-hover focus-visible:-outline-offset-2 max-md:min-h-11", checked && "bg-tint text-tint-ink hover:bg-tint")}>
      {Icon ? <Icon size={15} aria-hidden className="shrink-0 text-muted" /> : null}
      {leading}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {hint ? <span className="shrink-0 text-xs text-faint">{hint}</span> : null}
      {checked ? <Check size={14} aria-hidden className="shrink-0" /> : null}
    </button>
  );
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return <div role="presentation" className="px-2 pb-1 pt-2 text-xs font-medium text-faint">{children}</div>;
}
export function MenuSeparator() {
  return <div role="separator" className="my-1 h-px bg-line" />;
}
