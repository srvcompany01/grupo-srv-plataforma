"use client";

import { ChevronLeft, ChevronRight, ChevronsUpDown, ArrowDown, ArrowUp, Heart, MessageCircle, Send, Bookmark, Upload, Bold, Italic, Heading2, List, ListOrdered, Link2, Quote, Image as ImageIcon, Plus, Pencil, Trash2, Download, File as FileIcon, Sparkles } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { LOGO } from "@/lib/logos";
import { LOGO_GOOGLE } from "@/lib/logos-google";
import { downloadFile, type FileRef } from "@/lib/files";
import { useStored } from "@/lib/store";
import { addDays, clientOf, dm, TODAY, type Post } from "@/lib/example";
import { Button, IconButton } from "../ui/button";
import { Checkbox, Field, Input, Select, Switch, Textarea } from "../ui/field";
import { Dialog } from "../ui/dialog";
import { Flutuante } from "../ui/flutuante";
import { EmptyState } from "../ui/states";
import { useApp } from "../shell/app-context";
import { ClientSelect } from "../shell/ClientSelect";

export const Toolbar = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cn("flex flex-wrap items-center gap-2", className)}>{children}</div>;
export const Grid = ({ children, min = "16rem" }: { children: ReactNode; min?: string }) => <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(min(${min}, 100%), 1fr))` }}>{children}</div>;

/* ---------- Tabela ---------- */
export interface Column<T> { id: string; name: ReactNode; render: (row: T) => ReactNode; sort?: (row: T) => string | number; align?: "right"; width?: string; label?: string }
export type Ordem = { id: string; dir: 1 | -1 } | null;
export interface Tree<T> {
  childrenOf: (row: T) => T[]; isOpen: (row: T) => boolean; toggle: (row: T) => void;
  leading: (row: T) => ReactNode; trailing?: (row: T, depth: number) => ReactNode;
  /** Antes do status (ex.: botão de subtarefa) e entre o status e o nome (ex.: renomear). */
  antes?: (row: T, depth: number) => ReactNode; depois?: (row: T, depth: number) => ReactNode;
}
export type Larguras = { valores: Record<string, number>; mudar: (id: string, px: number) => void };
/** Largura de partida, em pixels, quando a pessoa ainda não mexeu na coluna. */
const larguraPadrao = <T,>(c: Column<T>) => (c.width?.endsWith("rem") ? parseFloat(c.width) * 16 : c.id === "titulo" ? 500 : 176);
const limitar = (px: number) => Math.round(Math.min(800, Math.max(72, px)));

/** Cabeçalho: clique classifica; botão direito (ou a setinha) abre o menu da coluna; arrastar troca de lugar; a borda direita muda a largura. */
function Cabecalho<T>({ c, order, sortBy, menu, onReorder, larguras }: { c: Column<T>; order: Ordem; sortBy: (id: string) => void; menu?: (id: string, fechar: () => void) => ReactNode; onReorder?: (de: string, para: string) => void; larguras?: Larguras }) {
  const ref = useRef<HTMLDivElement>(null);
  const th = useRef<HTMLTableCellElement>(null);
  const puxando = useRef<{ x: number; largura: number } | null>(null);
  const [sobre, setSobre] = useState(false);
  const [aberto, setAberto] = useState(false);
  const nome = c.label ?? (typeof c.name === "string" ? c.name : c.id);
  const fechar = () => setAberto(false);
  return (
    <th ref={th} scope="col" data-coluna={c.id} style={!larguras && c.width ? { width: c.width } : undefined} aria-sort={order?.id === c.id ? (order.dir === 1 ? "ascending" : "descending") : undefined}
      onContextMenu={menu ? (e) => { e.preventDefault(); setAberto(true); } : undefined}
      draggable={onReorder ? true : undefined}
      onDragStart={onReorder ? (e) => { if (puxando.current) { e.preventDefault(); return; } e.dataTransfer.setData("text/coluna", c.id); e.dataTransfer.effectAllowed = "move"; } : undefined}
      onDragOver={onReorder ? (e) => { if (e.dataTransfer.types.includes("text/coluna")) { e.preventDefault(); setSobre(true); } } : undefined}
      onDragLeave={onReorder ? () => setSobre(false) : undefined}
      onDrop={onReorder ? (e) => { const de = e.dataTransfer.getData("text/coluna"); setSobre(false); if (!de) return; e.preventDefault(); if (de !== c.id) onReorder(de, c.id); } : undefined}
      className={cn("group/col h-9 px-3 font-medium", c.align && "text-right", onReorder && "cursor-grab", larguras && "relative", sobre && "bg-tint")}>
      <div ref={ref} className={cn("flex items-center gap-0.5", c.align && "justify-end", larguras && "overflow-hidden")}>
        {c.sort ? <button type="button" onClick={() => sortBy(c.id)} className="inline-flex items-center gap-1 whitespace-nowrap hover:text-ink">{c.name}{order?.id === c.id ? (order.dir === 1 ? <ArrowUp size={11} aria-hidden /> : <ArrowDown size={11} aria-hidden />) : null}</button> : c.name}
        {menu ? <IconButton icon={ChevronsUpDown} label={`Opções da coluna ${nome}`} size={12} aria-haspopup="menu" aria-expanded={aberto} onClick={() => setAberto(!aberto)} className={cn("size-6", !aberto && "md:opacity-0 md:focus-visible:opacity-100 md:group-hover/col:opacity-100")} /> : null}
      </div>
      {menu ? <Flutuante ancora={ref} aberto={aberto} fechar={fechar} label={`Coluna ${nome}`} role="menu">{aberto ? menu(c.id, fechar) : null}</Flutuante> : null}
      {larguras ? (
        <span role="separator" aria-orientation="vertical" aria-label={`Largura da coluna ${nome}`} aria-valuenow={larguras.valores[c.id] ?? larguraPadrao(c)} tabIndex={0}
          onPointerDown={(e) => { if (e.button !== 0) return; e.preventDefault(); e.stopPropagation(); puxando.current = { x: e.clientX, largura: th.current!.getBoundingClientRect().width }; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { if (puxando.current) larguras.mudar(c.id, limitar(puxando.current.largura + e.clientX - puxando.current.x)); }}
          onPointerUp={() => { puxando.current = null; }} onLostPointerCapture={() => { puxando.current = null; }}
          onKeyDown={(e) => { if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return; e.preventDefault(); larguras.mudar(c.id, limitar(th.current!.getBoundingClientRect().width + (e.key === "ArrowRight" ? 16 : -16))); }}
          className="absolute inset-y-0 right-0 w-2 cursor-col-resize touch-none select-none border-r border-transparent hover:border-action focus-visible:border-action group-hover/col:border-line-strong" />
      ) : null}
    </th>
  );
}

export function Table<T extends { id: string | number }>({ columns, rows, label, selected, onSelect, onOpen, empty, onAddColumn, tree, sort, onSort, columnMenu, onReorder, larguras, limpo, cabecalho }:
  { /** Sem caixa nem fundo. */ limpo?: boolean; /** Grupos de uma lista: um cabeçalho só ("so") e tabelas sem cabeçalho ("sem"). */ cabecalho?: "so" | "sem"; onReorder?: (de: string, para: string) => void; larguras?: Larguras; sort?: Ordem; onSort?: (s: Ordem) => void; columnMenu?: (id: string, fechar: () => void) => ReactNode; tree?: Tree<T>; onAddColumn?: () => void; columns: Column<T>[]; rows: T[]; label: string; selected?: (string | number)[]; onSelect?: (ids: (string | number)[]) => void; onOpen?: (row: T) => void; empty?: string }) {
  const [own, setOwn] = useState<Ordem>(null);
  const order = sort === undefined ? own : sort;
  const setOrder = onSort ?? setOwn;
  const sortBy = (id: string) => setOrder(order?.id === id ? { id, dir: order.dir === 1 ? -1 : 1 } : { id, dir: 1 });
  const col = columns.find((c) => c.id === order?.id);
  const list = col?.sort && order ? [...rows].sort((a, b) => (col.sort!(a) > col.sort!(b) ? order.dir : col.sort!(a) < col.sort!(b) ? -order.dir : 0)) : rows;
  const shown = list.flatMap((row) => [{ row, depth: 0 }, ...(tree?.isOpen(row) ? tree.childrenOf(row).map((r) => ({ row: r, depth: 1 })) : [])]);
  const all = rows.length > 0 && shown.every((r) => selected?.includes(r.row.id));
  // A coluna do nome leva a árvore e o clique que abre; ela pode estar em qualquer posição.
  const principal = columns.find((c) => c.id === "titulo")?.id ?? columns[0]?.id;
  // Com larguras fixas, todas as tabelas com as mesmas colunas (os grupos de uma lista) ficam alinhadas.
  const fixa = (c: Column<T>) => larguras?.valores[c.id] ?? (c.id === "titulo" ? undefined : larguraPadrao(c));
  const emColunas = !!larguras || !!limpo;
  const minima = emColunas ? columns.reduce((n, c) => n + (larguras?.valores[c.id] ?? larguraPadrao(c)), (onSelect ? 36 : 0) + (onAddColumn ? 40 : 0)) : 0;
  if (!rows.length) return <div className="rounded-xl border border-line bg-surface"><EmptyState title="Nada por aqui" text={empty ?? "Nenhum item para os filtros escolhidos."} /></div>;
  return (
    <div className={cn(!cabecalho && "overflow-x-auto", !limpo && "rounded-xl border border-line bg-surface")}>
      <table className={cn("w-full border-collapse text-left", emColunas ? "table-fixed" : "min-w-max")} style={emColunas ? { minWidth: minima } : undefined} aria-label={label}>
        {emColunas ? (
          <colgroup>
            {onSelect ? <col style={{ width: 36 }} /> : null}
            {columns.map((c) => <col key={c.id} style={{ width: fixa(c) }} />)}
            {onAddColumn ? <col style={{ width: larguras?.valores.titulo ? undefined : 40 }} /> : null}
          </colgroup>
        ) : null}
        {cabecalho === "sem" ? null : <thead>
          <tr className="border-b border-line text-xs text-muted">
            {onSelect ? <th className="w-9 pl-3"><Checkbox label="Selecionar tudo" hideLabel checked={all} indeterminate={!all && !!selected?.length} onChange={(v) => onSelect(v ? shown.map((r) => r.row.id) : [])} /></th> : null}
            {columns.map((c) => <Cabecalho key={c.id} c={c} order={order} sortBy={sortBy} menu={columnMenu} onReorder={onReorder} larguras={larguras} />)}
            {onAddColumn ? <th className="w-10 pr-2 text-right"><IconButton icon={Plus} label="Adicionar campo" size={15} onClick={onAddColumn} className="size-7" /></th> : null}
          </tr>
        </thead>}
        <tbody>
          {cabecalho === "so" ? null : shown.map(({ row, depth }) => {
            const on = !!selected?.includes(row.id);
            const kids = tree && !depth ? tree.childrenOf(row).length : 0;
            const open = !!tree && !depth && tree.isOpen(row);
            return (
              <tr key={row.id} data-tarefa={tree ? row.id : undefined} aria-selected={selected ? on : undefined} data-depth={tree ? depth : undefined} className={cn("group border-b border-line hover:bg-hover", !limpo && "last:border-0", on && "bg-tint hover:bg-tint")}>
                {onSelect ? <td className={cn("pl-3", tree && !on && "md:opacity-0 md:focus-within:opacity-100 md:group-hover:opacity-100")}><Checkbox label="Selecionar linha" hideLabel checked={on} onChange={(v) => onSelect(v ? [...(selected ?? []), row.id] : (selected ?? []).filter((x) => x !== row.id))} /></td> : null}
                {columns.map((c) => (
                  <td key={c.id} className={cn("h-10 px-3 py-1", c.align && "text-right tabular-nums", emColunas && "overflow-hidden")}>
                    {c.id === principal && tree ? (
                      <span className={cn("flex items-center gap-1", depth > 0 && "pl-10")}>
                        {/* Coluna estreita: primeiro somem as marcas do fim; depois o nome ganha reticências. A linha não cresce. */}
                        <span className={cn("flex items-center gap-1", larguras && (tree.antes ? "min-w-[min(12rem,100%)]" : "min-w-[min(9rem,100%)]"))}>
                        {depth ? null : kids ? <button type="button" aria-expanded={open} aria-label={`${open ? "Recolher" : "Expandir"} subtarefas`} onClick={() => tree.toggle(row)} className="flex size-6 shrink-0 items-center justify-center rounded-md text-muted hover:bg-hover hover:text-ink max-md:size-9"><ChevronRight size={14} aria-hidden className={cn("fill-current", open && "rotate-90")} /></button> : <span aria-hidden className="size-6 shrink-0 max-md:size-9" />}
                        {tree.antes?.(row, depth)}
                        {tree.leading(row)}
                        {tree.depois?.(row, depth)}
                        <button type="button" onClick={() => onOpen?.(row)} title={larguras && c.sort ? String(c.sort(row)) : undefined} className={cn("ml-0.5 text-left hover:text-link hover:underline", larguras && "min-w-0 truncate", !depth && "font-medium")}>{c.render(row)}</button>
                        </span>
                        <span className={cn(larguras && "min-w-0 shrink-[5] overflow-hidden")}>{tree.trailing?.(row, depth)}</span>
                      </span>
                    ) : c.id === principal && onOpen ? <button type="button" onClick={() => onOpen(row)} className="text-left font-medium hover:text-link hover:underline">{c.render(row)}</button> : c.render(row)}
                  </td>
                ))}
                {onAddColumn ? <td /> : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- Quadro (kanban) ---------- */
export function Board<T extends { id: string }>({ columns, items, colOf, render, onMove, onAdd, marcado }:
  { marcado?: (t: T) => boolean; columns: { id: string; name: ReactNode; label: string; /** Recolhida: vira uma faixa estreita que abre ao clicar. */ abrir?: () => void }[]; items: T[]; colOf: (t: T) => string; render: (t: T) => ReactNode; onMove: (id: string, col: string) => void; onAdd?: (col: string) => void }) {
  const [over, setOver] = useState<string | null>(null);
  return (
    <div className="flex snap-x gap-3 overflow-x-auto pb-2">
      {columns.map((c) => {
        const list = items.filter((t) => colOf(t) === c.id);
        if (c.abrir) return (
          <section key={c.id} aria-label={c.label} className="flex w-11 shrink-0 snap-start flex-col items-center gap-2 rounded-xl bg-subtle py-2">
            <IconButton icon={ChevronRight} label={`Expandir ${c.label}`} size={14} onClick={c.abrir} className="!size-6" />
            <span className="text-xs text-faint">{list.length}</span>
            <h3 className="font-semibold [writing-mode:vertical-rl]">{c.label}</h3>
          </section>
        );
        return (
          <section key={c.id} aria-label={c.label} onDragOver={(e) => { e.preventDefault(); setOver(c.id); }} onDragLeave={() => setOver(null)}
            onDrop={(e) => { e.preventDefault(); setOver(null); onMove(e.dataTransfer.getData("text/plain"), c.id); }}
            className={cn("flex w-72 shrink-0 snap-start flex-col gap-2 rounded-xl bg-subtle p-2", over === c.id && "ring-2 ring-action")}>
            <header className="flex items-center gap-2 px-1"><h3 className="min-w-0 font-semibold">{c.name}</h3><span className="text-xs text-faint">{list.length}</span>
              {onAdd ? <IconButton icon={Plus} label={`Adicionar em ${c.label}`} onClick={() => onAdd(c.id)} className="ml-auto size-6" size={14} /> : null}</header>
            {list.map((t) => (
              <article key={t.id} data-tarefa={t.id} draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", t.id)} className={cn("rounded-lg border border-line bg-surface p-2.5", marcado?.(t) && "ring-2 ring-action")}>
                {render(t)}
                <label className="mt-2 flex items-center gap-1.5 border-t border-line pt-1.5 text-xs text-faint">Mover para
                  <select value={c.id} onChange={(e) => onMove(t.id, e.target.value)} className="min-w-0 flex-1 rounded bg-transparent py-0.5 text-muted max-md:min-h-9">{columns.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
                </label>
              </article>
            ))}
            {!list.length ? <p className="rounded-lg border border-dashed border-line-strong px-2 py-4 text-center text-xs text-faint">Arraste um cartão para cá</p> : null}
          </section>
        );
      })}
    </div>
  );
}

/* ---------- Calendário ---------- */
export interface CalItem { id: string | number; date: string; title: string; color?: string; detail?: string; onClick?: () => void }
const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
export const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const Chip = ({ it }: { it: CalItem }) => (
  <button type="button" onClick={it.onClick} title={it.title} className="flex w-full min-w-0 items-center gap-1 rounded bg-subtle px-1 py-0.5 text-left text-xs hover:bg-hover">
    <span aria-hidden className="size-1.5 shrink-0 rounded-full" style={{ background: it.color ?? "var(--action)" }} /><span className="min-w-0 truncate">{it.title}{it.detail ? <span className="block truncate text-faint">{it.detail}</span> : null}</span>
  </button>
);

export function Calendar({ items, mode = "month" }: { items: CalItem[]; mode?: "day" | "week" | "month" }) {
  const [cursor, setCursor] = useState(TODAY);
  const d = new Date(cursor + "T00:00:00Z");
  const month = d.getUTCMonth(), year = d.getUTCFullYear();
  const move = (s: number) => setCursor(mode === "month" ? new Date(Date.UTC(year, month + s, 1)).toISOString().slice(0, 10) : addDays(cursor, s * (mode === "week" ? 7 : 1)));
  const first = `${cursor.slice(0, 8)}01`;
  const start = mode === "month" ? addDays(first, -new Date(first + "T00:00:00Z").getUTCDay()) : mode === "week" ? addDays(cursor, -d.getUTCDay()) : cursor;
  const count = mode === "month" ? 42 : mode === "week" ? 7 : 1;
  const days = Array.from({ length: count }, (_, i) => addDays(start, i));
  const of = (day: string) => items.filter((i) => i.date === day);
  return (
    <div className="rounded-xl border border-line bg-surface">
      <div className="flex items-center gap-1 border-b border-line p-2">
        <IconButton icon={ChevronLeft} label="Anterior" onClick={() => move(-1)} />
        <IconButton icon={ChevronRight} label="Próximo" onClick={() => move(1)} />
        <Button size="sm" onClick={() => setCursor(TODAY)}>Hoje</Button>
        <h3 className="ml-1 font-semibold">{mode === "day" ? `${dm(cursor)}/${year}` : mode === "week" ? `${dm(days[0])} a ${dm(days[6])}` : `${MONTHS[month]} de ${year}`}</h3>
      </div>
      {mode === "day" ? (
        <ul className="divide-y divide-line">
          {[...new Set([...Array.from({ length: 12 }, (_, i) => i + 8), ...of(cursor).map((i) => Number(String(i.title).match(/^(\d\d):/)?.[1] ?? 8))])].sort((a, b) => a - b).map((n) => `${String(n).padStart(2, "0")}:00`).map((h) => (
            <li key={h} className="flex min-h-11 gap-3 px-3 py-1.5"><span className="w-10 shrink-0 text-xs tabular-nums text-faint">{h}</span><div className="flex min-w-0 flex-1 flex-col gap-1">{of(cursor).filter((i) => (String(i.title).match(/^(\d\d):/)?.[1] ?? "08") === h.slice(0, 2)).map((i) => <Chip key={i.id} it={i} />)}</div></li>
          ))}
        </ul>
      ) : (
        <>
          <div className="grid grid-cols-7 border-b border-line text-xs text-faint max-md:hidden">{WEEKDAYS.map((w) => <div key={w} className="px-2 py-1">{w}</div>)}</div>
          <div className="grid grid-cols-7 max-md:grid-cols-1">
            {days.map((day) => (
              <div key={day} className={cn("min-w-0 border-b border-r border-line p-1 [&:nth-child(7n)]:border-r-0", mode === "week" ? "min-h-40" : "min-h-24", mode === "month" && day.slice(5, 7) !== cursor.slice(5, 7) && "bg-bg max-md:hidden", !of(day).length && day !== TODAY && "max-md:hidden")}>
                <span className={cn("inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs tabular-nums", day === TODAY ? "bg-action font-semibold text-white" : "text-muted")}><span className="md:hidden">{dm(day)}</span><span className="max-md:hidden">{Number(day.slice(8))}</span></span>
                <div className="mt-0.5 flex flex-col gap-0.5">{of(day).slice(0, mode === "week" ? 8 : 3).map((i) => <Chip key={i.id} it={i} />)}{of(day).length > (mode === "week" ? 8 : 3) ? <span className="px-1 text-xs text-faint">+{of(day).length - (mode === "week" ? 8 : 3)}</span> : null}</div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* ---------- Redes ---------- */
const NET: Record<string, [string, string]> = {
  Instagram: ["ig", "linear-gradient(45deg,#F58529,#DD2A7B 45%,#8134AF 75%,#515BD4)"], Facebook: ["fb", "#0866FF"], LinkedIn: ["li", "#0A66C2"], TikTok: ["tt", "#000"],
  X: ["x", "#000"], Threads: ["th", "#000"], YouTube: ["yt", "#c00"], Pinterest: ["pt", "#BD081C"], Kwai: ["kw", "#FF4906"],
};
export function NetLogo({ name, size = 28 }: { name: string; size?: number }) {
  const google = name === "Google" ? LOGO_GOOGLE.Google : name === "Google Ads" ? LOGO_GOOGLE["Google Ads"] : null;
  if (google) return (
    <span aria-hidden className="inline-flex shrink-0 items-center justify-center rounded-lg bg-white ring-1 ring-line" style={{ width: size, height: size }}>
      <svg width={size * 0.66} height={size * 0.66} viewBox={google.vb} dangerouslySetInnerHTML={{ __html: google.corpo }} />
    </span>
  );
  const [key, bg] = NET[name] ?? ["", name === "Blog" ? "#5a1136" : "#1a5fc4"];
  return (
    <span aria-hidden className="inline-flex shrink-0 items-center justify-center rounded-lg font-bold text-white" style={{ width: size, height: size, background: bg, fontSize: size * 0.45 }}>
      {LOGO[key] ? <svg width={size * 0.6} height={size * 0.6} viewBox={LOGO[key].vb} fill="#fff"><path d={LOGO[key].d} /></svg> : name[0]}
    </span>
  );
}

/* ---------- A peça do post: o que foi enviado, ou a capa com o título ---------- */
export function PostArt({ media, title, color }: { media?: FileRef[]; title: string; color?: string }) {
  const [at, setAt] = useState(0);
  const m = media?.[Math.min(at, (media?.length ?? 1) - 1)];
  return (
    <div className="relative">
      {m?.url ? (m.type?.startsWith("video") ? <video src={m.url} controls className="aspect-square w-full bg-black object-contain" /> : <img src={m.url} alt={title} className="aspect-square w-full object-cover" />)
        : <div className="flex aspect-square items-end p-4 text-white" style={{ background: `linear-gradient(150deg, ${color ?? "#d9246d"}, #1c1d22 120%)` }}><p className="text-xl font-semibold leading-tight">{title}</p></div>}
      {media && media.length > 1 ? <div className="absolute right-2 top-2 flex gap-1">{media.map((x, i) => <button key={x.name + i} type="button" aria-label={`Peça ${i + 1}`} aria-pressed={i === at} onClick={() => setAt(i)} className="size-6 rounded-full bg-black/60 text-xs text-white aria-pressed:bg-action">{i + 1}</button>)}</div> : null}
    </div>
  );
}

