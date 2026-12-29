"use client";

import { BarChart3, Check as CheckIcon, Trophy } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { addClient, brl, clientOf, CLIENTS, dm, nf, series, type Task } from "@/lib/example";
import { touch, useStored } from "@/lib/store";
import { Badge, ClientDot, Progress } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SearchInput, Select } from "@/components/ui/field";
import { Card, EmptyState, Stat } from "@/components/ui/states";
import { Segmented } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { useApp } from "@/components/shell/app-context";
import { ClientSelect } from "@/components/shell/ClientSelect";
import { AiAnalysis, Calendar, FileDrop, FormDialog, Grid, NeedClient, NetLogo, PostPreview, Table, Toolbar, type Rec } from "@/components/blocks";
import { Chart, HBars } from "@/components/blocks/chart";
import { Strategy, strategyFill } from "./estrategia";
import { ApprovalBadge } from "./tarefa";
import { workedDays, workedToday } from "./worked";
import { gravarClienteNovo, real } from "@/lib/dados-reais";

export function ClientsScreen() {
  const app = useApp();
  const toast = useToast();
  const [, setTick] = useState(0);
  const [q, setQ] = useState("");
  const [form, setForm] = useState(app.param === "novo");
  // Demonstração: a ordem escolhida ao arrastar e o que foi preenchido no cadastro ficam só na memória.
  const [ordem, setOrdem] = useStored<string[]>("clientes:ordem", []);
  const [fichas, setFichas] = useStored<Record<string, Rec>>("clientes:fichas", {});
  const [arrastando, setArrastando] = useState<string | null>(null);
  const pos = (id: string) => { const i = ordem.indexOf(id); return i < 0 ? ordem.length : i; };
  const list = CLIENTS.filter((c) => (app.client === "all" || c.id === app.client) && c.name.toLowerCase().includes(q.toLowerCase())).sort((a, b) => pos(a.id) - pos(b.id));
  const soltar = (alvo: string) => {
    if (!arrastando || arrastando === alvo) return;
    const ids = [...CLIENTS].sort((a, b) => pos(a.id) - pos(b.id)).map((c) => c.id);
    const de = ids.indexOf(arrastando), para = ids.indexOf(alvo);
    ids.splice(para, 0, ...ids.splice(de, 1));
    setOrdem(ids);
  };
  return (
    <div className="flex flex-col gap-3">
      <Toolbar><span className="w-64 max-sm:w-full"><ClientSelect /></span><SearchInput aria-label="Buscar na galeria" placeholder="Buscar" className="w-52 max-sm:w-full" value={q} onChange={(e) => setQ(e.target.value)} /><Button className="ml-auto" icon={BarChart3} onClick={() => app.navigate("clientes-trabalhados")}>Relatório de trabalho</Button><Button variant="primary" onClick={() => setForm(true)}>Novo cliente</Button></Toolbar>
      {list.length === 0 ? <Card><EmptyState title="Nenhum cliente" text="Mude a busca ou a seleção." /></Card> : null}
      <Grid min="17rem">{list.map((c) => {
        const done = workedToday.has(c.id), open = app.tasks.filter((t) => t.client === c.id && t.status !== "publicado").length;
        return (
          <article key={c.id} draggable onDragStart={() => setArrastando(c.id)} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); soltar(c.id); setArrastando(null); }} className="cursor-grab overflow-hidden rounded-xl border border-line bg-surface">
            <div className="flex h-16 items-end p-2" style={{ background: `linear-gradient(120deg, ${c.color}, #1c1d22 150%)` }}><span aria-hidden className="flex size-9 items-center justify-center rounded-lg bg-surface text-xs font-semibold">{c.name.split(" ").slice(0, 2).map((p) => p[0]).join("")}</span></div>
            <div className="flex flex-col gap-2 p-3">
              <div><button type="button" onClick={() => { app.setClient(c.id); app.navigate("pagina-do-cliente", c.id); }} className="text-left text-lg font-semibold hover:text-link">{c.name}</button><p className="text-muted">{c.segment}</p></div>
              <p><Badge tone={(fichas[c.id]?.status ?? "Ativo") === "Ativo" ? "ok" : "neutral"}>{(fichas[c.id]?.status ?? "Ativo") === "Ativo" ? "Ativo" : "Inativo"}</Badge></p>
              <dl className="grid grid-cols-[auto_1fr] gap-x-2 text-xs"><dt className="text-faint">Contato</dt><dd className="truncate">{c.contact}</dd><dt className="text-faint">Plano</dt><dd>{brl(c.plan)}</dd></dl>
              <p className="flex gap-1.5"><Badge>{open} {open === 1 ? "tarefa aberta" : "tarefas abertas"}</Badge><Badge tone="tint">{workedDays(c.id, "mes")} dias no mês</Badge></p>
              <Button variant={done ? "secondary" : "primary"} icon={done ? CheckIcon : undefined} aria-pressed={done} onClick={() => { workedToday[done ? "delete" : "add"](c.id); setTick((t) => t + 1); toast(done ? "Marcação de hoje retirada." : `Marcado: trabalhou hoje em ${c.name}.`); }}>{done ? "Trabalhado hoje" : "Trabalhei hoje"}</Button>
            </div>
          </article>
        );
      })}</Grid>
      <FormDialog open={form} title="Novo cliente" onClose={() => setForm(false)} initial={{}} fields={[{ key: "name", label: "Nome", required: true }, { key: "segment", label: "Segmento" }, { key: "razaoSocial", label: "Razão social" }, { key: "documento", label: "CNPJ / CPF" }, { key: "email", label: "E-mail" }, { key: "status", label: "Status", type: "select", options: ["Ativo", "Pausado", "Encerrado"] }, { key: "metaPagina", label: "Biblioteca de anúncios do Meta (link ou ID da página)" }, { key: "metaConta", label: "Conta de anúncios do Meta" }, { key: "whatsapp", label: "WhatsApp do cliente" }, { key: "whatsappAtendimento", label: "WhatsApp de atendimento" }, { key: "googleAds", label: "Conta do Google Ads" }]} onSave={(v) => { const novo = addClient(v.name.trim(), v.segment.trim()); gravarClienteNovo(novo); setFichas((a) => ({ ...a, [novo.id]: v })); touch(); toast(real() ? "Cliente criado." : "Cliente de exemplo criado."); }} />
    </div>
  );
}

