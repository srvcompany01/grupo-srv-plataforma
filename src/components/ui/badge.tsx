import { Flag } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { useApp } from "@/components/shell/app-context";
import { useStored } from "@/lib/store";
import { ME, myProfile } from "@/lib/profile";
import { StatusRing } from "./status-ring";
import { CLIENTS, type PriorityId, type StatusId } from "@/lib/example";
import { estiloPreenchido, estiloSuave, fundoSimples } from "@/dominio/aparencia";
import { aparenciaDe } from "@/lib/aparencia";

type Tone = "neutral" | "ok" | "warn" | "bad" | "info" | "tint";
const tones: Record<Tone, string> = {
  neutral: "bg-subtle text-muted", ok: "bg-ok-bg text-ok", warn: "bg-warn-bg text-warn",
  bad: "bg-bad-bg text-bad", info: "bg-info-bg text-info", tint: "bg-tint text-tint-ink",
};

export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cn("inline-flex h-5 items-center gap-1 whitespace-nowrap rounded-md px-1.5 text-xs font-medium", tones[tone], className)}>{children}</span>;
}

export function StatusPill({ status, list }: { status: StatusId; list?: string }) {
  const statuses = useApp().statusesOf(list, status);
  const def = statuses.find((s) => s.id === status) ?? statuses[0];
  return (
    <span className="inline-flex h-5 items-center gap-1 whitespace-nowrap rounded-md px-1.5 text-xs font-medium text-ink" style={estiloSuave(def.cor ?? `var(--ic-${def.color})`, def.aparencia)}>
      <StatusRing status={def.id} size={12} list={list} inverse={def.aparencia?.efeito === "degrade"} />{def.name}
    </span>
  );
}

const PRIORITY: Record<PriorityId, { name: string; className: string }> = {
  urgente: { name: "Urgente", className: "text-bad" }, alta: { name: "Alta", className: "text-warn" },
  normal: { name: "Normal", className: "text-info" }, baixa: { name: "Baixa", className: "text-faint" },
};

export function Priority({ level }: { level: PriorityId }) {
  return <span className="inline-flex items-center gap-1 text-xs text-muted"><Flag size={13} aria-hidden className={PRIORITY[level].className} />{PRIORITY[level].name}</span>;
}

export function ClientDot({ id }: { id: string }) {
  const c = CLIENTS.find((x) => x.id === id);
  return <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: c ? fundoSimples(c.color, aparenciaDe(`cliente:${id}`)) : "var(--action)" }} />;
}

export function ClientTag({ id }: { id: string }) {
  const c = CLIENTS.find((x) => x.id === id);
  if (!c) return null;
  return <span className="inline-flex h-5 items-center whitespace-nowrap rounded-full px-2 text-xs font-medium" style={estiloPreenchido(c.color, aparenciaDe(`cliente:${id}`))}>{c.name}</span>;
}

export function Avatar({ name, size = 24, online }: { name: string; size?: number; online?: boolean }) {
  const [me] = useStored("meuPerfil", myProfile);
  const photo = name === ME ? me.photo : "";
  const initials = name.split(" ").map((p) => p[0]).slice(0, 2).join("");
  return (
    <span role="img" aria-label={online === undefined ? name : `${name}, ${online ? "ativo" : "ausente"}`} title={name}
      className="relative inline-flex shrink-0 items-center justify-center rounded-full bg-tint font-semibold text-tint-ink"
      style={{ width: size, height: size, fontSize: Math.max(10, size * 0.4) }}>
      {photo ? <img src={photo} alt="" className="size-full rounded-full object-cover" /> : initials}
      {online === undefined ? null : <span aria-hidden className={cn("absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-surface", online ? "bg-ok" : "bg-line-strong")} />}
    </span>
  );
}

export function Progress({ value, label }: { value: number; label: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
      <div className="h-full rounded-full bg-action" style={{ width: `${value}%` }} />
    </div>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-line bg-subtle px-1 font-sans text-xs text-muted">{children}</kbd>;
}