/* ---------- Prévia de post ---------- */
export function PostPreview({ client, post, title }: { client: string; post: Post; title: string }) {
  const c = clientOf(client);
  return (
    <figure className="mx-auto w-full max-w-xs overflow-hidden rounded-xl border border-line bg-surface">
      <figcaption className="flex items-center gap-2 px-2.5 py-2"><NetLogo name={post.network} size={24} /><span className="min-w-0 flex-1 truncate font-semibold">{c?.name}</span><span className="text-xs text-faint">{post.format}</span></figcaption>
      <PostArt media={post.media} title={title} color={c?.color} />
      <div aria-hidden className="flex gap-3 px-2.5 pt-2 text-muted"><Heart size={18} /><MessageCircle size={18} /><Send size={18} /><Bookmark size={18} className="ml-auto" /></div>
      <div className="px-2.5 pb-3 pt-1.5"><p>{post.caption}</p><p className="mt-1 text-link">{post.hashtags}</p><p className="mt-1 text-xs text-faint">Previsto para {dm(post.date)} às {post.time}</p></div>
    </figure>
  );
}

/* ---------- Envio de arquivos (só mostra o que foi escolhido) ---------- */
export function FileDrop({ label, accept, onFiles }: { label: string; accept?: string; onFiles: (f: FileRef[]) => void }) {
  const [over, setOver] = useState(false);
  const take = (list: FileList | null) => { if (list?.length) onFiles(Array.from(list).map((f) => ({ name: f.name, size: f.size > 1e6 ? `${(f.size / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(f.size / 1e3))} KB`, url: URL.createObjectURL(f), type: f.type }))); };
  return (
    <label onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files); }}
      className={cn("flex cursor-pointer flex-col items-center gap-1 rounded-xl border border-dashed border-line-strong px-4 py-5 text-center text-muted hover:bg-hover focus-within:outline-2 focus-within:outline-action", over && "border-action bg-tint")}>
      <Upload size={18} aria-hidden /><span className="font-medium text-ink">{label}</span><span className="text-xs">Arraste para cá ou clique para escolher</span>
      <input type="file" multiple accept={accept} className="sr-only" onChange={(e) => { take(e.target.files); e.target.value = ""; }} />
    </label>
  );
}

