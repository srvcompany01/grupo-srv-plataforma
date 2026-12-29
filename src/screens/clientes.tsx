"use client";

import { DeleteButton } from "@/components/blocks";
import { Check as CheckIcon, Cloud, FileVideo, Trash2, Trophy, Wand2 } from "lucide-react";
import { useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { PEOPLE, addClient, addDays, brl, clientOf, CLIENTS, dm, nf, series, TODAY, type Task } from "@/lib/example";
import { touch, update, useStored } from "@/lib/store";
import { Checkbox } from "@/components/ui/field";
import { CLIENT_FILES } from "./cliente";
import { CREATIVES } from "./marketing";
import { Badge, ClientDot, ClientTag, Progress } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, SearchInput, Select, Switch, Textarea } from "@/components/ui/field";
import { Card, EmptyState, Stat } from "@/components/ui/states";
import { Segmented, Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { useApp } from "@/components/shell/app-context";
import { ClientSelect } from "@/components/shell/ClientSelect";
import { AiAnalysis, Calendar, FileDrop, FormDialog, Grid, NetLogo, PostPreview, Table, Toolbar } from "@/components/blocks";
import { Chart, HBars } from "@/components/blocks/chart";
import { Strategy, strategyFill } from "./estrategia";
import { ApprovalBadge } from "./tarefa";
import { workedDays, workedToday } from "./worked";
import { avisar, gravarClienteNovo, real } from "@/lib/dados-reais";
import { excluirVideo } from "@/lib/dados-marketing";

export function ClientsScreen() {
  const app = useApp();
  const toast = useToast();
  const [, setTick] = useState(0);
  const [q, setQ] = useState("");
  const [form, setForm] = useState(app.param === "novo");
  const list = CLIENTS.filter((c) => (app.client === "all" || c.id === app.client) && c.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="flex flex-col gap-3">
      <Toolbar><span className="w-64 max-sm:w-full"><ClientSelect /></span><SearchInput aria-label="Buscar na galeria" placeholder="Buscar" className="w-52 max-sm:w-full" value={q} onChange={(e) => setQ(e.target.value)} /><Button variant="primary" className="ml-auto" onClick={() => setForm(true)}>Novo cliente</Button></Toolbar>
      {list.length === 0 ? <Card><EmptyState title="Nenhum cliente" text="Mude a busca ou a seleção." /></Card> : null}
      <Grid min="17rem">{list.map((c) => {
        const done = workedToday.has(c.id), open = app.tasks.filter((t) => t.client === c.id && t.status !== "publicado").length;
        return (
          <article key={c.id} className="overflow-hidden rounded-xl border border-line bg-surface">
            <div className="h-16" style={{ background: `linear-gradient(120deg, ${c.color}, #1c1d22 150%)` }} />
            <div className="flex flex-col gap-2 p-3">
              <div><button type="button" onClick={() => { app.setClient(c.id); app.navigate("pagina-do-cliente", c.id); }} className="text-left text-lg font-semibold hover:text-link">{c.name}</button><p className="text-muted">{c.segment}</p></div>
              <p className="flex gap-1.5"><Badge>{open} {open === 1 ? "tarefa aberta" : "tarefas abertas"}</Badge><Badge tone="tint">{workedDays(c.id, "mes")} dias no mês</Badge></p>
              <Button variant={done ? "secondary" : "primary"} icon={done ? CheckIcon : undefined} aria-pressed={done} onClick={() => { workedToday[done ? "delete" : "add"](c.id); setTick((t) => t + 1); toast(done ? "Marcação de hoje retirada." : `Marcado: trabalhou hoje em ${c.name}.`); }}>{done ? "Trabalhado hoje" : "Trabalhei hoje"}</Button>
            </div>
          </article>
        );
      })}</Grid>
      <FormDialog open={form} title="Novo cliente" onClose={() => setForm(false)} initial={{}} fields={[{ key: "name", label: "Nome", required: true }, { key: "segment", label: "Segmento" }]} onSave={(v) => { gravarClienteNovo(addClient(v.name.trim(), v.segment.trim())); touch(); toast(real() ? "Cliente criado." : "Cliente de exemplo criado."); }} />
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
export function ScheduleScreen() {
  const app = useApp();
  const toast = useToast();
  const [tab, setTab] = useState("agendados");
  const [view, setView] = useState("lista");
  const [pick, setPick] = useState<string | null>(null);
  const posts = app.tasks.filter((t): t is PostTask => !!t.post && (app.client === "all" || t.client === app.client));
  const groups: Record<string, PostTask[]> = {
    agendados: posts.filter((t) => t.post.approval === "agendado"), aguardando: posts.filter((t) => t.post.approval === "aguardando"),
    atencao: posts.filter((t) => t.post.approval === "ajustes" || t.post.approval === "rascunho"), publicados: posts.filter((t) => t.post.approval === "publicado"),
  };
  const list = groups[tab], t = posts.find((x) => x.id === pick);
  const seed = t ? Number(t.id.slice(2)) : 1;
  return (
    <div className="flex flex-col gap-3">
      <Toolbar><span className="w-64 max-sm:w-full"><ClientSelect /></span><Segmented label="Modo de ver" value={view} onChange={setView} items={[{ id: "lista", name: "Cartões" }, { id: "calendario", name: "Calendário" }]} /></Toolbar>
      <Tabs label="Situação dos posts" value={tab} onChange={setTab} items={[["agendados", "Agendados"], ["aguardando", "Aguardando o cliente"], ["atencao", "Pedindo atenção"], ["publicados", "Publicados"]].map(([id, name]) => ({ id, name, count: groups[id].length }))} />
      {view === "calendario" ? <Calendar items={list.map((x) => ({ id: x.id, date: x.post.date, title: `${x.post.time} ${x.title}`, color: clientOf(x.client)?.color, onClick: () => setPick(x.id) }))} />
        : list.length === 0 ? <Card><EmptyState title="Nenhum post aqui" text="Os posts mudam de grupo conforme a aprovação." /></Card> : (
          <Grid min="15rem">{list.map((x) => (
            <article key={x.id} className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3">
              <div className="flex items-center gap-2"><NetLogo name={x.post.network} size={22} /><ApprovalBadge a={x.post.approval} /><span className="ml-auto text-xs text-muted">{dm(x.post.date)} {x.post.time}</span></div>
              <p className="font-medium">{x.title}</p>{x.client ? <span><ClientTag id={x.client} /></span> : null}
              {x.post.feedback ? <p className="rounded-lg bg-warn-bg px-2 py-1 text-xs text-warn">{x.post.feedback}</p> : null}
              <div className="mt-auto flex gap-2"><Button size="sm" onClick={() => app.openTask(x.id)}>Abrir tarefa</Button><Button size="sm" variant="ghost" onClick={() => setPick(x.id)}>{x.post.approval === "publicado" ? "Análise do post" : "Ver prévia"}</Button></div>
            </article>
          ))}</Grid>
        )}
      <Dialog open={!!t} onClose={() => setPick(null)} title={t?.post.approval === "publicado" ? "Análise do post" : "Prévia do post"}>
        {t ? <div className="flex flex-col gap-3">
          {t.post.approval === "publicado" ? <><div className="grid grid-cols-3 gap-2"><Stat label="Alcance" value={nf(series(seed, 1, 2400)[0])} delta="acima da média" good /><Stat label="Interações" value={nf(series(seed + 1, 1, 180)[0])} /><Stat label="Salvamentos" value={nf(series(seed + 2, 1, 32)[0])} /></div><Chart title="Alcance por dia desde a publicação" labels={["1º", "2º", "3º", "4º", "5º", "6º", "7º"]} series={[{ name: "Alcance por dia", values: [1400, 620, 290, 180, 120, 90, 70].map((v) => series(seed + v, 1, v)[0]) }]} /></> : null}
          {t.post.approval === "publicado" ? <AiAnalysis key={t.id} reach={series(seed, 1, 2400)[0]} engagement={(series(seed + 1, 1, 180)[0] / series(seed, 1, 2400)[0]) * 100} format={t.post.format} /> : null}
          <PostPreview client={t.client} post={t.post} title={t.title} />
          {t.post.approval !== "publicado" ? <form className="grid grid-cols-[1fr_1fr_auto] items-end gap-2" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); app.patchTask(t.id, { post: { ...t.post, date: String(f.get("data")), time: String(f.get("hora")) } }, "reagendou o post"); toast(real() ? "Post reagendado." : "Post reagendado (exemplo)."); }}>
            <Field label="Data">{(p) => <Input {...p} name="data" type="date" required defaultValue={t.post.date} />}</Field><Field label="Hora">{(p) => <Input {...p} name="hora" type="time" required defaultValue={t.post.time} />}</Field><Button type="submit">Reagendar</Button>
          </form> : null}
        </div> : null}
      </Dialog>
    </div>
  );
}

