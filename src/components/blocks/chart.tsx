"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";
import { nf } from "@/lib/example";

export interface Serie { name: string; values: number[] }
const COLORS = ["var(--s1)", "var(--s2)", "var(--s3)"];

/** Gráfico de linha ou barras, com dica ao passar o mouse ou usar as setas, e tabela alternativa. */
export function Chart({ title, labels, series, type = "line", format = nf, height = 200, dashedFrom, todos }:
  { title: string; labels: string[]; series: Serie[]; type?: "line" | "bar"; format?: (n: number) => string; height?: number; dashedFrom?: number; /** Escreve todos os rótulos (poucas categorias, como faixas de idade). */ todos?: boolean }) {
  const [at, setAt] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const id = useId();
  const n = labels.length;
  const max = Math.max(1, ...series.flatMap((s) => s.values)) * 1.08;
  const min = type === "line" ? Math.min(0, ...series.flatMap((s) => s.values)) * 1.08 : 0; // saldo pode ficar negativo
  const W = 600, H = height, L = 4, B = 4;
  const x = (i: number) => (type === "bar" ? L + ((W - L * 2) / n) * (i + 0.5) : L + ((W - L * 2) * i) / Math.max(1, n - 1));
  const y = (v: number) => H - B - ((v - min) / (max - min)) * (H - B - 8);
  const step = (W - L * 2) / n;
  const bar = Math.max(2, Math.min(24, step / series.length - 3));
  const onKey = (e: KeyboardEvent) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    setAt((a) => Math.min(n - 1, Math.max(0, (a ?? (d > 0 ? -1 : n)) + d)));
  };
  return (
    <figure className="min-w-0">
      <figcaption className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="sr-only" id={id}>{title}</span>
        {series.length > 1 ? series.map((s, i) => <span key={s.name} className="flex items-center gap-1.5 text-xs text-muted"><span aria-hidden className="size-2 rounded-full" style={{ background: COLORS[i] }} />{s.name}</span>) : <span className="text-xs text-muted">{series[0]?.name}</span>}
        <button type="button" onClick={() => setTable((v) => !v)} className="ml-auto min-h-6 text-xs text-link hover:underline">{table ? "Ver gráfico" : "Ver tabela"}</button>
      </figcaption>
      {table ? (
        <div className="max-h-56 overflow-auto rounded-lg border border-line">
          <table className="w-full text-xs tabular-nums"><thead><tr className="bg-subtle text-left"><th className="px-2 py-1 font-medium">Período</th>{series.map((s) => <th key={s.name} className="px-2 py-1 text-right font-medium">{s.name}</th>)}</tr></thead>
            <tbody>{labels.map((l, i) => <tr key={i} className="border-t border-line"><td className="px-2 py-1">{l}</td>{series.map((s) => <td key={s.name} className="px-2 py-1 text-right">{format(s.values[i])}</td>)}</tr>)}</tbody></table>
        </div>
      ) : (
        <div className="relative">
          <div className="pointer-events-none absolute left-0 top-0 text-xs tabular-nums text-faint">{format(max / 1.08)}</div>
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-labelledby={id} tabIndex={0} onKeyDown={onKey} onBlur={() => setAt(null)}
            onPointerLeave={() => setAt(null)} onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); const px = (e.clientX - r.left) / r.width; setAt(Math.min(n - 1, Math.max(0, type === "bar" ? Math.floor(px * n) : Math.round(px * (n - 1))))); }}
            className="block w-full touch-pan-y" style={{ height }}>
            {[0.25, 0.5, 0.75, 1].map((g) => <line key={g} x1={0} x2={W} y1={y((max / 1.08) * g)} y2={y((max / 1.08) * g)} stroke="var(--line)" vectorEffect="non-scaling-stroke" />)}
            <line x1={0} x2={W} y1={y(0)} y2={y(0)} stroke="var(--line-strong)" vectorEffect="non-scaling-stroke" />
            {at !== null ? (type === "bar" ? <rect x={x(at) - step / 2} y={0} width={step} height={H - B} fill="var(--hover)" /> : <line x1={x(at)} x2={x(at)} y1={0} y2={H - B} stroke="var(--line-strong)" vectorEffect="non-scaling-stroke" />) : null}
            {series.map((s, k) => type === "bar" ? (
              <g key={s.name} fill={COLORS[k]}>{s.values.map((v, i) => {
                const bx = x(i) - (series.length * (bar + 2)) / 2 + k * (bar + 2), top = y(v), r = Math.min(4, bar / 2, H - B - top);
                return <path key={i} d={`M${bx} ${H - B}V${top + r}q0 ${-r} ${r} ${-r}H${bx + bar - r}q${r} 0 ${r} ${r}V${H - B}z`} />;
              })}</g>
            ) : (
              <g key={s.name} fill="none" stroke={COLORS[k]} strokeWidth={2} strokeLinejoin="round">
                <polyline points={s.values.slice(0, dashedFrom ?? n).map((v, i) => `${x(i)},${y(v)}`).join(" ")} vectorEffect="non-scaling-stroke" />
                {dashedFrom !== undefined ? <polyline strokeDasharray="5 5" points={s.values.slice(dashedFrom - 1).map((v, i) => `${x(i + dashedFrom - 1)},${y(v)}`).join(" ")} vectorEffect="non-scaling-stroke" /> : null}
              </g>
            ))}
          </svg>
          {at !== null ? (
            <div role="status" className={cn("pointer-events-none absolute top-1 z-10 min-w-32 rounded-lg border border-line bg-raised px-2 py-1.5 text-xs shadow-pop")} style={x(at) > W / 2 ? { right: `${100 - (x(at) / W) * 100 + 2}%` } : { left: `${(x(at) / W) * 100 + 2}%` }}>
              <p className="font-semibold">{labels[at]}{dashedFrom !== undefined && at >= dashedFrom ? " (projeção)" : ""}</p>
              {series.map((s, i) => <p key={s.name} className="flex items-center gap-1.5 tabular-nums"><span aria-hidden className="size-2 rounded-full" style={{ background: COLORS[i] }} /><span className="text-muted">{s.name}</span><span className="ml-auto pl-2 font-medium">{format(s.values[at])}</span></p>)}
            </div>
          ) : null}
          {todos ? <div aria-hidden className="mt-1 flex text-xs text-faint">{labels.map((l, i) => <span key={i} className="min-w-0 flex-1 truncate text-center">{l}</span>)}</div>
          : <div aria-hidden className="mt-1 flex justify-between text-xs text-faint">{[0, Math.floor((n - 1) / 2), n - 1].filter((v, i, a) => a.indexOf(v) === i).map((i) => <span key={i}>{labels[i]}</span>)}</div>}
        </div>
      )}
    </figure>
  );
}

/** Barras horizontais com o valor escrito. */
export function HBars({ rows, format = nf }: { rows: { label: string; value: number; color?: string; note?: string }[]; format?: (n: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="flex flex-col gap-2">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="flex items-baseline gap-2"><span className="min-w-0 flex-1 truncate">{r.label}</span>{r.note ? <span className="text-xs text-faint">{r.note}</span> : null}<span className="font-medium tabular-nums">{format(r.value)}</span></div>
          <div aria-hidden className="mt-0.5 h-2 rounded-full bg-subtle"><div className="h-full rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: r.color ?? "var(--s1)" }} /></div>
        </li>
      ))}
    </ul>
  );
}