/* ---------- Editor de texto ---------- */
export function RichEditor({ html, onChange, label }: { html: string; onChange?: (html: string) => void; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (ref.current && ref.current.innerHTML !== html) ref.current.innerHTML = html; }, [html]);
  const [ask, setAsk] = useState<"" | "link" | "imagem">("");
  const [url, setUrl] = useState("https://");
  const range = useRef<Range | null>(null);
  const keep = () => { const sel = window.getSelection(); range.current = sel && sel.rangeCount && ref.current?.contains(sel.anchorNode) ? sel.getRangeAt(0).cloneRange() : null; };
  const insert = (html: string) => {
    const el = ref.current!;
    const box = document.createElement("div"); box.innerHTML = html;
    const node = box.firstChild!;
    const r = range.current;
    if (r && !r.collapsed && node instanceof HTMLAnchorElement) { node.textContent = r.toString(); r.deleteContents(); r.insertNode(node); }
    else if (r) { r.collapse(false); r.insertNode(node); } else el.appendChild(node);
    onChange?.(el.innerHTML); setAsk("");
  };
  const cmd = (c: string, v?: string) => { ref.current?.focus(); document.execCommand(c, false, v); onChange?.(ref.current?.innerHTML ?? ""); };
  const tools = [
    { icon: Heading2, name: "Título", run: () => cmd("formatBlock", "h2") }, { icon: Bold, name: "Negrito", run: () => cmd("bold") }, { icon: Italic, name: "Itálico", run: () => cmd("italic") },
    { icon: List, name: "Lista", run: () => cmd("insertUnorderedList") }, { icon: ListOrdered, name: "Lista numerada", run: () => cmd("insertOrderedList") },
    { icon: Quote, name: "Citação", run: () => cmd("formatBlock", "blockquote") }, { icon: Link2, name: "Link", run: () => { keep(); setUrl("https://"); setAsk("link"); } }, { icon: ImageIcon, name: "Imagem", run: () => { keep(); setAsk("imagem"); } },
  ];
  return (
    <div className="rounded-xl border border-line bg-surface">
      <div role="toolbar" aria-label="Formatação" className="flex flex-wrap gap-0.5 border-b border-line p-1">{tools.map((t) => <IconButton key={t.name} icon={t.icon} label={t.name} onMouseDown={(e) => e.preventDefault()} onClick={t.run} />)}</div>
      <Dialog open={ask === "link"} onClose={() => setAsk("")} title="Inserir link" footer={<><Button onClick={() => setAsk("")}>Cancelar</Button><Button variant="primary" disabled={!/^https?:\/\/.+\..+/.test(url)} onClick={() => { const a = document.createElement("a"); a.href = url; a.textContent = url; insert(a.outerHTML); }}>Inserir</Button></>}>
        <Field label="Endereço do link">{(p) => <Input {...p} type="url" autoFocus value={url} onChange={(e) => setUrl(e.target.value)} />}</Field>
      </Dialog>
      <Dialog open={ask === "imagem"} onClose={() => setAsk("")} title="Inserir imagem">
        <FileDrop label="Enviar imagem" accept="image/*" onFiles={(f) => insert(`<img src="${f[0].url}" alt="${f[0].name.replace(/"/g, "")}" style="max-width:100%">`)} />
      </Dialog>
      <div ref={ref} contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label={label} onInput={(e) => onChange?.(e.currentTarget.innerHTML)}
        className="min-h-64 px-4 py-3 text-base leading-7 [&_a]:text-link [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-line-strong [&_blockquote]:pl-3 [&_h2]:mb-1 [&_h2]:mt-4 [&_h2]:text-lg [&_h2]:font-semibold [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-2 [&_ul]:list-disc [&_ul]:pl-5" />
    </div>
  );
}