type Video = { id: number; name: string; size: string; source: string; client: string; dest: string; progress: number; transcript: string; url?: string; type?: string };
const DRIVE = [{ name: "video-do-drive-exemplo.mp4", size: "112.0 MB" }, { name: "depoimento-cliente-exemplo.mp4", size: "86.4 MB" }, { name: "tour-pela-loja-exemplo.mov", size: "203.1 MB" }, { name: "bastidores-gravacao-exemplo.mp4", size: "57.9 MB" }];
export const inboxRules: { dest: string; transcribe: boolean; list: string; owner: string; folder?: string } = { dest: "Criar tarefa de conteúdo", transcribe: true, list: "Máquina de Conteúdo", owner: "Carla Exemplo" };
export function VideoInbox() {
  const app = useApp();
  const toast = useToast();
  const [videos, setVideos] = useStored<Video[]>("videos", [{ id: 1, name: "bastidores-exemplo.mp4", size: "48.2 MB", source: "Google Drive", client: "bemviver", dest: "Criar tarefa de conteúdo", progress: 100, transcript: "Hoje vamos mostrar como é o primeiro atendimento aqui na clínica…" }]);
  const [open, setOpen] = useState<number | null>(1);
  const timers = useRef<number[]>([]);
    const [drive, setDrive] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const send = (v: Video) => {
    if (real()) return avisar("Enviar o vídeo ao destino ainda não funciona nesta interface. O vídeo continua na caixa.", "video-destino", 5_000);
    const file = { name: v.name, size: v.size, url: v.url, type: v.type ?? "video/mp4" };
    if (v.dest === "Arquivos do cliente") update(`arquivos:${v.client}`, real() ? [] : CLIENT_FILES, (list) => [file, ...list]);
    else if (v.dest === "Criativos de anúncio") update("criativos", CREATIVES, (list) => [...list, { id: Date.now(), client: v.client, title: v.name.replace(/\.[^.]+$/, ""), format: "Vídeo curto", net: "Meta", status: "rascunho", media: v.url ? [file] : undefined }]);
    else app.addTask({ title: `Post: ${v.name.replace(/\.[^.]+$/, "")}`, client: v.client, list: inboxRules.list, owners: [inboxRules.owner], format: "Vídeo curto", attachments: [file], post: { network: "Instagram", format: "Vídeo curto", caption: v.transcript, hashtags: "", date: addDays(TODAY, 3), time: "18:00", approval: "rascunho", media: v.url ? [file] : undefined } });
    setVideos((x) => x.filter((y) => y.id !== v.id));
    toast(`Vídeo enviado para: ${v.dest.toLowerCase()} (exemplo).`);
  };
  const add = (files: { name: string; size: string }[], source: string) => real() ? avisar("O envio de vídeos ainda não funciona nesta interface. Nada foi enviado.", "video-envio", 5_000) : files.forEach((f, i) => {
    const id = Date.now() + i;
    setVideos((v) => [{ id, ...f, source, client: app.client === "all" ? "" : app.client, dest: inboxRules.dest, progress: 0, transcript: "" }, ...v]);
    const timer = window.setInterval(() => setVideos((v) => v.map((x) => (x.id !== id || x.progress >= 100 ? x : { ...x, progress: x.progress + 20, transcript: x.progress + 20 >= 100 && inboxRules.transcribe ? "Transcrição de exemplo: texto que apareceria a partir do áudio do vídeo." : "" }))), 350);
    timers.current.push(timer);
    window.setTimeout(() => window.clearInterval(timer), 2500);
  });
  const set = (id: number, p: Partial<Video>) => setVideos((v) => v.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const shown = videos.filter((v) => app.client === "all" || !v.client || v.client === app.client);
  return (
    <div className="flex max-w-4xl flex-col gap-3">
      <Toolbar><span className="w-64 max-sm:w-full"><ClientSelect /></span><Button icon={Cloud} onClick={() => { setPicked([]); setDrive(true); }}>Importar do Google Drive</Button><Button variant="ghost" className="ml-auto" onClick={() => app.navigate("configuracoes-da-caixa")}>Configurações da caixa</Button></Toolbar>
      <FileDrop label="Enviar vídeos" accept="video/*" onFiles={(f) => add(f, "Upload")} />
      <Dialog open={drive} onClose={() => setDrive(false)} title={`Google Drive: ${inboxRules.folder ?? "Vídeos brutos (exemplo)"}`} footer={<><Button onClick={() => setDrive(false)}>Cancelar</Button><Button variant="primary" disabled={!picked.length} onClick={() => { add(DRIVE.filter((d) => picked.includes(d.name)), "Google Drive"); setDrive(false); }}>Importar {picked.length || ""}</Button></>}>
        <p className="mb-2 text-muted">Arquivos de exemplo. Nada é lido do seu Drive.</p>
        {DRIVE.map((d) => <div key={d.name} className="flex min-h-10 items-center gap-2 border-b border-line"><Checkbox label={d.name} checked={picked.includes(d.name)} onChange={(v) => setPicked(v ? [...picked, d.name] : picked.filter((x) => x !== d.name))} /><span className="ml-auto text-xs text-faint">{d.size}</span></div>)}
      </Dialog>
      {shown.length === 0 ? <Card><EmptyState icon={FileVideo} title="Caixa vazia" text="Envie um vídeo ou importe do Drive." /></Card> : shown.map((v) => (
        <Card key={v.id}>
          <div className="flex flex-wrap items-center gap-2"><FileVideo size={18} aria-hidden className="text-muted" /><p className="min-w-40 flex-1 truncate font-medium">{v.name}</p><span className="text-xs text-faint">{v.size}, {v.source}</span><DeleteButton label={`Excluir ${v.name}`} onConfirm={() => { excluirVideo(v); setVideos((x) => x.filter((y) => y.id !== v.id)); }} /></div>
          {v.progress < 100 ? <div className="mt-2"><Progress value={v.progress} label={`Enviando ${v.name}`} /><p className="text-xs text-muted">Enviando (simulação)… {v.progress}%</p></div> : (
            <div className="mt-2 grid items-end gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <Field label="Cliente">{(p) => <Select {...p} value={v.client} onChange={(e) => set(v.id, { client: e.target.value })}><option value="">Escolher cliente</option>{CLIENTS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}</Field>
              <Field label="Destino">{(p) => <Select {...p} value={v.dest} onChange={(e) => set(v.id, { dest: e.target.value })}>{["Criar tarefa de conteúdo", "Arquivos do cliente", "Criativos de anúncio"].map((d) => <option key={d}>{d}</option>)}</Select>}</Field>
              <Button variant="primary" disabled={!v.client} onClick={() => send(v)}>Enviar ao destino</Button>
            </div>
          )}
          {v.progress >= 100 ? <><Button size="sm" variant="ghost" icon={Wand2} className="mt-2" aria-expanded={open === v.id} onClick={() => setOpen(open === v.id ? null : v.id)}>Transcrição</Button>{open === v.id ? <Textarea aria-label={`Transcrição de ${v.name}`} value={v.transcript} placeholder="Sem transcrição" onChange={(e) => set(v.id, { transcript: e.target.value })} /> : null}</> : null}
        </Card>
      ))}
    </div>
  );
}

export function InboxSettings() {
  const toast = useToast();
  const app = useApp();
  const [v, setV] = useState({ ...inboxRules, folder: "Vídeos brutos (exemplo)", notify: true, max: "500" });
  return (
    <Card title="Regras da caixa de entrada" className="max-w-2xl">
      <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); Object.assign(inboxRules, v); toast("Configurações guardadas nesta sessão."); }}>
        <Field label="Pasta do Google Drive" hint="Demonstração: nada é lido do Drive.">{(p) => <Input {...p} value={v.folder} onChange={(e) => setV({ ...v, folder: e.target.value })} />}</Field>
        <Field label="Destino padrão">{(p) => <Select {...p} value={v.dest} onChange={(e) => setV({ ...v, dest: e.target.value })}>{["Criar tarefa de conteúdo", "Arquivos do cliente", "Criativos de anúncio"].map((d) => <option key={d}>{d}</option>)}</Select>}</Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Lista das novas tarefas">{(p) => <Select {...p} value={v.list} onChange={(e) => setV({ ...v, list: e.target.value })}>{app.spaces.flatMap((s) => s.folders.flatMap((f) => f.lists)).map((d) => <option key={d}>{d}</option>)}</Select>}</Field>
          <Field label="Responsável padrão">{(p) => <Select {...p} value={v.owner} onChange={(e) => setV({ ...v, owner: e.target.value })}>{PEOPLE.map((d) => <option key={d}>{d}</option>)}</Select>}</Field>
        </div>
        <Field label="Tamanho máximo por vídeo (MB)">{(p) => <Input {...p} type="number" min={1} value={v.max} onChange={(e) => setV({ ...v, max: e.target.value })} />}</Field>
        <Switch label="Transcrever automaticamente" checked={v.transcribe} onChange={(x) => setV({ ...v, transcribe: x })} />
        <Switch label="Avisar o responsável quando chegar vídeo" checked={v.notify} onChange={(x) => setV({ ...v, notify: x })} />
        <div className="flex gap-2"><Button type="submit" variant="primary">Salvar</Button><Button onClick={() => app.navigate("caixa-de-videos")}>Voltar à caixa</Button></div>
      </form>
    </Card>
  );
}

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
