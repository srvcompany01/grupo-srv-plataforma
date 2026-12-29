"use client";

import { Check, ChevronDown, Minus, Search } from "lucide-react";
import { useEffect, useId, useRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

const control = "w-full rounded-lg border border-line-strong bg-surface text-ink placeholder:text-faint disabled:opacity-55 max-md:text-[16px] aria-invalid:border-bad";

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: (props: { id: string; "aria-describedby"?: string; "aria-invalid"?: boolean }) => ReactNode }) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-xs font-medium text-muted">{label}</label>
      {children({ id, "aria-describedby": note ? `${id}-note` : undefined, "aria-invalid": error ? true : undefined })}
      {note ? <p id={`${id}-note`} className={cn("text-xs", error ? "text-bad" : "text-faint")}>{note}</p> : null}
    </div>
  );
}

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...rest} className={cn(control, "h-8 px-2.5 max-md:h-10", className)} />;
}

export function SearchInput({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <span className={cn("relative block", className)}>
      <Search size={14} aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" />
      <input type="search" {...rest} className={cn(control, "h-8 pl-8 pr-2.5 max-md:h-10")} />
    </span>
  );
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...rest} className={cn(control, "min-h-20 px-2.5 py-2", className)} />;
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="relative block">
      <select {...rest} className={cn(control, "h-8 appearance-none pl-2.5 pr-8 max-md:h-10", className)}>{children}</select>
      <ChevronDown size={14} aria-hidden className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-faint" />
    </span>
  );
}

export function Checkbox({ checked, indeterminate, onChange, label, hideLabel }: { checked: boolean; indeterminate?: boolean; onChange: (v: boolean) => void; label: string; hideLabel?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (ref.current) ref.current.indeterminate = !!indeterminate; }, [indeterminate]);
  const on = checked || indeterminate;
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 max-md:min-h-10">
      <span className="relative inline-flex size-4 shrink-0">
        <input ref={ref} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className={cn("peer size-4 cursor-pointer appearance-none rounded border", on ? "border-action bg-action" : "border-line-strong bg-surface")} />
        {indeterminate ? <Minus size={12} strokeWidth={3} aria-hidden className="pointer-events-none absolute left-0.5 top-0.5 text-white" />
          : checked ? <Check size={12} strokeWidth={3} aria-hidden className="pointer-events-none absolute left-0.5 top-0.5 text-white" /> : null}
      </span>
      <span className={hideLabel ? "sr-only" : ""}>{label}</span>
    </label>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" data-novo="" aria-checked={checked} onClick={() => onChange(!checked)} className="inline-flex min-w-0 items-center gap-2 text-left max-md:min-h-10">
      <span aria-hidden className={cn("flex h-5 w-9 shrink-0 items-center rounded-full p-0.5", checked ? "bg-action" : "bg-line-strong")}>
        <span className={cn("size-4 rounded-full bg-white transition-transform", checked && "translate-x-4")} />
      </span>
      {label}
    </button>
  );
}
