"use client";

import { ExternalLink } from "lucide-react";
import { useState } from "react";
import { addDays, CLIENTS, dm, nf, series, TODAY } from "@/lib/example";
import { Badge, ClientTag } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { SearchInput, Select } from "@/components/ui/field";
import { Card, EmptyState, Stat } from "@/components/ui/states";
import { Segmented } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { useApp } from "@/components/shell/app-context";
import { AiAnalysis, Grid, NetLogo, Table, Toolbar, type Column } from "@/components/blocks";
import { Chart } from "@/components/blocks/chart";

/** Formatos que cada rede publica organicamente. */
const FORMATS: Record<string, string[]> = {
  Instagram: ["Carrossel", "Vídeo", "Imagem", "Stories"], Facebook: ["Imagem", "Vídeo", "Texto"], LinkedIn: ["Texto", "Carrossel", "Imagem"], TikTok: ["Vídeo"],
  X: ["Texto", "Imagem"], Threads: ["Texto", "Imagem"], YouTube: ["Vídeo", "Short"], Pinterest: ["Imagem", "Vídeo"], Kwai: ["Vídeo"],
};
const TITLES = ["Bastidores da semana", "3 dicas que ninguém conta", "Antes e depois", "Pergunta do público", "Oferta do fim de ano", "Como funciona por dentro", "Depoimento de cliente"];

export interface Publication { id: string; title: string; network: string; format: string; client: string; date: string; reach: number; likes: number; comments: number; shares: number; saves: number; engagement: number }
export const PUBLICATIONS: Publication[] = CLIENTS.flatMap((c, ci) => Object.keys(FORMATS).flatMap((network, ni) =>
  Array.from({ length: network === "Instagram" ? 4 : 2 }, (_, k) => {
    const seed = ci * 31 + ni * 7 + k + 1;
    const format = FORMATS[network][(ci + k) % FORMATS[network].length];
    const reach = series(seed, 1, network === "Instagram" || network === "TikTok" ? 2600 : 900)[0];
    const likes = Math.round(reach * (0.03 + (seed % 5) * 0.008)), comments = Math.round(likes * 0.09), shares = Math.round(likes * 0.07), saves = Math.round(likes * 0.11);
    return { id: `${c.id}-${ni}-${k}`, title: TITLES[seed % TITLES.length], network, format, client: c.id, date: addDays(TODAY, -((seed * 3) % 25)), reach, likes, comments, shares, saves, engagement: reach ? ((likes + comments + shares + saves) / reach) * 100 : 0 };
  })));

const pct = (n: number) => `${n.toFixed(1).replace(".", ",")}%`;
const ORDER: [keyof Publication, string][] = [["date", "Mais recentes"], ["reach", "Maior alcance"], ["engagement", "Maior engajamento"], ["comments", "Mais comentadas"], ["shares", "Mais compartilhadas"], ["saves", "Mais salvas"]];