export function WorkedScreen() {
  const app = useApp();
  const [period, setPeriod] = useState("mes");
  const rows = CLIENTS.map((c) => ({ ...c, days: workedDays(c.id, period) })).sort((a, b) => b.days - a.days);
  return (
    <div className="flex max-w-3xl flex-col gap-3">
      <Toolbar><Segmented label="Período" value={period} onChange={setPeriod} items={[{ id: "semana", name: "Semana" }, { id: "mes", name: "Mês" }, { id: "ano", name: "Ano" }]} /><span className="ml-auto w-64 max-sm:w-full"><ClientSelect /></span></Toolbar>
      <Card title="Ranking de dias trabalhados">
        <ol className="flex flex-col divide-y divide-line">{rows.map((c, i) => (app.client === "all" || app.client === c.id ? (
          <li key={c.id} className="flex items-center gap-3 py-2"><span className="flex w-7 justify-center font-semibold tabular-nums">{i === 0 ? <><Trophy size={16} aria-hidden className="text-warn" /><span className="sr-only">1º</span></> : `${i + 1}º`}</span><div className="min-w-0 flex-1"><p className="flex items-center gap-2 font-medium"><ClientDot id={c.id} />{c.name}</p><Progress value={(c.days / Math.max(1, rows[0].days)) * 100} label={`${c.name}: ${c.days} dias`} /></div><span className="w-16 text-right font-semibold tabular-nums">{c.days} dias</span></li>
        ) : null))}</ol>
      </Card>
    </div>
  );
}

