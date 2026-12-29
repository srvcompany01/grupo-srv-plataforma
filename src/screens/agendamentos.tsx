"use client";

import { BarChart3, CalendarClock, ExternalLink, MoreHorizontal, Plus, RotateCcw, XCircle, Zap } from "lucide-react";
import { useState } from "react";
import { AiAnalysis, Calendar, Confirm, FormDialog, Grid, NetLogo, PostPreview, Toolbar } from "@/components/blocks";
import { Chart } from "@/components/blocks/chart";
import { useApp } from "@/components/shell/app-context";
import { ClientSelect } from "@/components/shell/ClientSelect";
import { Badge, ClientDot, ClientTag } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Checkbox, Field, Input } from "@/components/ui/field";
import { MenuItem, MenuSeparator, Popover } from "@/components/ui/menu";
import { Card, EmptyState, Stat } from "@/components/ui/states";
import { Segmented, Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { real } from "@/lib/dados-reais";
import { CLIENTS, clientOf, dm, nf, series, TODAY, type Task } from "@/lib/example";
import { useStored } from "@/lib/store";
import { ApprovalBadge } from "./tarefa";

type PostTask = Task & { post: NonNullable<Task["post"]> };
type Extra = { falhou?: boolean; alvos?: string[] };
const ALVOS = ["Instagram", "Facebook"];
const COLUNAS = [["atencao", "Pedindo atenção", "#d64545"], ["aguardando", "Aguardando o cliente", "#e08a00"], ["agendados", "Agendados", "#1d6fe0"], ["publicados", "Publicados", "#16a34a"]] as const;

const semente = (t: Task) => Number(t.id.replace(/\D/g, "")) || t.title.length;
const metricas = (t: Task) => ({ alcance: series(semente(t), 1, 2400)[0], interacoes: series(semente(t) + 1, 1, 180)[0], salvos: series(semente(t) + 2, 1, 32)[0] });
const nota = (t: Task) => { const m = metricas(t); return Math.min(10, Math.max(4, Math.round((m.interacoes / Math.max(1, m.alcance)) * 100))); };

export function ScheduleScreen() {
  const app = useApp();
  const toast = useToast();
  const [tab, setTab] = useState("agendados");
  const [view, setView] = useState("cartoes");
  const [pick, setPick] = useState<string | null>(null);
  const [novo, setNovo] = useState(false);
  const [quando, setQuando] = useState<string | null>(null);
  const [acao, setAcao] = useState<{ tipo: "agora" | "cancelar"; id: string } | null>(null);
  const posts = app.tasks.filter((t): t is PostTask => !!t.post && (app.client === "all" || t.client === app.client));
  // Demonstração: um post agendado aparece como "falhou ao publicar", para mostrar o "Tentar de novo".
  const exemploFalho = real() ? undefined : app.tasks.filter((t) => t.post?.approval === "rascunho").at(-1)?.id;
  const [extras, setExtras] = useStored<Record<string, Extra>>("agendamentos:extras", exemploFalho ? { [exemploFalho]: { falhou: true } } : {});
  const mudar = (id: string, x: Extra) => setExtras((a) => ({ ...a, [id]: { ...a[id], ...x } }));
  const falhou = (t: PostTask) => !!extras[t.id]?.falhou && t.post.approval !== "publicado";
  const alvos = (t: PostTask) => extras[t.id]?.alvos ?? (t.post.network === "Instagram" ? ["Instagram"] : [t.post.network]);
  const grupoDe = (t: PostTask) => (falhou(t) || t.post.approval === "ajustes" || t.post.approval === "rascunho" ? "atencao" : t.post.approval === "aguardando" ? "aguardando" : t.post.approval === "publicado" ? "publicados" : "agendados");
  const groups: Record<string, PostTask[]> = { agendados: [], aguardando: [], atencao: [], publicados: [] };
  posts.forEach((t) => groups[grupoDe(t)].push(t));
  Object.values(groups).forEach((g) => g.sort((a, b) => `${a.post.date}${a.post.time}`.localeCompare(`${b.post.date}${b.post.time}`)));
  const t = posts.find((x) => x.id === pick), r = posts.find((x) => x.id === quando), a = posts.find((x) => x.id === acao?.id);
  const patch = (x: PostTask, p: Partial<PostTask["post"]>, texto: string, aviso: string) => { app.patchTask(x.id, { post: { ...x.post, ...p } }, texto); toast(aviso); };
  const situacao = (x: PostTask) => (falhou(x) ? <Badge tone="bad">Falhou ao publicar</Badge> : <ApprovalBadge a={x.post.approval} />);

  const menu = (x: PostTask) => (
    <Popover role="menu" align="end" label="Ações do post" trigger={(p) => <IconButton {...p} icon={MoreHorizontal} label={`Ações de ${x.title}`} className="size-7" />}>
      {(close) => (<>
        <MenuItem icon={ExternalLink} onSelect={() => { close(); app.openTask(x.id); }}>Abrir post</MenuItem>
        {x.post.approval === "publicado" ? <MenuItem icon={BarChart3} onSelect={() => { close(); setPick(x.id); }}>Insights</MenuItem> : (<>
          <MenuSeparator />
          <MenuItem icon={CalendarClock} onSelect={() => { close(); setQuando(x.id); }}>Reagendar</MenuItem>
          {falhou(x) ? <MenuItem icon={RotateCcw} onSelect={() => { close(); mudar(x.id, { falhou: false }); patch(x, { approval: "agendado" }, "tentou publicar de novo", "Post de volta à fila de publicação (exemplo)."); }}>Tentar de novo</MenuItem> : null}
          <MenuItem icon={Zap} onSelect={() => { close(); setAcao({ tipo: "agora", id: x.id }); }}>Publicar agora</MenuItem>
          {x.post.approval === "agendado" ? <><MenuSeparator /><MenuItem icon={XCircle} onSelect={() => { close(); setAcao({ tipo: "cancelar", id: x.id }); }}>Cancelar agendamento</MenuItem></> : null}
        </>)}
      </>)}
    </Popover>
  );
  const links = (x: PostTask) => (x.post.approval === "publicado" ? <p className="flex flex-wrap gap-2 text-xs">{alvos(x).map((n) => <a key={n} href={`https://www.${n.toLowerCase().includes("facebook") ? "facebook" : "instagram"}.com`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-link hover:underline">{n}<ExternalLink size={11} aria-hidden /></a>)}</p> : null);
  const resumo = (x: PostTask) => { if (x.post.approval !== "publicado") return null; const m = metricas(x); return (
    <p className="flex flex-wrap items-center gap-2 text-xs text-muted"><span>{nf(m.alcance)} de alcance</span><span>{nf(m.interacoes)} interações</span><Badge tone="tint">Nota {nota(x)}</Badge><button type="button" className="inline-flex items-center gap-1 font-medium text-link hover:underline" onClick={() => setPick(x.id)}><BarChart3 size={11} aria-hidden />Insights</button></p>
  ); };
  const cartao = (x: PostTask) => (
    <article key={x.id} className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3">
      <div className="flex items-center gap-2"><NetLogo name={x.post.network} size={22} />{situacao(x)}<span className="ml-auto text-xs text-muted">{dm(x.post.date)} {x.post.time}</span>{menu(x)}</div>
      <p className="font-medium">{x.title}</p>{x.client ? <span><ClientTag id={x.client} /></span> : null}
      <p className="text-xs text-muted">{x.post.format} · {alvos(x).join(" + ")}</p>
      {falhou(x) ? <p className="rounded-lg bg-warn-bg px-2 py-1 text-xs text-warn">O Instagram recusou o arquivo (exemplo).</p> : x.post.feedback ? <p className="rounded-lg bg-warn-bg px-2 py-1 text-xs text-warn">{x.post.feedback}</p> : null}
      {resumo(x)}{links(x)}
      <div className="mt-auto flex gap-2"><Button size="sm" onClick={() => app.openTask(x.id)}>Abrir tarefa</Button><Button size="sm" variant="ghost" onClick={() => setPick(x.id)}>{x.post.approval === "publicado" ? "Análise do post" : "Ver prévia"}</Button></div>
    </article>
  );
  const list = groups[tab];

  return (
    <div className="flex flex-col gap-3">
      <Toolbar>
        <span className="w-64 max-sm:w-full"><ClientSelect /></span>
        <Segmented label="Modo de ver" value={view} onChange={setView} items={[{ id: "cartoes", name: "Cartões" }, { id: "lista", name: "Lista" }, { id: "kanban", name: "Kanban" }, { id: "calendario", name: "Calendário" }]} />
        <Button variant="primary" icon={Plus} className="ml-auto" onClick={() => setNovo(true)}>Novo post</Button>
      </Toolbar>
      <p className="text-xs text-muted">{groups.agendados.length} para sair · {groups.aguardando.length} com o cliente · {groups.atencao.length} pedindo atenção</p>
      {view === "cartoes" || view === "lista" ? <Tabs label="Situação dos posts" value={tab} onChange={setTab} items={[["agendados", "Agendados"], ["aguardando", "Aguardando o cliente"], ["atencao", "Pedindo atenção"], ["publicados", "Publicados"]].map(([id, name]) => ({ id, name, count: groups[id].length }))} /> : null}
      {view === "calendario" ? (<>
        <p className="flex flex-wrap gap-3 text-xs text-muted">{CLIENTS.filter((c) => posts.some((x) => x.client === c.id)).map((c) => <span key={c.id} className="flex items-center gap-1"><ClientDot id={c.id} />{c.name}</span>)}</p>
        <Calendar items={posts.map((x) => ({ id: x.id, date: x.post.date, title: `${x.post.time} ${x.title}`, color: clientOf(x.client)?.color, onClick: () => setPick(x.id) }))} />
      </>) : view === "kanban" ? (
        <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-4">
          {COLUNAS.map(([id, nome, cor]) => (
            <section key={id} aria-label={nome} className="flex min-w-0 flex-col gap-2 rounded-xl bg-subtle p-2">
              <h2 className="flex items-center gap-2 px-1 font-semibold"><span aria-hidden className="size-2.5 rounded-full" style={{ background: cor }} />{nome}<span className="ml-auto text-xs text-faint">{groups[id].length}</span></h2>
              {groups[id].length ? groups[id].map(cartao) : <p className="py-4 text-center text-xs text-muted">Nada aqui.</p>}
            </section>
          ))}
        </div>
      ) : list.length === 0 ? <Card><EmptyState title="Nenhum post aqui" text="Os posts mudam de grupo conforme a aprovação." /></Card>
        : view === "lista" ? (
          <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
            {list.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
                <span className="w-20 text-xs font-semibold tabular-nums">{dm(x.post.date)} {x.post.time}</span><NetLogo name={x.post.network} size={22} />
                <div className="min-w-40 flex-1"><button type="button" className="block max-w-full truncate text-left font-medium hover:text-link" onClick={() => app.openTask(x.id)}>{x.title}</button><p className="flex flex-wrap items-center gap-2 text-xs text-muted">{x.client ? <ClientTag id={x.client} /> : null}<span>{x.post.format}</span><span>{alvos(x).join(" + ")}</span></p>{resumo(x)}</div>
                {situacao(x)}{links(x)}{menu(x)}
              </li>
            ))}
          </ul>
        ) : <Grid min="15rem">{list.map(cartao)}</Grid>}

      <Dialog open={!!t} onClose={() => setPick(null)} title={t?.post.approval === "publicado" ? "Análise do post" : "Prévia do post"}>
        {t ? <div className="flex flex-col gap-3">
          {t.post.approval === "publicado" ? (<>
            <div className="grid grid-cols-3 gap-2"><Stat label="Alcance" value={nf(metricas(t).alcance)} delta="acima da média" good /><Stat label="Interações" value={nf(metricas(t).interacoes)} /><Stat label="Salvamentos" value={nf(metricas(t).salvos)} /></div>
            <p className="flex items-center gap-2 text-xs text-muted"><Badge tone="tint">Nota {nota(t)} de 10</Badge>comparado com os últimos posts do cliente (exemplo)</p>
            <Chart title="Alcance por dia desde a publicação" labels={["1º", "2º", "3º", "4º", "5º", "6º", "7º"]} series={[{ name: "Alcance por dia", values: [1400, 620, 290, 180, 120, 90, 70].map((v) => series(semente(t) + v, 1, v)[0]) }]} />
            <AiAnalysis key={t.id} reach={metricas(t).alcance} engagement={(metricas(t).interacoes / metricas(t).alcance) * 100} format={t.post.format} />
            <div className="grid gap-2 sm:grid-cols-2">{[["O que deu certo", "Abertura direta e legenda curta."], ["O que não deu certo", "Chamada para ação só no fim."], ["Replicar nos próximos", "Gancho nos 3 primeiros segundos."], ["Não replicar", "Texto pequeno sobre a imagem."]].map(([h, x]) => <div key={h} className="rounded-lg border border-line p-2"><p className="text-xs font-semibold">{h}</p><p className="text-xs text-muted">{x} (exemplo)</p></div>)}</div>
          </>) : null}
          <PostPreview client={t.client} post={t.post} title={t.title} />
          {t.post.approval !== "publicado" ? <div className="flex gap-2"><Button onClick={() => { setPick(null); setQuando(t.id); }}>Reagendar</Button><Button variant="ghost" onClick={() => { setPick(null); app.openTask(t.id); }}>Abrir tarefa</Button></div> : null}
        </div> : null}
      </Dialog>

      <Dialog open={!!r} onClose={() => setQuando(null)} title="Reagendar">
        {r ? <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); const redes = f.getAll("alvo").map(String); if (!redes.length) return toast("Escolha pelo menos uma rede."); mudar(r.id, { alvos: redes, falhou: false }); patch(r, { date: String(f.get("data")), time: String(f.get("hora")) }, "reagendou o post", "Post reagendado."); setQuando(null); }}>
          <div className="grid grid-cols-2 gap-2"><Field label="Dia">{(p) => <Input {...p} name="data" type="date" required defaultValue={r.post.date} />}</Field><Field label="Hora">{(p) => <Input {...p} name="hora" type="time" required defaultValue={r.post.time} />}</Field></div>
          <Redes inicial={alvos(r)} />
          <div className="flex justify-end gap-2"><Button onClick={() => setQuando(null)}>Voltar</Button><Button type="submit" variant="primary">Salvar novo horário</Button></div>
        </form> : null}
      </Dialog>

      <Confirm open={!!a && acao?.tipo === "agora"} title="Publicar agora?" text={a ? `Sai já em ${alvos(a).join(" e ")}, sem esperar o horário nem a aprovação do cliente.` : ""} action="Publicar agora" onClose={() => setAcao(null)}
        onConfirm={() => { if (a) { mudar(a.id, { falhou: false }); patch(a, { approval: "publicado", date: TODAY }, "publicou o post", "Post publicado (exemplo)."); } }} />
      <Confirm open={!!a && acao?.tipo === "cancelar"} title="Cancelar este agendamento?" text="O post continua salvo; ele só sai da fila de publicação." action="Cancelar agendamento" onClose={() => setAcao(null)}
        onConfirm={() => { if (a) patch(a, { approval: "rascunho" }, "cancelou o agendamento", "Agendamento cancelado."); }} />

      <FormDialog open={novo} title="Novo post" onClose={() => setNovo(false)} initial={{ format: "Imagem", date: TODAY, client: clientOf(app.client)?.name ?? CLIENTS[0]?.name ?? "" }}
        fields={[
          { key: "parent", label: "Tarefa-mãe (campanha ou tema)", options: ["Post avulso (sem tarefa-mãe)", ...app.tasks.filter((x) => !x.parent && !x.post).slice(0, 12).map((x) => x.title)] },
          { key: "client", label: "Cliente", type: "select", options: CLIENTS.map((c) => c.name), required: true },
          { key: "title", label: "Título", required: true },
          { key: "format", label: "Formato", options: ["Imagem", "Carrossel", "Vídeo curto", "Story"] },
          { key: "date", label: "Data prevista", type: "date", required: true },
        ]}
        onSave={(v) => {
          const mae = app.tasks.find((x) => !x.parent && x.title === v.parent);
          const id = app.addTask({ title: v.title.trim(), client: mae?.client || (CLIENTS.find((c) => c.name === v.client)?.id ?? ""), parent: mae?.id, list: mae?.list ?? "Máquina de Conteúdo", format: v.format || "Imagem", post: { network: "Instagram", format: v.format || "Imagem", caption: "", hashtags: "", date: v.date || TODAY, time: "18:00", approval: "rascunho" } });
          toast("Post criado em rascunho."); app.openTask(id);
        }} />
    </div>
  );
}

function Redes({ inicial }: { inicial: string[] }) {
  const [v, setV] = useState(inicial);
  return (
    <div className="flex flex-wrap gap-4">
      {ALVOS.map((n) => (<span key={n}><Checkbox label={n} checked={v.includes(n)} onChange={(on) => setV(on ? [...v, n] : v.filter((x) => x !== n))} />{v.includes(n) ? <input type="hidden" name="alvo" value={n} /> : null}</span>))}
    </div>
  );
}
