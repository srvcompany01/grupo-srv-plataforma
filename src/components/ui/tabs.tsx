"use client";

import type { KeyboardEvent, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { IconTile, type TileColor } from "./icon-tile";

export interface TabItem { id: string; name: string; icon?: LucideIcon; count?: number; color?: TileColor; mark?: ReactNode }

function move(e: KeyboardEvent<HTMLElement>, items: TabItem[], value: string, onChange: (id: string) => void) {
  const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
  if (!step) return;
  e.preventDefault();
  const next = (items.findIndex((i) => i.id === value) + step + items.length) % items.length;
  onChange(items[next].id);
  e.currentTarget.querySelectorAll<HTMLElement>("button")[next]?.focus();
}

export function Tabs({ items, value, onChange, label, bare }: { items: TabItem[]; value: string; onChange: (id: string) => void; label: string; bare?: boolean }) {
  return (
    <div role="tablist" aria-label={label} onKeyDown={(e) => move(e, items, value, onChange)} className={cn("flex gap-1 overflow-x-auto", !bare && "border-b border-line")}>
      {items.map(({ id, name, icon: Icon, count, color, mark }) => (
        <button key={id} type="button" role="tab" aria-selected={value === id} tabIndex={value === id ? 0 : -1} onClick={() => onChange(id)}
          className={cn("flex h-9 shrink-0 items-center gap-1.5 border-b-2 px-2.5 font-medium focus-visible:-outline-offset-2", value === id ? "border-action text-ink" : "border-transparent text-muted hover:text-ink")}>
          {Icon ? (color ? <IconTile icon={Icon} color={color} size={18} desenho={10} /> : <Icon size={15} aria-hidden />) : null}{name}{mark}
          {count !== undefined ? <span className="rounded bg-subtle px-1 text-xs text-muted">{count}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function Segmented({ items, value, onChange, label }: { items: TabItem[]; value: string; onChange: (id: string) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex max-w-full overflow-x-auto rounded-lg bg-subtle p-0.5">
      {items.map((i) => (
        <button key={i.id} type="button" aria-pressed={value === i.id} onClick={() => onChange(i.id)}
          className={cn("flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium max-md:min-h-9", value === i.id ? "bg-surface text-ink ring-1 ring-line" : "text-muted hover:text-ink")}>
          {i.mark}{i.name}
        </button>
      ))}
    </div>
  );
}