export function StrategyScreen() {
  const app = useApp();
  return (
    <div className="flex flex-col gap-3">
      <Toolbar><span className="w-64 max-sm:w-full"><ClientSelect /></span></Toolbar>
      {app.client === "all" ? <Card title="Preenchimento por cliente"><HBars format={(n) => `${n}%`} rows={CLIENTS.map((c) => ({ label: c.name, value: strategyFill(c.id), color: c.color }))} /></Card> : <Strategy key={app.client} client={app.client} />}
    </div>
  );
}

type PostTask = Task & { post: NonNullable<Task["post"]> };
export { ScheduleScreen } from "./agendamentos";

export { VideoInbox, InboxSettings, inboxRules } from "./caixa";

export const NETWORKS: [string, boolean][] = [["Instagram", true], ["Google Meu Negócio", true], ["Blog", true], ["X", false], ["LinkedIn", false], ["YouTube", false], ["TikTok", false], ["Pinterest", false]];

export function SocialScreen() {
  const app = useApp();
  const seed = app.client === "all" ? 2 : app.client.length, k = app.client === "all" ? 5 : 1;
  const labels = Array.from({ length: 25 }, (_, i) => `${i + 1}/12`);
  return (
    <div className="flex flex-col gap-3">
      <Toolbar><span className="w-64 max-sm:w-full"><ClientSelect /></span></Toolbar>
      <Grid min="11rem"><Stat label="Seguidores" value={nf(4200 * k)} delta="2,1% acima" good /><Stat label="Alcance no mês" value={nf(series(seed, 25, 700 * k).reduce((a, b) => a + b, 0))} delta="14% acima" good /><Stat label="Publicações" value={String(12 * k)} delta="2 a menos" /><Stat label="Redes ativas" value="3 de 8" /></Grid>
      <Card title="Alcance por rede"><Chart title="Alcance por dia e rede" labels={labels} series={[{ name: "Instagram", values: series(seed, 25, 520 * k) }, { name: "Google Meu Negócio", values: series(seed + 1, 25, 180 * k) }, { name: "Blog", values: series(seed + 2, 25, 60 * k) }]} /></Card>
      <Grid min="14rem">{NETWORKS.map(([name, on]) => (
        <button key={name} type="button" disabled={!on} onClick={() => app.navigate("rede", name)} className="flex items-center gap-3 rounded-xl border border-line bg-surface p-3 text-left enabled:hover:border-line-strong disabled:cursor-not-allowed">
          <span className={cn(!on && "opacity-45")}><NetLogo name={name} size={36} /></span><span className="min-w-0 flex-1"><span className="block font-semibold">{name}</span><span className="text-xs text-muted">{on ? "Ver página" : "Ainda não disponível"}</span></span>{on ? <Badge tone="ok">Ativa</Badge> : <Badge>em breve</Badge>}
        </button>
      ))}</Grid>
    </div>
  );
}

function NetworkBody({ net, id }: { net: string; id: string }) {
  const app = useApp();
  const c = clientOf(id)!;
  const seed = c.name.length + net.length;
  const posts = app.tasks.filter((t): t is PostTask => !!t.post && t.client === id && t.post.network === net);
  return (
    <div className="flex flex-col gap-3">
      <Grid min="11rem">{(net === "Instagram" ? [["Seguidores", 4280], ["Alcance", 18400], ["Interações", 1120], ["Visitas ao perfil", 640]] : net === "Blog" ? [["Leituras", 2300], ["Leitores", 1700], ["Assinantes", 210], ["Artigos", 8]] : [["Visualizações", 5200], ["Ligações", 64], ["Rotas", 118], ["Nota média", 4.8]]).map(([n, v]) => <Stat key={n as string} label={n as string} value={v === 4.8 ? "4,8" : nf(v as number)} />)}</Grid>
      <Card title="Últimos 25 dias"><Chart title={`${net}: resultado por dia`} type="bar" labels={Array.from({ length: 25 }, (_, i) => `${i + 1}/12`)} series={[{ name: net === "Blog" ? "Leituras por dia" : "Alcance por dia", values: series(seed, 25, net === "Instagram" ? 700 : 150) }]} /></Card>
      {net === "Google Meu Negócio" ? <Button className="self-start" onClick={() => app.navigate("google-meu-negocio")}>Perfil, mapa e prospecção</Button> : net === "Blog" ? <Button className="self-start" onClick={() => app.navigate("blog")}>Gerenciar o blog</Button> : null}
      <Card title="Publicações"><Table label="Publicações" rows={posts} onOpen={(t) => app.openTask(t.id)} empty="Ainda não há posts deste cliente nesta rede." columns={[{ id: "t", name: "Post", render: (t) => t.title }, { id: "f", name: "Formato", render: (t) => t.post.format }, { id: "d", name: "Data", render: (t) => dm(t.post.date), sort: (t) => t.post.date }, { id: "s", name: "Situação", render: (t) => <ApprovalBadge a={t.post.approval} /> }]} /></Card>
      <p className="text-xs text-faint">Plano do cliente (exemplo): {brl(c.plan)} por mês.</p>
    </div>
  );
}

