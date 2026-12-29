"use client";

import type { FileRef } from "@/lib/files";
import { Check, MessageSquare, Pencil, Plus, RefreshCw, Sparkles, ThumbsUp, Trash2, X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { brl, clientOf, CLIENTS, nf, series } from "@/lib/example";
import { Avatar, Badge, ClientTag } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Select, Switch, Textarea } from "@/components/ui/field";
import { Card, EmptyState, Stat } from "@/components/ui/states";
import { Segmented, Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { useApp } from "@/components/shell/app-context";
import { ClientSelect } from "@/components/shell/ClientSelect";
import { Confirm, FileDrop, FormDialog, Grid, NetLogo, Table, Toolbar } from "@/components/blocks";
import { Chart, HBars } from "@/components/blocks/chart";
import { useStored } from "@/lib/store";
import { real, semLigacao } from "@/lib/dados-reais";
import { Publications } from "./publicacoes";
import { Aprovacoes, DetalheCampanha, FunilEAnalise, Historico, PedidoDeCampanha, Periodo, PorCliente, RodapeAnuncios, fatorDoPeriodo, usePropostas } from "./anuncios-extra";

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const pct = (n: number) => `${n.toFixed(1).replace(".", ",")}%`;
const days = Array.from({ length: 25 }, (_, i) => `${i + 1}/12`);

type Campaign = { id: string; name: string; client: string; net: "Meta" | "Google"; objective: string; budget: number; spend: number; leads: number; on: boolean };
const CAMPAIGNS: Campaign[] = CLIENTS.flatMap((c, i) => [
  { id: `m${i}`, name: "Mensagens no WhatsApp", client: c.id, net: "Meta" as const, objective: "Contatos", budget: 40 + i * 5, spend: series(i, 1, 920)[0], leads: series(i + 3, 1, 61)[0], on: i !== 4 },
  ...(i % 2 === 0 ? [{ id: `g${i}`, name: "Pesquisa em Belém", client: c.id, net: "Google" as const, objective: "Cliques no site", budget: 30 + i * 4, spend: series(i + 7, 1, 610)[0], leads: series(i + 9, 1, 28)[0], on: true }] : []),
]);
export const CREATIVES: { id: number; client: string; title: string; format: string; net: string; status: string; media?: FileRef[]; feedback?: string }[] = [
  { id: 1, client: "horizonte", title: "Sofá em 10x", format: "Imagem", net: "Meta", status: "aguardando" }, { id: 2, client: "bemviver", title: "Matrículas abertas", format: "Vídeo curto", net: "Meta", status: "aprovado" },
  { id: 3, client: "solar", title: "Simule sua economia", format: "Carrossel", net: "Meta", status: "ajustes" }, { id: 4, client: "vitoria", title: "Armações de verão", format: "Imagem", net: "Google", status: "rascunho" },
];
const CSTATUS: Record<string, [string, "neutral" | "warn" | "ok" | "bad"]> = { rascunho: ["Rascunho", "neutral"], aguardando: ["Aguardando o cliente", "warn"], aprovado: ["Aprovado", "ok"], ajustes: ["Ajustes pedidos", "bad"] };

export function AdsScreen() {
  const app = useApp();
  const toast = useToast();
  const [tab, setTab] = useState("visao");
  const [net, setNet] = useState("todas");
  const [campaigns, setCampaigns] = useStored("campanhas", CAMPAIGNS);
  const [creatives, setCreatives] = useStored("criativos", CREATIVES);
  const [form, setForm] = useState<"campanha" | "criativo" | null>(null);
  const [edit, setEdit] = useState<string | number | null>(null);
  const [asking, setAsking] = useState<number | null>(null);
  const [drop, setDrop] = useState<{ id: string | number; name: string } | null>(null);
  const [periodo, setPeriodo] = useState("30");
  const [aberta, setAberta] = useState<string | null>(null);
  const [propostas] = usePropostas();
  const editing = form === "campanha" ? campaigns.find((c) => c.id === edit) : creatives.find((c) => c.id === edit);
  const mine = <T extends { client: string; net: string }>(x: T) => (app.client === "all" || x.client === app.client) && (net === "todas" || x.net === net);
  const fator = fatorDoPeriodo(periodo);
  const noPeriodo = campaigns.map((c) => ({ ...c, spend: Math.round(c.spend * fator), leads: Math.round(c.leads * fator) }));
  const list = noPeriodo.filter(mine), art = creatives.filter(mine);
  const spend = sum(list.map((c) => c.spend)), leads = sum(list.map((c) => c.leads));
  const k = Math.max(1, Math.round(spend / 25));
  return (
    <div className="flex flex-col gap-3">
      <Toolbar><span className="w-64 max-sm:w-full"><ClientSelect /></span><Periodo value={periodo} onChange={setPeriodo} /><Segmented label="Plataforma de anúncios" value={net} onChange={setNet} items={[{ id: "todas", name: "Todas" }, { id: "Meta", name: "Meta Ads" }, { id: "Google", name: "Google Ads" }]} /><Button variant="primary" icon={Plus} className="ml-auto" onClick={() => { setEdit(null); setForm(tab === "criativos" ? "criativo" : "campanha"); }}>{tab === "criativos" ? "Novo criativo" : "Nova campanha"}</Button></Toolbar>
      <Tabs label="Seções de anúncios" value={tab} onChange={setTab} items={[{ id: "visao", name: "Visão geral" }, { id: "campanhas", name: "Campanhas", count: list.length }, { id: "criativos", name: "Criativos e aprovações", count: art.length }, { id: "aprovacoes", name: "Aprovações", count: propostas.filter((p) => p.status === "pendente" && (app.client === "all" || p.client === app.client)).length }]} />
      <PedidoDeCampanha />
      {tab === "visao" ? (list.length === 0 ? <Card><EmptyState title="Sem campanhas" text="Este cliente não tem campanhas nesta plataforma." /></Card> : <>
        <Grid min="11rem"><Stat label="Investimento no mês" value={brl(spend)} /><Stat label="Leads Meta" value={nf(sum(list.filter((c) => c.net === "Meta").map((c) => c.leads)))} delta="9% acima" good /><Stat label="Conversões Google" value={nf(sum(list.filter((c) => c.net === "Google").map((c) => c.leads)))} /><Stat label="Custo por contato" value={brl(spend / Math.max(1, leads))} delta="4% menor" good /><Stat label="Campanhas ativas" value={String(list.filter((c) => c.on).length)} delta={`${list.filter((c) => !c.on).length} pausadas`} /></Grid>
        <Grid min="24rem"><Card title="Investimento por dia"><Chart title="Investimento por dia" type="bar" format={brl} labels={days} series={[{ name: "Investimento", values: series(k % 9, 25, k) }]} /></Card>
          <Card title="Investimento por plataforma"><HBars format={brl} rows={["Meta", "Google"].map((n) => ({ label: `${n} Ads`, value: sum(list.filter((c) => c.net === n).map((c) => c.spend)) }))} /></Card></Grid>
        <Aprovacoes resumo verTodas={() => setTab("aprovacoes")} />
        <PorCliente campaigns={list} />
        {app.client === "all" ? null : <FunilEAnalise />}
      </>) : null}
      {tab === "aprovacoes" ? <Aprovacoes /> : null}
      {tab === "campanhas" ? <Table label="Campanhas" rows={list} columns={[
        { id: "n", name: "Campanha", render: (r) => <button type="button" className="text-left font-medium hover:text-link hover:underline" onClick={() => setAberta(r.id)}>{r.name}</button>, sort: (r) => r.name }, { id: "c", name: "Cliente", render: (r) => <ClientTag id={r.client} /> }, { id: "p", name: "Plataforma", render: (r) => `${r.net} Ads`, sort: (r) => r.net },
        { id: "o", name: "Objetivo", render: (r) => r.objective }, { id: "b", name: "Por dia", align: "right", render: (r) => brl(r.budget), sort: (r) => r.budget }, { id: "s", name: "Gasto", align: "right", render: (r) => brl(r.spend), sort: (r) => r.spend },
        { id: "l", name: "Contatos", align: "right", render: (r) => r.leads, sort: (r) => r.leads }, { id: "cpl", name: "Custo por contato", align: "right", render: (r) => (r.leads ? brl(r.spend / r.leads) : "—") },
        { id: "on", name: "Situação", render: (r) => <Switch label={r.on ? "Ativa" : "Pausada"} checked={r.on} onChange={(v) => { setCampaigns((l) => l.map((x) => (x.id === r.id ? { ...x, on: v } : x))); toast(`Campanha ${v ? "ativada" : "pausada"} (exemplo).`); }} /> },
        { id: "x", name: "Ações", align: "right", render: (r) => <span className="inline-flex gap-0.5"><IconButton icon={Pencil} label={`Editar ${r.name}`} onClick={() => { setEdit(r.id); setForm("campanha"); }} /><IconButton icon={Trash2} label={`Excluir ${r.name}`} onClick={() => setDrop({ id: r.id, name: r.name })} /></span> },
      ]} /> : null}
      {tab === "campanhas" ? <Historico /> : null}
      {tab === "criativos" ? (art.length === 0 ? <Card><EmptyState title="Sem criativos" text="Crie o primeiro criativo para enviar à aprovação." /></Card> : <Grid min="16rem">{art.map((a) => (
        <article key={a.id} className="overflow-hidden rounded-xl border border-line bg-surface">
          {a.media?.[0]?.url ? (a.media[0].type?.startsWith("video") ? <video src={a.media[0].url} controls className="aspect-[4/3] w-full bg-black object-contain" /> : <img src={a.media[0].url} alt={a.title} className="aspect-[4/3] w-full object-cover" />)
            : <div className="flex aspect-[4/3] items-end p-3 text-white" style={{ background: `linear-gradient(150deg, ${clientOf(a.client)?.color}, #1c1d22 130%)` }}><p className="text-lg font-semibold">{a.title}</p></div>}
          <div className="flex flex-col gap-2 p-3">
            <div className="flex items-center justify-end gap-0.5"><IconButton icon={Pencil} label={`Editar ${a.title}`} onClick={() => { setEdit(a.id); setForm("criativo"); }} /><IconButton icon={Trash2} label={`Excluir ${a.title}`} onClick={() => setDrop({ id: a.id, name: a.title })} /></div>
            <div className="flex flex-wrap gap-1.5"><ClientTag id={a.client} /><Badge>{a.net} Ads</Badge><Badge tone={CSTATUS[a.status][1]}>{CSTATUS[a.status][0]}</Badge></div>
            {a.feedback && a.status === "ajustes" ? <p className="rounded-lg bg-warn-bg px-2 py-1 text-xs text-warn"><strong>Ajuste pedido:</strong> {a.feedback}</p> : null}
            <FileDrop label={a.media?.length ? "Trocar imagem ou vídeo" : "Enviar imagem ou vídeo"} accept="image/*,video/*" onFiles={(f) => setCreatives(creatives.map((x) => (x.id === a.id ? { ...x, media: [f[0]] } : x)))} />
            <div className="flex flex-wrap gap-2">
              {a.status === "rascunho" || a.status === "ajustes" ? <Button size="sm" variant="primary" onClick={() => setCreatives(creatives.map((x) => (x.id === a.id ? { ...x, status: "aguardando" } : x)))}>Enviar para aprovação</Button> : null}
              {a.status === "aguardando" ? <><Button size="sm" icon={Check} onClick={() => setCreatives(creatives.map((x) => (x.id === a.id ? { ...x, status: "aprovado" } : x)))}>Aprovar</Button><Button size="sm" icon={X} onClick={() => setAsking(a.id)}>Pedir ajuste</Button></> : null}
            </div>
          </div>
        </article>
      ))}</Grid>) : null}
      <RodapeAnuncios />
      <DetalheCampanha key={aberta ?? ""} campanha={list.find((c) => c.id === aberta)} onClose={() => setAberta(null)} onMudar={(p) => setCampaigns((l) => l.map((x) => (x.id === aberta ? { ...x, ...p } : x)))} />
      <FormDialog open={asking !== null} title="Pedir ajuste no criativo" saveLabel="Enviar pedido" onClose={() => setAsking(null)} initial={{}} fields={[{ key: "text", label: "O que precisa mudar?", type: "textarea", required: true }]}
        onSave={({ text }) => { setCreatives(creatives.map((x) => (x.id === asking ? { ...x, status: "ajustes", feedback: text } : x))); toast("Pedido de ajuste registrado."); }} />
      <FormDialog open={form !== null} onClose={() => setForm(null)} title={`${edit === null ? (form === "criativo" ? "Novo" : "Nova") : "Editar"} ${form === "criativo" ? "criativo" : "campanha"}`}
        initial={editing ? { name: "title" in editing ? editing.title : editing.name, client: clientOf(editing.client)?.name ?? "", net: editing.net, format: "format" in editing ? editing.format : "", budget: "budget" in editing ? String(editing.budget) : "" } : { client: clientOf(app.client)?.name ?? CLIENTS[0].name }}
        fields={[{ key: "name", label: "Nome", required: true }, { key: "client", label: "Cliente", type: "select", options: CLIENTS.map((c) => c.name) }, { key: "net", label: "Plataforma", type: "select", options: ["Meta", "Google"] }, form === "criativo" ? { key: "format", label: "Formato", type: "select", options: ["Imagem", "Carrossel", "Vídeo curto"] } : { key: "budget", label: "Verba por dia (R$)", type: "number", required: true }]}
        onSave={(v) => {
          const client = CLIENTS.find((c) => c.name === v.client)!.id;
          if (form === "criativo") setCreatives(edit === null ? [...creatives, { id: Date.now(), client, title: v.name, format: v.format, net: v.net, status: "rascunho" }] : creatives.map((x) => (x.id === edit ? { ...x, client, title: v.name, format: v.format, net: v.net } : x)));
          else setCampaigns(edit === null ? [...campaigns, { id: `n${Date.now()}`, name: v.name, client, net: v.net as "Meta", objective: "Contatos", budget: Number(v.budget), spend: 0, leads: 0, on: false }] : campaigns.map((x) => (x.id === edit ? { ...x, client, name: v.name, net: v.net as "Meta", budget: Number(v.budget) } : x)));
          toast(edit === null ? "Criado (exemplo)." : "Alterações salvas (exemplo).");
        }} />
      <Confirm open={!!drop} title="Excluir" text={`Excluir “${drop?.name ?? ""}”?`} action="Excluir" onClose={() => setDrop(null)} onConfirm={() => { setCampaigns((l) => l.filter((x) => x.id !== drop?.id)); setCreatives((l) => l.filter((x) => x.id !== drop?.id)); }} />
    </div>
  );
}

const ORGANIC = ["Instagram", "Facebook", "LinkedIn", "TikTok", "X", "Threads", "YouTube", "Pinterest", "Kwai"];
const COMMENTS = [
  { id: 1, client: "horizonte", kind: "post", who: "Lia Exemplo", text: "Qual o valor do sofá cinza?", on: "Carrossel da promoção", when: "há 20 min", reply: "" },
  { id: 2, client: "aurora", kind: "post", who: "João Exemplo", text: "Vocês abrem no dia 1º?", on: "Publicação de horário", when: "há 2 h", reply: "" },
  { id: 3, client: "bemviver", kind: "anuncio", who: "Rita Exemplo", text: "Aceita plano de saúde?", on: "Anúncio de matrículas", when: "há 3 h", reply: "" },
  { id: 4, client: "solar", kind: "anuncio", who: "Caio Exemplo", text: "Quanto economiza numa conta de 600 reais?", on: "Anúncio de simulação", when: "ontem", reply: "" },
  { id: 5, client: "lume", kind: "post", who: "Nina Exemplo", text: "Amei o resultado!", on: "Antes e depois", when: "ontem", reply: "Obrigada, Nina!" },
];

function Comments({ kind }: { kind: "post" | "anuncio" }) {
  const app = useApp();
  const toast = useToast();
  const [items, setItems] = useStored("comentarios", COMMENTS);
  const [draft, setDraft] = useState<Record<number, string>>({});
  const [filtro, setFiltro] = useState("todos");
  const [ocultos, setOcultos] = useStored<number[]>("comentarios:ocultos", []);
  const alerta = (t: string) => /ruim|péssim|golpe|demora|caro|horr/i.test(t);
  const passa = (c: (typeof COMMENTS)[number]) => (filtro === "ocultos" ? ocultos.includes(c.id) : !ocultos.includes(c.id) && (filtro === "todos" || (filtro === "sem" && !c.reply) || (filtro === "respondidos" && !!c.reply) || (filtro === "alerta" && alerta(c.text))));
  const list = items.filter((c) => c.kind === kind && (app.client === "all" || c.client === app.client) && passa(c));
  return (
    <div className="flex max-w-3xl flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2"><Segmented label="Filtrar comentários" value={filtro} onChange={setFiltro} items={[{ id: "todos", name: "Todos" }, { id: "sem", name: "Sem resposta" }, { id: "alerta", name: "Negativos e agressivos" }, { id: "respondidos", name: "Respondidos" }, { id: "ocultos", name: "Ocultos" }]} /><Button size="sm" className="ml-auto" icon={RefreshCw} onClick={() => toast("Comentários atualizados (exemplo).")}>Atualizar agora</Button></div>
      {list.length === 0 ? <Card><EmptyState icon={MessageSquare} title="Nenhum comentário" text="Nada neste filtro." /></Card> : list.map((c) => (
        <Card key={c.id}>
          <div className="flex gap-2"><Avatar name={c.who} size={30} /><div className="min-w-0 flex-1"><p><strong>{c.who}</strong> <span className="text-xs text-faint">{c.when}, em “{c.on}”</span></p><p>{c.text}</p><div className="mt-1"><ClientTag id={c.client} /></div></div><Button size="sm" variant="ghost" onClick={() => setOcultos((l) => (l.includes(c.id) ? l.filter((x) => x !== c.id) : [...l, c.id]))}>{ocultos.includes(c.id) ? "Reexibir" : "Ocultar"}</Button></div>
          {c.reply ? <p className="ml-9 mt-2 rounded-lg bg-subtle px-2.5 py-1.5"><strong>Resposta:</strong> {c.reply}</p> : (
            <div className="ml-9 mt-2 flex flex-col gap-2">
              <Textarea aria-label={`Resposta para ${c.who}`} rows={2} placeholder="Escrever resposta" value={draft[c.id] ?? ""} onChange={(e) => setDraft({ ...draft, [c.id]: e.target.value })} />
              <div className="flex flex-wrap gap-2"><Button variant="primary" size="sm" disabled={!draft[c.id]?.trim()} onClick={() => { setItems(items.map((x) => (x.id === c.id ? { ...x, reply: draft[c.id] } : x))); toast(real() ? "Enviando a resposta para a rede." : "Resposta registrada. Nada é enviado às redes nesta demonstração."); }}>Responder</Button><Button size="sm" icon={Sparkles} onClick={() => setDraft({ ...draft, [c.id]: `Oi, ${c.who.split(" ")[0]}! Obrigado pela mensagem. Vamos te chamar no direct com os detalhes. (sugestão de exemplo)` })}>Sugerir com a Emma</Button><Button size="sm" variant="ghost" icon={ThumbsUp} onClick={() => (real() ? semLigacao("Curtida") : toast("Curtida registrada (exemplo)."))}>Curtir</Button></div>
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}

export function InsightsScreen() {
  const app = useApp();
  const [tab, setTab] = useState("instagram");
  const [net, setNet] = useState("todas");
  const [periodo, setPeriodo] = useState("30");
  const seed = app.client === "all" ? 4 : app.client.length, k = (app.client === "all" ? 5 : 1) * fatorDoPeriodo(periodo);
  const reach = series(seed, 25, 650 * k), inter = series(seed + 1, 25, 42 * k);
  const perNet = ORGANIC.map((n, i) => ({ id: n, name: n, reach: sum(series(seed + i, 25, (i === 0 ? 650 : 420 / (i * 0.6 + 1)) * k)), rate: 3 + ((i * 7) % 5) * 0.8, posts: Math.max(1, 12 - i) * k }));
  const shown = net === "todas" ? perNet : perNet.filter((n) => n.name === net);
  return (
    <div className="flex flex-col gap-3">
      <Toolbar><span className="w-64 max-sm:w-full"><ClientSelect /></span><Periodo value={periodo} onChange={setPeriodo} /><Badge>dados de exemplo</Badge></Toolbar>
      <Tabs label="Seções de insights" value={tab} onChange={setTab} items={[{ id: "instagram", name: "Panorama do Instagram" }, { id: "posts", name: "Comentários dos posts" }, { id: "anuncios", name: "Comentários dos anúncios" }, { id: "redes", name: "Todas as redes (orgânico)" }, { id: "publicacoes", name: "Publicações e vídeos" }]} />
      {tab === "instagram" ? <>
        <Grid min="11rem"><Stat label="Alcance" value={nf(sum(reach))} delta="14% acima" good /><Stat label="Interações" value={nf(sum(inter))} delta="6% acima" good /><Stat label="Engajamento" value={pct((sum(inter) / sum(reach)) * 100)} delta="0,4 ponto abaixo" /><Stat label="Novos seguidores" value={nf(112 * k)} delta="3% acima" good /><Stat label="Visitas ao perfil" value={nf(640 * k)} /></Grid>
        <Grid min="24rem"><Card title="Alcance por dia"><Chart title="Alcance por dia no Instagram" labels={days} series={[{ name: "Alcance", values: reach }]} /></Card><Card title="Interações por dia"><Chart title="Interações por dia" type="bar" labels={days} series={[{ name: "Interações", values: inter }]} /></Card>
          <Card title="Por formato"><HBars rows={[["Vídeo curto", 0.46], ["Carrossel", 0.31], ["Imagem", 0.16], ["Stories", 0.07]].map(([l, s]) => ({ label: l as string, value: Math.round(sum(reach) * (s as number)) }))} /></Card>
          <Card title="Melhores horários"><HBars format={(n) => pct(n)} rows={[{ label: "18h às 20h", value: 7.2 }, { label: "12h às 14h", value: 5.9 }, { label: "8h às 10h", value: 4.4 }]} /></Card>
          <Card title="Funil do orgânico"><HBars rows={[["Visualizações", 2.4], ["Alcance", 1], ["Interações", 0.065], ["Visitas ao perfil", 0.04], ["Cliques no link da bio", 0.008]].map(([l, m]) => ({ label: l as string, value: Math.round(sum(reach) * (m as number)) }))} /></Card></Grid>
        {app.client === "all" ? <Card title="Panorama do Instagram por cliente"><Table label="Instagram por cliente" onOpen={(r) => app.setClient(r.id)} rows={CLIENTS.map((c, i) => { const alcance = Math.round(sum(series(i + 2, 25, 640)) * fatorDoPeriodo(periodo)), interacoes = Math.round(sum(series(i + 5, 25, 40)) * fatorDoPeriodo(periodo)); return { id: c.id, nome: c.name, seg: 1800 + i * 640, alcance, interacoes, taxa: (interacoes / Math.max(1, alcance)) * 100, posts: 12 - i, novos: 34 - i * 7 }; })} columns={[{ id: "n", name: "Cliente", render: (r) => r.nome, sort: (r) => r.nome }, { id: "s", name: "Seguidores", align: "right", render: (r) => nf(r.seg), sort: (r) => r.seg }, { id: "a", name: "Alcance", align: "right", render: (r) => nf(r.alcance), sort: (r) => r.alcance }, { id: "i", name: "Interações", align: "right", render: (r) => nf(r.interacoes), sort: (r) => r.interacoes }, { id: "t", name: "Interações ÷ alcance", align: "right", render: (r) => pct(r.taxa), sort: (r) => r.taxa }, { id: "p", name: "Posts", align: "right", render: (r) => r.posts, sort: (r) => r.posts }, { id: "v", name: "Novos seguidores", align: "right", render: (r) => (r.novos > 0 ? `+${r.novos}` : String(r.novos)), sort: (r) => r.novos }]} /></Card> : null}
      </> : null}
      {tab === "publicacoes" ? <Publications /> : null}
      {tab === "posts" ? <Comments key="post" kind="post" /> : null}
      {tab === "anuncios" ? <Comments key="anuncio" kind="anuncio" /> : null}
      {tab === "redes" ? <>
        <div role="group" aria-label="Rede social" className="flex flex-wrap gap-1.5">
          {["todas", ...ORGANIC].map((n) => <button key={n} type="button" aria-pressed={net === n} onClick={() => setNet(n)} className={cn("flex min-h-9 items-center gap-1.5 rounded-lg border px-2 font-medium", net === n ? "border-action bg-tint text-tint-ink" : "border-line bg-surface hover:bg-hover")}>{n === "todas" ? null : <NetLogo name={n} size={20} />}{n === "todas" ? "Visão geral" : n}</button>)}
        </div>
        <Grid min="11rem"><Stat label="Alcance orgânico" value={nf(sum(shown.map((n) => n.reach)))} /><Stat label="Publicações" value={nf(sum(shown.map((n) => n.posts)))} /><Stat label="Engajamento médio" value={pct(sum(shown.map((n) => n.rate)) / shown.length)} /></Grid>
        <Card title="Por rede"><Table label="Resultado orgânico por rede" rows={shown} columns={[{ id: "n", name: "Rede", render: (r) => <span className="flex items-center gap-2"><NetLogo name={r.name} size={22} />{r.name}</span>, sort: (r) => r.name }, { id: "a", name: "Alcance", align: "right", render: (r) => nf(r.reach), sort: (r) => r.reach }, { id: "e", name: "Engajamento", align: "right", render: (r) => pct(r.rate), sort: (r) => r.rate }, { id: "p", name: "Publicações", align: "right", render: (r) => r.posts, sort: (r) => r.posts }]} /></Card>
        <p className="text-xs text-faint">Somente conteúdo orgânico. Anúncios ficam em Anúncios e Performance.</p>
      </> : null}
    </div>
  );
}