/* ---------- Formulário em janela e cadastro genérico ---------- */
export interface FieldDef { key: string; label: string; type?: "text" | "textarea" | "select" | "switch" | "date" | "number" | "time" | "color"; options?: string[]; required?: boolean }
export type Rec = Record<string, string>;

export function FormDialog({ open, title, fields, initial, onClose, onSave, saveLabel = "Salvar" }:
  { open: boolean; title: string; fields: FieldDef[]; initial: Rec; onClose: () => void; onSave: (v: Rec) => void; saveLabel?: string }) {
  const [v, setV] = useState<Rec>(initial);
  const [tried, setTried] = useState(false);
  useEffect(() => { if (open) { setV(initial); setTried(false); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const value = (f: FieldDef) => v[f.key] ?? (f.type === "select" ? f.options?.[0] ?? "" : "");
  const submit = () => {
    if (fields.some((f) => f.required && !value(f).trim())) { setTried(true); return; }
    onSave(Object.fromEntries(fields.map((f) => [f.key, value(f)]))); onClose();
  };
  return (
    <Dialog open={open} onClose={onClose} title={title} footer={<><Button onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={submit}>{saveLabel}</Button></>}>
      <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="flex flex-col gap-3">
        {fields.map((f) => f.type === "switch" ? <Switch key={f.key} label={f.label} checked={value(f) === "Sim"} onChange={(on) => setV({ ...v, [f.key]: on ? "Sim" : "Não" })} /> : (
          <Field key={f.key} label={f.label + (f.required ? " (obrigatório)" : "")} error={tried && f.required && !value(f).trim() ? "Preencha este campo." : undefined}>
            {(p) => f.type === "select" ? <Select {...p} value={value(f)} onChange={(e) => setV({ ...v, [f.key]: e.target.value })}>{f.options?.map((o) => <option key={o}>{o}</option>)}</Select>
              : f.type === "textarea" ? <Textarea {...p} value={value(f)} onChange={(e) => setV({ ...v, [f.key]: e.target.value })} />
                : <Input {...p} type={f.type ?? "text"} value={value(f)} onChange={(e) => setV({ ...v, [f.key]: e.target.value })} />}
          </Field>
        ))}
        <button type="submit" className="sr-only" tabIndex={-1}>{saveLabel}</button>
      </form>
    </Dialog>
  );
}

export function Confirm({ open, title, text, action, onClose, onConfirm }: { open: boolean; title: string; text: string; action: string; onClose: () => void; onConfirm: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title={title} footer={<><Button onClick={onClose}>Cancelar</Button><Button variant="danger" onClick={() => { onConfirm(); onClose(); }}>{action}</Button></>}>
      <p>{text}</p>
    </Dialog>
  );
}

/** Lista com criar, editar e excluir, usada nas telas de configuração. */
export function Crud({ noun, fields, initial, extra, toolbar, store }: { noun: string; fields: FieldDef[]; initial: Rec[]; extra?: Column<Rec & { id: string }>[]; toolbar?: ReactNode; store?: string }) {
  const [rows, setRows] = useStored(`cadastro:${store ?? noun}`, () => initial.map((r, i) => ({ ...r, id: String(i) })));
  const [edit, setEdit] = useState<(Rec & { id: string }) | "new" | null>(null);
  const [drop, setDrop] = useState<(Rec & { id: string }) | null>(null);
  const [q, setQ] = useState("");
  const main = fields[0].key;
  const columns: Column<Rec & { id: string }>[] = [
    ...fields.filter((f) => f.type !== "textarea").map((f) => ({ id: f.key, name: f.label, render: (r: Rec) => r[f.key] || "—", sort: (r: Rec) => r[f.key] ?? "" })),
    ...(extra ?? []),
    { id: "acoes", name: "Ações", align: "right" as const, render: (r) => <span className="inline-flex gap-0.5"><IconButton icon={Pencil} label={`Editar ${r[main]}`} onClick={() => setEdit(r)} /><IconButton icon={Trash2} label={`Excluir ${r[main]}`} onClick={() => setDrop(r)} /></span> },
  ];
  return (
    <div className="flex flex-col gap-3">
      <Toolbar>
        <Input aria-label={`Buscar ${noun}`} type="search" placeholder={`Buscar ${noun}`} value={q} onChange={(e) => setQ(e.target.value)} className="!w-56 max-sm:!w-full" />
        {toolbar}
        <Button variant="primary" icon={Plus} className="ml-auto" onClick={() => setEdit("new")}>Adicionar {noun}</Button>
      </Toolbar>
      <Table label={noun} columns={columns} rows={rows.filter((r) => Object.values(r).join(" ").toLowerCase().includes(q.toLowerCase()))} onOpen={setEdit} />
      <FormDialog open={edit !== null} title={edit === "new" ? `Adicionar ${noun}` : `Editar ${noun}`} fields={fields} initial={edit && edit !== "new" ? edit : {}} onClose={() => setEdit(null)}
        onSave={(v) => setRows((list) => (edit && edit !== "new" ? list.map((r) => (r.id === edit.id ? { ...r, ...v } : r)) : [...list, { ...v, id: String(Date.now()) }]))} />
      <Confirm open={!!drop} title={`Excluir ${noun}`} text={`Excluir “${drop?.[main] ?? ""}”? Não dá para desfazer.`} action="Excluir" onClose={() => setDrop(null)} onConfirm={() => setRows((l) => l.filter((r) => r.id !== drop?.id))} />
    </div>
  );
}

/** Pede a escolha de um cliente pela caixa seletora quando a tela precisa de um só. */
export function NeedClient({ children }: { children: (id: string) => ReactNode }) {
  const { client } = useApp();
  if (client === "all") return (
    <div className="rounded-xl border border-line bg-surface"><EmptyState title="Escolha um cliente" text="Esta tela mostra um cliente por vez." action={<div className="w-64 text-left"><ClientSelect /></div>} /></div>
  );
  return <>{children(client)}</>;
}

export const Check = Checkbox;

/* ---------- Excluir sempre pergunta antes ---------- */
export function DeleteButton({ label, text, onConfirm, size, className, disabled }: { label: string; text?: string; onConfirm: () => void; size?: number; className?: string; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton icon={Trash2} label={label} size={size} className={className} disabled={disabled} onClick={() => setOpen(true)} />
      <Confirm open={open} title={label} text={text ?? `${label}? Não dá para desfazer.`} action="Excluir" onClose={() => setOpen(false)} onConfirm={onConfirm} />
    </>
  );
}
export function DeleteAction({ children, onConfirm, title, size, className, disabled }: { children: ReactNode; onConfirm: () => void; title?: string; size?: "sm" | "md"; className?: string; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const name = title ?? (typeof children === "string" ? children : "Excluir");
  return (
    <>
      <Button size={size} variant="danger" icon={Trash2} className={className} disabled={disabled} onClick={() => setOpen(true)}>{children}</Button>
      <Confirm open={open} title={name} text={`${name}? Não dá para desfazer.`} action="Excluir" onClose={() => setOpen(false)} onConfirm={onConfirm} />
    </>
  );
}

/* ---------- Ver e baixar arquivo ---------- */
export function FilePreview({ file, onClose }: { file: FileRef | null; onClose: () => void }) {
  return (
    <Dialog open={!!file} onClose={onClose} title={file?.name ?? "Arquivo"} variant="wide" footer={<><Button onClick={onClose}>Fechar</Button><Button variant="primary" icon={Download} onClick={() => file && downloadFile(file)}>Baixar</Button></>}>
      {file?.url && file.type?.startsWith("image") ? <img src={file.url} alt={file.name} className="mx-auto max-h-full max-w-full rounded-lg" />
        : file?.url && file.type?.startsWith("video") ? <video src={file.url} controls className="mx-auto max-h-full w-full rounded-lg" />
          : <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-line-strong bg-subtle py-16 text-muted"><FileIcon size={44} aria-hidden /><p>{file?.url ? "Este tipo de arquivo não tem prévia." : "Arquivo de exemplo, sem conteúdo."}</p><p className="text-xs">{file?.name}, {file?.size}</p></div>}
    </Dialog>
  );
}

/* ---------- Leitura da IA sobre um post (texto de exemplo montado dos números) ---------- */
export function AiAnalysis({ reach, engagement, format }: { reach: number; engagement: number; format: string }) {
  const [state, setState] = useState<"" | "lendo" | "pronta">("");
  useEffect(() => { if (state !== "lendo") return; const t = window.setTimeout(() => setState("pronta"), 900); return () => window.clearTimeout(t); }, [state]);
  if (!state) return <Button variant="primary" icon={Sparkles} className="self-start" onClick={() => setState("lendo")}>Analisar com a IA</Button>;
  if (state === "lendo") return <p role="status" className="text-muted">A IA está lendo os números…</p>;
  const good = engagement >= 6;
  return (
    <section aria-label="Análise da IA" className="rounded-xl border border-line bg-subtle p-3">
      <h3 className="flex items-center gap-1.5 font-semibold"><Sparkles size={15} aria-hidden className="text-action" />Análise da IA (exemplo)</h3>
      <p className="mt-1"><strong>O que funcionou:</strong> {good ? "o engajamento ficou acima da média da conta, sinal de que o tema conversa com o público." : "o alcance chegou a gente nova, mesmo com pouca interação."}</p>
      <p><strong>O que melhorar:</strong> {good ? "peça uma ação clara no fim para transformar interação em contato." : "abra com a dor do cliente nas primeiras palavras e encurte o texto."}</p>
      <p><strong>Próximo passo:</strong> {format === "Vídeo" || format === "Vídeo curto" || format === "Short" ? "testar um corte de 15 segundos deste vídeo." : format === "Carrossel" ? "transformar o primeiro slide em um vídeo curto." : "repetir o tema em carrossel com exemplos."}</p>
      <p className="mt-1 text-xs text-faint">Base: {Math.round(reach).toLocaleString("pt-BR")} de alcance e {engagement.toFixed(1).replace(".", ",")}% de engajamento. Nenhum serviço de IA é chamado nesta demonstração.</p>
    </section>
  );
}