const REDE_FAZ: Record<string, [string, string, string][]> = {
  Instagram: [["Agendar posts", "Agende, publique e acompanhe a fila", "agendamentos"], ["Insights", "Alcance, seguidores e melhores posts", "insights"], ["Caixa de entrada de vídeos", "Vídeos que viram posts agendados", "caixa-de-videos"], ["Relatório do orgânico", "Resultados mês a mês, com projeção", "performance"], ["Link da bio", "Página da bio e quiz de cada cliente", "biolytics"]],
  "Google Meu Negócio": [["Presença e métricas", "Ligações, rotas, buscas e mapa", "google-meu-negocio"], ["Posts no Google", "Agende junto com as outras redes", "agendamentos"], ["Relatórios", "Resultados do perfil local no mês", "performance"]],
  Blog: [["Editor do blog", "Escrever, validar SEO e publicar", "blog"]],
};

/** Funções da rede e, sem cliente escolhido, a lista de clientes: a página nunca abre vazia. */
function NetworkOverview({ net }: { net: string }) {
  const app = useApp();
  return (
    <>
      <Grid min="14rem">{(REDE_FAZ[net] ?? []).map(([nome, texto, tela]) => (
        <button key={nome} type="button" onClick={() => app.navigate(tela)} className="rounded-xl border border-line bg-surface p-3 text-left hover:border-line-strong"><span className="block font-semibold">{nome}</span><span className="text-xs text-muted">{texto}</span></button>
      ))}</Grid>
      {app.client === "all" ? (
        <Card title="Clientes">
          <ul className="divide-y divide-line">{CLIENTS.map((c) => (
            <li key={c.id} className="flex items-center gap-2 py-1.5"><ClientDot id={c.id} /><span className="min-w-0 flex-1 truncate">{c.name}</span><Badge tone="ok">Conectado (exemplo)</Badge><Button size="sm" onClick={() => app.setClient(c.id)}>Ver resultados</Button></li>
          ))}</ul>
        </Card>
      ) : <NetworkBody key={app.client + net} id={app.client} net={net} />}
    </>
  );
}

export function NetworkScreen() {
  const app = useApp();
  const net = NETWORKS.some(([n]) => n === app.param) ? app.param : "Instagram";
  const active = NETWORKS.find(([n]) => n === net)![1];
  return (
    <div className="flex flex-col gap-3">
      <Toolbar><NetLogo name={net} size={32} /><span className="w-56"><Select aria-label="Rede" value={net} onChange={(e) => app.navigate("rede", e.target.value)}>{NETWORKS.map(([n, on]) => <option key={n} value={n}>{n}{on ? "" : " (em breve)"}</option>)}</Select></span><span className="ml-auto w-64 max-sm:w-full"><ClientSelect /></span></Toolbar>
      {!active ? <Card><EmptyState title={`${net}: em breve`} text="Esta rede ainda não está disponível na plataforma." action={<Button onClick={() => app.navigate("redes-sociais")}>Ver as redes ativas</Button>} /></Card> : <NetworkOverview net={net} />}
    </div>
  );
}