export function Publications() {
  const app = useApp();
  const toast = useToast();
  const [net, setNet] = useState("todas");
  const [format, setFormat] = useState("todos");
  const [order, setOrder] = useState<keyof Publication>("date");
  const [view, setView] = useState("cartoes");
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(12);
  const [open, setOpen] = useState<Publication | null>(null);
  const formats = net === "todas" ? [...new Set(Object.values(FORMATS).flat())] : FORMATS[net];
  const list = PUBLICATIONS
    .filter((p) => (app.client === "all" || p.client === app.client) && (net === "todas" || p.network === net) && (format === "todos" || p.format === format) && p.title.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (order === "date" ? b.date.localeCompare(a.date) : (b[order] as number) - (a[order] as number)));
  const total = (k: "reach" | "likes" | "comments" | "shares" | "saves") => list.reduce((s, p) => s + p[k], 0);
  const columns: Column<Publication>[] = [
    { id: "t", name: "Publicação", render: (p) => <span className="flex items-center gap-2"><NetLogo name={p.network} size={22} />{p.title}</span>, sort: (p) => p.title },
    { id: "f", name: "Formato", render: (p) => p.format, sort: (p) => p.format }, { id: "c", name: "Cliente", render: (p) => <ClientTag id={p.client} /> }, { id: "d", name: "Data", render: (p) => dm(p.date), sort: (p) => p.date },
    ...([["reach", "Alcance"], ["likes", "Curtidas"], ["comments", "Comentários"], ["shares", "Compart."], ["saves", "Salvos"]] as const).map(([k, n]) => ({ id: k, name: n, align: "right" as const, render: (p: Publication) => nf(p[k]), sort: (p: Publication) => p[k] })),
    { id: "e", name: "Engajamento", align: "right", render: (p) => pct(p.engagement), sort: (p) => p.engagement },
  ];
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Rede social" className="flex flex-wrap gap-1.5">
        {["todas", ...Object.keys(FORMATS)].map((n) => <button key={n} type="button" aria-pressed={net === n} onClick={() => { setNet(n); setFormat("todos"); setLimit(12); }} className={`flex min-h-9 items-center gap-1.5 rounded-lg border px-2 font-medium ${net === n ? "border-action bg-tint text-tint-ink" : "border-line bg-surface hover:bg-hover"}`}>{n === "todas" ? "Todas as redes" : <><NetLogo name={n} size={20} />{n}</>}</button>)}
      </div>
      <Toolbar>
        <span className="w-52"><Select aria-label="Formato" value={format} onChange={(e) => { setFormat(e.target.value); setLimit(12); }}><option value="todos">Todos os formatos</option>{formats.map((f) => <option key={f}>{f}</option>)}</Select></span>
        <span className="w-48"><Select aria-label="Ordenar por" value={order} onChange={(e) => setOrder(e.target.value as keyof Publication)}>{ORDER.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</Select></span>
        <SearchInput aria-label="Buscar publicação" placeholder="Buscar publicação" className="w-52 max-sm:w-full" value={q} onChange={(e) => setQ(e.target.value)} />
        <span className="ml-auto"><Segmented label="Modo de ver" value={view} onChange={setView} items={[{ id: "cartoes", name: "Cartões" }, { id: "tabela", name: "Tabela" }]} /></span>
      </Toolbar>
      <Grid min="10rem"><Stat label="Publicações" value={nf(list.length)} /><Stat label="Alcance" value={nf(total("reach"))} /><Stat label="Curtidas" value={nf(total("likes"))} /><Stat label="Comentários" value={nf(total("comments"))} /><Stat label="Compartilhamentos" value={nf(total("shares"))} /><Stat label="Salvamentos" value={nf(total("saves"))} /></Grid>
      {!list.length ? <Card><EmptyState title="Nenhuma publicação" text="Mude a rede, o formato, a busca ou o cliente." /></Card> : view === "tabela" ? <Table label="Publicações orgânicas" rows={list.slice(0, limit)} onOpen={setOpen} columns={columns} /> : (
        <Grid min="15rem">{list.slice(0, limit).map((p) => (
          <button key={p.id} type="button" onClick={() => setOpen(p)} className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface text-left hover:border-line-strong">
            <span className="flex aspect-video w-full items-end justify-between p-2.5 text-white" style={{ background: `linear-gradient(150deg, ${CLIENTS.find((c) => c.id === p.client)?.color}, #1c1d22 130%)` }}><NetLogo name={p.network} size={26} /><span className="rounded-md bg-black/45 px-1.5 py-0.5 text-xs font-medium">{p.format}</span></span>
            <span className="flex w-full flex-col gap-1.5 p-3">
              <span className="font-semibold">{p.title}</span>
              <span className="flex items-center justify-between gap-2 text-xs text-muted"><ClientTag id={p.client} /><span>{dm(p.date)}</span></span>
              <span className="grid grid-cols-3 gap-1 border-t border-line pt-1.5 text-xs text-muted">{[["Alcance", nf(p.reach)], ["Curtidas", nf(p.likes)], ["Comentários", nf(p.comments)], ["Compart.", nf(p.shares)], ["Salvos", nf(p.saves)], ["Engaj.", pct(p.engagement)]].map(([n, v]) => <span key={n}><span className="block text-faint">{n}</span><span className="font-semibold tabular-nums text-ink">{v}</span></span>)}</span>
            </span>
          </button>
        ))}</Grid>
      )}
      {list.length > limit ? <Button className="self-center" onClick={() => setLimit(limit + 12)}>Mostrar mais ({list.length - limit})</Button> : null}
      <Dialog open={!!open} onClose={() => setOpen(null)} title="Análise da publicação" variant="wide" footer={<><Button icon={ExternalLink} onClick={() => toast("Demonstração: a publicação original não é aberta.")}>Ver na rede</Button><Button variant="primary" onClick={() => setOpen(null)}>Fechar análise</Button></>}>
        {open ? <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2"><NetLogo name={open.network} size={32} /><div className="min-w-0 flex-1"><p className="text-base font-semibold">{open.title}</p><p className="text-muted">{open.network}, {open.format}, {dm(open.date)}</p></div><ClientTag id={open.client} /><Badge>orgânico</Badge></div>
          <Grid min="9rem"><Stat label="Alcance" value={nf(open.reach)} /><Stat label="Curtidas" value={nf(open.likes)} /><Stat label="Comentários" value={nf(open.comments)} /><Stat label="Compartilhamentos" value={nf(open.shares)} /><Stat label="Salvamentos" value={nf(open.saves)} /><Stat label="Engajamento" value={pct(open.engagement)} />{open.format === "Vídeo" || open.format === "Short" ? <><Stat label="Tempo médio assistido" value={`${8 + (open.likes % 20)} s`} /><Stat label="Assistiram até o fim" value={pct(18 + (open.likes % 30))} /></> : null}{open.format === "Carrossel" ? <Stat label="Passaram até o último" value={pct(34 + (open.likes % 30))} /> : null}</Grid>
          <AiAnalysis key={open.id} reach={open.reach} engagement={open.engagement} format={open.format} />
          <Card title="Alcance por dia desde a publicação"><Chart title="Alcance por dia" type="bar" labels={["1º", "2º", "3º", "4º", "5º", "6º", "7º"]} series={[{ name: "Alcance", values: [0.48, 0.21, 0.11, 0.08, 0.05, 0.04, 0.03].map((s) => Math.round(open.reach * s)) }]} /></Card>
        </div> : null}
      </Dialog>
    </div>
  );
}
