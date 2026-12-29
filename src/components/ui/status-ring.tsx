"use client";

import { useId } from "react";
import { useApp } from "@/components/shell/app-context";
import { corDeTraco, estiloPreenchido } from "@/dominio/aparencia";
import { cn } from "@/lib/cn";
import type { StatusDef } from "@/lib/lists";

/** Rodinha do status: tracejada no início, enche a cada etapa e fecha com o visto. */
export function StatusRing({ status, size = 16, inverse, list, conjunto }: { status: string; size?: number; inverse?: boolean; list?: string;
  /** Conjunto ainda não aplicado (rascunho em "Editar status"). */
  conjunto?: StatusDef[] }) {
  const daLista = useApp().statusesOf(list, status);
  const statuses = conjunto ?? daLista;
  const id = useId();
  const at = Math.max(0, statuses.findIndex((s) => s.id === status));
  const def = statuses[at];
  const share = at / Math.max(1, statuses.length - 1);
  // Sobre um fundo preenchido, a rodinha usa a cor do texto dele. No degradê solto, o desenho leva as duas cores.
  const degrade = !inverse && def?.aparencia?.efeito === "degrade" && def.cor && def.aparencia.cor2 ? [def.cor, def.aparencia.cor2] : null;
  const color = inverse ? (def?.cor ? estiloPreenchido(def.cor, def.aparencia).color : "#ffffff") : def?.cor ? corDeTraco(def.cor) : `var(--ic-${def?.color ?? "gray"})`;
  const paint = degrade ? `url(#${id})` : "currentColor";
  const angle = share * 2 * Math.PI;
  const slice = `M8 8 V3.6 A4.4 4.4 0 ${share > 0.5 ? 1 : 0} 1 ${8 + 4.4 * Math.sin(angle)} ${8 - 4.4 * Math.cos(angle)} Z`;
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden className="shrink-0" data-fill={Math.round(share * 100)} style={{ color }} opacity={!inverse && def?.aparencia?.efeito === "vidro" ? 0.7 : undefined}>
      {degrade ? <defs><linearGradient id={id} x1="0" y1="0" x2="16" y2="16" gradientUnits="userSpaceOnUse"><stop offset="0" style={{ stopColor: corDeTraco(degrade[0]) }} /><stop offset="1" style={{ stopColor: corDeTraco(degrade[1]) }} /></linearGradient></defs> : null}
      {at === 0 ? <circle cx="8" cy="8" r="6.5" fill="none" stroke={paint} strokeWidth="1.7" strokeDasharray="2.6 2.1" />
        : share === 1 ? <><circle cx="8" cy="8" r="7.4" fill={paint} /><path d="M4.7 8.3 7 10.5 11.4 5.9" fill="none" stroke={!inverse ? "var(--surface)" : color === "#ffffff" ? "#1c1d22" : "#ffffff"} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></>
          : <><circle cx="8" cy="8" r="6.6" fill="none" stroke={paint} strokeWidth="1.7" /><path d={slice} fill={paint} /></>}
    </svg>
  );
}

/** A rodinha como botão: clique para trocar o status. */
export function StatusPicker({ status, label, onChange, className, list }: { status: string; label: string; onChange: (id: string) => void; className?: string; list?: string }) {
  const statuses = useApp().statusesOf(list, status);
  return (
    <span className={cn("relative inline-flex size-6 shrink-0 items-center justify-center rounded-md hover:bg-hover has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-action max-md:size-9", className)}>
      <StatusRing status={status} list={list} />
      <select aria-label={label} title={statuses.find((s) => s.id === status)?.name} value={status} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer appearance-none opacity-0">
        {statuses.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
    </span>
  );
}
