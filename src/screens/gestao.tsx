"use client";

import { ME } from "@/lib/profile";
import { corpoImportado, excluirArtigo, salvarArtigo } from "@/lib/dados-blog";
import { seisMeses } from "@/lib/dados-gerais";
import { idDaLista, real } from "@/lib/dados-reais";
import { Star, Diamond, Triangle } from "lucide-react";
import { download, toCsv } from "@/lib/files";
import { ArrowRight, Copy, FileText, MousePointer2, Pencil, PenLine, Plus, Square, StickyNote, Trash2, Type, History, Share2, Circle, CircleCheck } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "@/lib/cn";
import { addDays, brl, clientOf, CLIENTS, DEPARTMENTS, dm, hm, PEOPLE, series, TODAY } from "@/lib/example";
import { Avatar, Badge, ClientTag, Progress } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Checkbox, Field, Input, SearchInput, Select, Switch, Textarea } from "@/components/ui/field";
import { Card, EmptyState, Stat } from "@/components/ui/states";
import { Segmented, Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { useApp } from "@/components/shell/app-context";
import { ClientSelect } from "@/components/shell/ClientSelect";
import { Confirm, Crud, DeleteAction, FileDrop, FormDialog, Grid, NeedClient, RichEditor, Table, Toolbar } from "@/components/blocks";
import { read, touch, update, useStored } from "@/lib/store";
import { Newsletter } from "./newsletter";
import { ArtigoExtras } from "./artigo-extra";
import { Chart, HBars } from "@/components/blocks/chart";
import { copyText } from "./cliente";

const ClientBar = ({ children }: { children?: React.ReactNode }) => <Toolbar><span className="w-64 max-sm:w-full"><ClientSelect /></span>{children}</Toolbar>;

export function ManagementScreen() {
  const app = useApp();
  const [by, setBy] = useState("cliente");
  const tasks = app.tasks.filter((t) => app.client === "all" || t.client === app.client);
  const groups = by === "cliente" ? CLIENTS.filter((c) => app.client === "all" || c.id === app.client).map((c) => ({ id: c.id, name: c.name, list: tasks.filter((t) => t.client === c.id) })) : DEPARTMENTS.map((d) => ({ id: d, name: d, list: tasks.filter((t) => t.department === d) }));
  const late = (l: typeof tasks) => l.filter((t) => t.due && t.due < TODAY && t.status !== "publicado").length;
  return (
    <div className="flex flex-col gap-3">
      <ClientBar><Segmented label="Agrupar tarefas" value={by} onChange={setBy} items={[{ id: "cliente", name: "Por cliente" }, { id: "departamento", name: "Por departamento" }]} /></ClientBar>
      <Grid min="10rem"><Stat label="Tarefas" value={String(tasks.length)} /><Stat label="Abertas" value={String(tasks.filter((t) => t.status !== "publicado").length)} /><Stat label="Atrasadas" value={String(late(tasks))} /><Stat label="Entregues" value={String(tasks.filter((t) => t.status === "publicado").length)} /></Grid>
      <Table label="Tarefas agrupadas" rows={groups} columns={[
        { id: "n", name: by === "cliente" ? "Cliente" : "Departamento", render: (g) => g.name, sort: (g) => g.name },
        { id: "a", name: "Pendentes", align: "right", render: (g) => g.list.filter((t) => t.status === "pendente").length },
        { id: "p", name: "Em progresso", align: "right", render: (g) => g.list.filter((t) => t.status === "progresso").length },
        { id: "r", name: "Em aprovação", align: "right", render: (g) => g.list.filter((t) => t.status === "aprovacao").length },
        { id: "f", name: "Publicadas", align: "right", render: (g) => g.list.filter((t) => t.status === "publicado").length },
        { id: "l", name: "Atrasadas", align: "right", render: (g) => <span className={late(g.list) ? "font-semibold text-bad" : ""}>{late(g.list)}</span>, sort: (g) => late(g.list) },
        { id: "t", name: "Total", align: "right", render: (g) => g.list.length, sort: (g) => g.list.length },
      ]} />
      <Card title="Tarefas abertas"><HBars rows={groups.map((g) => ({ label: g.name, value: g.list.filter((t) => t.status !== "publicado").length }))} /></Card>
    </div>
  );
}

type Project = { id: string; name: string; client: string; progress: number; focus: string; owner: string; hours: number[]; due: string; state: string; steps: { title: string; done: boolean }[] };
const AREAS = ["Social e conteúdo", "Tráfego pago", "Gestão"];
const STATES = ["No prazo", "Em risco", "Atrasado", "Concluído"];
const steps = (done: number) => ["Briefing aprovado", "Planejamento", "Produção", "Revisão do cliente", "Entrega final"].map((title, i) => ({ title, done: i < done }));
const PROJECTS: Project[] = [
  { id: "p1", name: "Campanha de verão", client: "horizonte", progress: 68, focus: "Criativos e verba", owner: "Carla Exemplo", hours: [14, 9, 3], due: "2027-01-15", state: "No prazo", steps: steps(3) },
  { id: "p2", name: "Matrículas 2027", client: "bemviver", progress: 41, focus: "Funil de captação", owner: "Ana Exemplo", hours: [6, 18, 5], due: "2027-01-31", state: "Em risco", steps: steps(2) },
  { id: "p3", name: "Novo site e blog", client: "solar", progress: 85, focus: "Conteúdo e SEO", owner: "Diego Exemplo", hours: [22, 0, 4], due: "2026-12-30", state: "No prazo", steps: steps(4) },
  { id: "p4", name: "Reposicionamento da marca", client: "lume", progress: 12, focus: "Estratégia", owner: "Bruno Exemplo", hours: [3, 0, 7], due: "2027-03-01", state: "Atrasado", steps: steps(1) },
];
const stateTone = (s: string) => (s === "No prazo" || s === "Concluído" ? "ok" : s === "Em risco" ? "warn" : "bad");

function ProjectsReport({ open, onClose, list }: { open: boolean; onClose: () => void; list: Project[] }) {
  const hours = (p: Project) => p.hours.reduce((a, b) => a + b, 0);
  const done = (p: Project) => `${p.steps.filter((s) => s.done).length} de ${p.steps.length}`;
  const exportCsv = () => download("relatorio-de-projetos.csv", toCsv([["Projeto", "Cliente", "Situação", "Andamento (%)", "Etapas", "Horas", "Entrega", "Responsável"], ...list.map((p) => [p.name, clientOf(p.client)?.name ?? "", p.state, p.progress, done(p), hours(p), dm(p.due), p.owner])]), "text/csv;charset=utf-8");
  return (
    <Dialog open={open} onClose={onClose} title="Relatório de projetos" variant="wide" footer={<><Button onClick={exportCsv}>Exportar CSV</Button><Button onClick={() => window.print()}>Imprimir ou salvar em PDF</Button><Button variant="primary" onClick={onClose}>Fechar</Button></>}>
      <div data-print className="flex flex-col gap-3">
        <h3 className="hidden text-lg font-semibold print:block">Grupo SRV: relatório de projetos, {new Date().toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</h3>
        <Grid min="9rem"><Stat label="Projetos" value={String(list.length)} /><Stat label="No prazo" value={String(list.filter((p) => p.state === "No prazo" || p.state === "Concluído").length)} /><Stat label="Em risco ou atrasados" value={String(list.filter((p) => p.state === "Em risco" || p.state === "Atrasado").length)} /><Stat label="Horas investidas" value={`${list.reduce((a, p) => a + hours(p), 0)} h`} /></Grid>
        <Table label="Projetos" rows={list} columns={[{ id: "n", name: "Projeto", render: (p) => p.name, sort: (p) => p.name }, { id: "c", name: "Cliente", render: (p) => clientOf(p.client)?.name }, { id: "s", name: "Situação", render: (p) => p.state }, { id: "a", name: "Andamento", align: "right", render: (p) => `${p.progress}%`, sort: (p) => p.progress }, { id: "e", name: "Etapas", align: "right", render: done }, { id: "h", name: "Horas", align: "right", render: (p) => hours(p), sort: (p) => hours(p) }, { id: "d", name: "Entrega", render: (p) => dm(p.due), sort: (p) => p.due }]} />
        <Card title="Andamento"><HBars format={(n) => `${n}%`} rows={list.map((p) => ({ label: p.name, value: p.progress }))} /></Card>
      </div>
    </Dialog>
  );
}

/**
 * Com o banco, cada tarefa da lista de projetos é um projeto e as subtarefas são as etapas.
 * Foco, entrega por área e situação escolhida à mão ainda não têm onde ser gravados.
 */
function ProjetosGravados({ listaId }: { listaId: string }) {
  const app = useApp();
  const [report, setReport] = useState(false);
  const nome = app.spaces.flatMap((s) => s.folders.flatMap((f) => f.lists)).find((l) => idDaLista(l) === listaId);
  const list: Project[] = app.tasks.filter((t) => t.list === nome && (app.client === "all" || t.client === app.client)).map((t) => {
    const subs = app.childrenOf(t.id), feitas = subs.filter((s) => s.status === "publicado").length;
    const progress = t.status === "publicado" ? 100 : subs.length ? Math.round((feitas / subs.length) * 100) : 0;
    const seconds = [t, ...subs].reduce((a, x) => a + x.seconds, 0);
    return { id: t.id, name: t.title, client: t.client, progress, focus: "", owner: t.owners[0] ?? "", hours: [Math.round(seconds / 360) / 10], due: t.due, state: progress === 100 ? "Concluído" : t.due && t.due < TODAY ? "Atrasado" : "No prazo", steps: subs.map((s) => ({ title: s.title, done: s.status === "publicado" })) };
  });
  return (
    <div className="flex flex-col gap-3">
      <ClientBar><Button variant="primary" icon={Plus} className="ml-auto" onClick={() => app.openCreate(nome)}>Novo projeto</Button><Button onClick={() => setReport(true)}>Relatório de projetos</Button>{nome ? <Button onClick={() => app.navigate("lista", nome)}>Abrir como lista</Button> : null}</ClientBar>
      <ProjectsReport open={report} onClose={() => setReport(false)} list={list} />
      {list.length === 0 ? <Card><EmptyState title="Sem projetos" text="Crie um projeto ou mude o cliente escolhido." /></Card> : <Grid min="18rem">{list.map((p) => (
        <Card key={p.id} title={p.name} action={<Badge tone={stateTone(p.state)}>{p.state}</Badge>}>
          <div className="flex items-center justify-between">{p.client ? <ClientTag id={p.client} /> : <span className="text-muted">Sem cliente</span>}{p.owner ? <Avatar name={p.owner} /> : null}</div>
          <div className="mt-2 flex items-center gap-2"><Progress value={p.progress} label={`Andamento de ${p.name}`} /><span className="tabular-nums">{p.progress}%</span></div>
          <p className="mt-2 text-xs text-muted">{p.due ? `Entrega ${dm(p.due)}, ` : ""}{hm(p.hours[0] * 3600)} investidas</p>
          <Button size="sm" className="mt-2" onClick={() => app.openTask(p.id)}>Abrir projeto</Button>
        </Card>
      ))}</Grid>}
    </div>
  );
}

export function ProjectsScreen({ listaId }: { listaId?: string }) {
  return listaId ? <ProjetosGravados listaId={listaId} /> : <ProjetosDeExemplo />;
}

function ProjetosDeExemplo() {
  const app = useApp();
  const [report, setReport] = useState(false);
  const [projects, setProjects] = useStored("projetos", PROJECTS);
  const [openId, setOpenId] = useState<string | null>(null);
  const [form, setForm] = useState(false);
  const [drop, setDrop] = useState(false);
  const [step, setStep] = useState("");
  const list = projects.filter((p) => app.client === "all" || p.client === app.client);
  const open = projects.find((p) => p.id === openId);
  const set = (patch: Partial<Project>) => setProjects((l) => l.map((x) => (x.id === openId ? { ...x, ...patch } : x)));
  const tasks = open ? app.tasks.filter((t) => t.client === open.client && t.status !== "publicado") : [];
  return (
    <div className="flex flex-col gap-3">
      <ClientBar><Button variant="primary" icon={Plus} className="ml-auto" onClick={() => setForm(true)}>Novo projeto</Button><Button onClick={() => setReport(true)}>Relatório de projetos</Button></ClientBar>
      <ProjectsReport open={report} onClose={() => setReport(false)} list={list} />
      {list.length === 0 ? <Card><EmptyState title="Sem projetos" text="Este cliente não tem projetos abertos." /></Card> : <>
        <Grid min="18rem">{list.map((p) => (
          <Card key={p.id} title={p.name} action={<Badge tone={stateTone(p.state)}>{p.state}</Badge>}>
            <div className="flex items-center justify-between"><ClientTag id={p.client} /><Avatar name={p.owner} /></div>
            <p className="mt-2"><span className="text-muted">Foco:</span> {p.focus}</p>
            <div className="mt-2 flex items-center gap-2"><Progress value={p.progress} label={`Andamento de ${p.name}`} /><span className="tabular-nums">{p.progress}%</span></div>
            <p className="mt-2 text-xs text-muted">Entrega {dm(p.due)}, {hm(p.hours.reduce((a, b) => a + b, 0) * 3600)} investidas</p>
            <Button size="sm" className="mt-2" onClick={() => setOpenId(p.id)}>Abrir projeto</Button>
          </Card>
        ))}</Grid>
        <Card title="Tempo investido por área"><HBars format={(n) => `${n} h`} rows={AREAS.map((a, i) => ({ label: a, value: list.reduce((s, p) => s + p.hours[i], 0) }))} /></Card>
      </>}
      <Dialog open={!!open} onClose={() => setOpenId(null)} title={open?.name ?? "Projeto"} variant="wide" footer={<><Button variant="danger" icon={Trash2} onClick={() => setDrop(true)}>Excluir projeto</Button><Button variant="primary" onClick={() => setOpenId(null)}>Concluir</Button></>}>
        {open ? <div className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nome">{(p) => <Input {...p} value={open.name} onChange={(e) => set({ name: e.target.value })} />}</Field>
            <Field label="Cliente">{(p) => <Select {...p} value={open.client} onChange={(e) => set({ client: e.target.value })}>{CLIENTS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}</Field>
            <Field label="Foco">{(p) => <Input {...p} value={open.focus} onChange={(e) => set({ focus: e.target.value })} />}</Field>
            <Field label="Responsável">{(p) => <Select {...p} value={open.owner} onChange={(e) => set({ owner: e.target.value })}>{PEOPLE.map((x) => <option key={x}>{x}</option>)}</Select>}</Field>
            <Field label="Entrega">{(p) => <Input {...p} type="date" value={open.due} onChange={(e) => set({ due: e.target.value })} />}</Field>
            <Field label="Situação">{(p) => <Select {...p} value={open.state} onChange={(e) => set({ state: e.target.value })}>{STATES.map((x) => <option key={x}>{x}</option>)}</Select>}</Field>
          </div>
          <Field label={`Andamento: ${open.progress}%`}>{(p) => <input {...p} type="range" min={0} max={100} value={open.progress} onChange={(e) => set({ progress: Number(e.target.value) })} className="w-full accent-[var(--action)]" />}</Field>
          <Card title="Etapas">
            {open.steps.map((s, i) => <div key={i} className="flex min-h-9 items-center gap-2"><Checkbox label={s.title} checked={s.done} onChange={(done) => set({ steps: open.steps.map((x, j) => (j === i ? { ...x, done } : x)) })} /><IconButton icon={Trash2} size={14} label={`Remover etapa ${s.title}`} className="ml-auto" onClick={() => set({ steps: open.steps.filter((_, j) => j !== i) })} /></div>)}
            <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (step.trim()) { set({ steps: [...open.steps, { title: step.trim(), done: false }] }); setStep(""); } }}><Input aria-label="Nova etapa" placeholder="Nova etapa" value={step} onChange={(e) => setStep(e.target.value)} /><Button type="submit" icon={Plus}>Adicionar</Button></form>
          </Card>
          <Card title="Tempo investido (horas)"><div className="grid gap-3 sm:grid-cols-3">{AREAS.map((a, i) => <Field key={a} label={a}>{(p) => <Input {...p} type="number" min={0} value={open.hours[i]} onChange={(e) => set({ hours: open.hours.map((h, j) => (j === i ? Number(e.target.value) : h)) })} />}</Field>)}</div></Card>
          <Card title="Tarefas abertas do cliente">{tasks.length ? <ul className="divide-y divide-line">{tasks.slice(0, 6).map((t) => <li key={t.id} className="flex items-center gap-2 py-1.5"><button type="button" onClick={() => app.openTask(t.id)} className="min-w-0 flex-1 truncate text-left hover:text-link">{t.title}</button><span className="tabular-nums text-muted">{dm(t.due)}</span></li>)}</ul> : <p className="text-muted">Nenhuma tarefa aberta.</p>}</Card>
        </div> : null}
      </Dialog>
      <FormDialog open={form} title="Novo projeto" saveLabel="Criar projeto" onClose={() => setForm(false)} initial={{ client: clientOf(app.client)?.name ?? CLIENTS[0].name, due: addDays(TODAY, 30) }}
        fields={[{ key: "name", label: "Nome", required: true }, { key: "client", label: "Cliente", type: "select", options: CLIENTS.map((c) => c.name) }, { key: "focus", label: "Foco" }, { key: "owner", label: "Responsável", type: "select", options: PEOPLE }, { key: "due", label: "Entrega", type: "date", required: true }]}
        onSave={(v) => { const id = `p${Date.now()}`; setProjects((l) => [...l, { id, name: v.name, client: CLIENTS.find((c) => c.name === v.client)!.id, focus: v.focus, owner: v.owner, due: v.due, progress: 0, hours: [0, 0, 0], state: "No prazo", steps: steps(0) }]); setOpenId(id); }} />
      <Confirm open={drop} title="Excluir projeto" text={`Excluir “${open?.name ?? ""}”?`} action="Excluir" onClose={() => setDrop(false)} onConfirm={() => { setProjects((l) => l.filter((x) => x.id !== openId)); setOpenId(null); }} />
    </div>
  );
}

type Money = { id: string; date: string; desc: string; type: "Entrada" | "Despesa"; value: number; client: string; status?: "Pago" | "Pendente" };
const MONEY: Money[] = [
  ...CLIENTS.map((c, i) => ({ id: `e${i}`, status: (i > 3 ? "Pendente" : "Pago") as "Pago" | "Pendente", date: `2026-12-${String(5 + i).padStart(2, "0")}`, desc: `Mensalidade ${c.name}`, type: "Entrada" as const, value: c.plan, client: c.id })),
  { id: "d1", date: "2026-12-05", desc: "Salários da equipe", type: "Despesa", value: 9800, client: "" }, { id: "d2", date: "2026-12-10", desc: "Ferramentas e assinaturas", type: "Despesa", value: 740, client: "" },
  { id: "d3", status: "Pendente", date: "2026-12-12", desc: "Freelancer de vídeo", type: "Despesa", value: 900, client: "horizonte" }, { id: "d4", status: "Pendente", date: "2026-12-20", desc: "Deslocamento para gravação", type: "Despesa", value: 180, client: "bemviver" },
];
export function FinanceScreen() {
  const app = useApp();
  const [items, setItems] = useStored("financeiro", MONEY);
  const [editId, setEditId] = useState<string | null>(null);
  const [drop, setDrop] = useState<Money | null>(null);
  const [tab, setTab] = useState("entradas");
  const [form, setForm] = useState(false);
  const [v, setV] = useState({ desc: "", value: "", type: "Entrada", client: "", date: TODAY, status: "Pago" });
  const list = items.filter((x) => app.client === "all" || x.client === app.client);
  const total = (t: string, l = list) => l.filter((x) => x.type === t).reduce((a, x) => a + x.value, 0);
  const income = total("Entrada"), expense = total("Despesa"), balance = income - expense;
  const meses = real() ? seisMeses(items) : { labels: ["Jul", "Ago", "Set", "Out", "Nov", "Dez"], entradas: [...series(1, 5, 15800, 0.08), total("Entrada", items)], despesas: [...series(2, 5, 11200, 0.08), total("Despesa", items)] };
  const margins = CLIENTS.filter((c) => app.client === "all" || c.id === app.client).map((c) => { const own = items.filter((x) => x.client === c.id); const inc = total("Entrada", own), out = total("Despesa", own) + c.plan * 0.45; return { id: c.id, name: c.name, inc, out, margin: inc ? ((inc - out) / inc) * 100 : 0 }; });
  return (
    <div className="flex flex-col gap-3">
      <ClientBar><Button variant="primary" icon={Plus} className="ml-auto" onClick={() => { setEditId(null); setV({ desc: "", value: "", type: "Entrada", client: "", date: TODAY, status: "Pago" }); setForm(true); }}>Novo lançamento</Button></ClientBar>
      <Grid min="11rem"><Stat label="Entradas" value={brl(income)} /><Stat label="Despesas" value={brl(expense)} /><Stat label="Saldo" value={brl(balance)} delta={balance >= 0 ? "Positivo" : "Negativo"} good={balance >= 0} /><Stat label="Margem" value={income ? `${Math.round((balance / income) * 100)}%` : "—"} /></Grid>
      <Grid min="11rem"><Stat label="A receber (pendente)" value={brl(total("Entrada", list.filter((x) => x.status === "Pendente")))} /><Stat label="A pagar (pendente)" value={brl(total("Despesa", list.filter((x) => x.status === "Pendente")))} /></Grid>
      <Card title="Entradas e despesas por mês"><Chart title="Entradas e despesas" type="bar" format={brl} labels={meses.labels} series={[{ name: "Entradas", values: meses.entradas }, { name: "Despesas", values: meses.despesas }]} /></Card>
      <Tabs label="Lançamentos e margens" value={tab} onChange={setTab} items={[{ id: "entradas", name: "Entradas" }, { id: "despesas", name: "Despesas" }, { id: "pendentes", name: "Pendentes" }, { id: "margens", name: "Margens" }]} />
      {tab !== "margens" ? <Table label={tab} rows={list.filter((x) => (tab === "pendentes" ? x.status === "Pendente" : x.type === (tab === "entradas" ? "Entrada" : "Despesa")))} columns={[{ id: "d", name: "Descrição", render: (r) => r.desc, sort: (r) => r.desc }, { id: "c", name: "Cliente", render: (r) => (r.client ? <ClientTag id={r.client} /> : "Geral") }, { id: "dt", name: "Data", render: (r) => dm(r.date), sort: (r) => r.date }, { id: "v", name: "Valor", align: "right", render: (r) => brl(r.value), sort: (r) => r.value }, { id: "ty", name: "Tipo", render: (r) => r.type }, { id: "st", name: "Situação", render: (r) => (r.status === "Pendente" ? <Button size="sm" onClick={() => setItems(items.map((x) => (x.id === r.id ? { ...x, status: "Pago" } : x)))}>Pendente: marcar como pago</Button> : <Badge tone="ok">Pago</Badge>), sort: (r) => r.status ?? "Pago" }, { id: "x", name: "Ações", align: "right", render: (r) => <span className="inline-flex gap-0.5"><IconButton icon={Pencil} label={`Editar ${r.desc}`} onClick={() => { setEditId(r.id); setV({ desc: r.desc, value: String(r.value), type: r.type, client: r.client, date: r.date, status: r.status ?? "Pago" }); setForm(true); }} /><IconButton icon={Trash2} label={`Excluir ${r.desc}`} onClick={() => setDrop(r)} /></span> }]} />
        : <Table label="Margem por cliente" rows={margins} columns={[{ id: "n", name: "Cliente", render: (r) => r.name }, { id: "i", name: "Receita", align: "right", render: (r) => brl(r.inc), sort: (r) => r.inc }, { id: "o", name: "Custo estimado", align: "right", render: (r) => brl(r.out) }, { id: "m", name: "Margem", align: "right", render: (r) => <span className={r.margin < 20 ? "font-semibold text-bad" : ""}>{Math.round(r.margin)}%</span>, sort: (r) => r.margin }]} />}
      <Dialog open={form} onClose={() => setForm(false)} title={editId ? "Editar lançamento" : "Novo lançamento"} footer={<><Button onClick={() => setForm(false)}>Cancelar</Button><Button variant="primary" disabled={!v.desc.trim() || !Number(v.value)} onClick={() => { const row = { desc: v.desc, type: v.type as Money["type"], value: Number(v.value), client: v.client, date: v.date || TODAY, status: v.status as Money["status"] }; setItems(editId ? items.map((x) => (x.id === editId ? { ...x, ...row } : x)) : [...items, { id: `n${Date.now()}`, ...row }]); setForm(false); setV({ desc: "", value: "", type: "Entrada", client: "", date: TODAY, status: "Pago" }); }}>Salvar</Button></>}>
        <div className="flex flex-col gap-3">
          <Field label="Tipo">{(p) => <Select {...p} value={v.type} onChange={(e) => setV({ ...v, type: e.target.value })}><option>Entrada</option><option>Despesa</option></Select>}</Field>
          <Field label="Descrição">{(p) => <Input {...p} value={v.desc} onChange={(e) => setV({ ...v, desc: e.target.value })} />}</Field>
          <Field label="Valor (R$)">{(p) => <Input {...p} type="number" min={0} value={v.value} onChange={(e) => setV({ ...v, value: e.target.value })} />}</Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Data">{(p) => <Input {...p} type="date" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} />}</Field>
            <Field label="Situação">{(p) => <Select {...p} value={v.status} onChange={(e) => setV({ ...v, status: e.target.value })}><option>Pago</option><option>Pendente</option></Select>}</Field>
          </div>
          <Field label="Cliente">{(p) => <Select {...p} value={v.client} onChange={(e) => setV({ ...v, client: e.target.value })}><option value="">Geral</option>{CLIENTS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}</Field>
        </div>
      </Dialog>
      <Confirm open={!!drop} title="Excluir lançamento" text={`Excluir “${drop?.desc ?? ""}”?`} action="Excluir" onClose={() => setDrop(null)} onConfirm={() => setItems((l) => l.filter((x) => x.id !== drop?.id))} />
    </div>
  );
}

/* ---------- Documentos ---------- */
type Note = { who: string; text: string; done: boolean };
type Version = { n: number; when: string; who: string; pages: Doc["pages"] };
type Doc = { id: string; title: string; client: string; updated: string; pages: { id: string; title: string; html: string; parent?: string }[]; comments?: Note[]; versions?: Version[]; access?: Record<string, string>; portal?: boolean; publicLink?: boolean; lists?: string[]; fav?: boolean; wiki?: boolean; archived?: boolean; private?: boolean; owner?: string; seen?: string };
export const DOCS: Doc[] = [
  { id: "d1", lists: ["Máquina de Conteúdo"], title: "Guia da marca", client: "aurora", updated: "2026-12-22", portal: true, comments: [{ who: "Bruno Exemplo", text: "Falta citar o horário de atendimento.", done: false }], pages: [{ id: "a", title: "Visão geral", html: "<h2>Quem somos</h2><p>Texto de exemplo sobre a marca.</p><ul><li>Acolhedora</li><li>Direta</li></ul>" }, { id: "b", title: "Tom de voz", html: "<p>Fale como quem atende no balcão. (exemplo)</p>" }] },
  { id: "d2", title: "Plano de mídia de janeiro", client: "bemviver", updated: "2026-12-23", portal: true, pages: [{ id: "a", title: "Plano", html: "<h2>Objetivo</h2><p>Gerar contatos para matrículas. (exemplo)</p>" }] },
  { id: "d3", lists: ["Máquina de Conteúdo"], title: "Processo de aprovação", client: "", updated: "2026-12-10", pages: [{ id: "a", title: "Passo a passo", html: "<ol><li>Criar o post</li><li>Enviar ao cliente</li><li>Agendar</li></ol>" }] },
];
const removeFrom = <T extends { id: string }>(list: T[], id: string) => { const i = list.findIndex((x) => x.id === id); if (i >= 0) list.splice(i, 1); touch(); };

export function DocsScreen() {
  const app = useApp();
  const [q, setQ] = useState("");
  const [drop, setDrop] = useState<Doc | null>(null);
  const [aba, setAba] = useState("todos");
  const [, setTick] = useState(0);
  const dono = (d: Doc) => d.owner ?? ME;
  const marcar = (d: Doc, p: Partial<Doc>) => { const i = DOCS.findIndex((x) => x.id === d.id); if (i >= 0) DOCS[i] = { ...d, ...p }; touch(); setTick((t) => t + 1); };
  const naAba = (d: Doc) => (aba === "arquivados" ? !!d.archived : !d.archived && (aba === "todos" || (aba === "meus" && dono(d) === ME) || (aba === "compartilhados" && dono(d) !== ME) || (aba === "privados" && !!d.private) || (aba === "favoritos" && !!d.fav)));
  const busca = (d: Doc) => `${d.title} ${(d.lists ?? []).join(" ")} ${clientOf(d.client)?.name ?? ""}`.toLowerCase().includes(q.toLowerCase());
  return (
    <div className="flex flex-col gap-3">
      <Tabs label="Filtro de documentos" value={aba} onChange={setAba} items={[["todos", "Todos os documentos"], ["meus", "Meus documentos"], ["compartilhados", "Compartilhado comigo"], ["privados", "Privados"], ["favoritos", "Favoritos"], ["arquivados", "Arquivados"]].map(([id, name]) => ({ id, name }))} />
      <ClientBar><SearchInput aria-label="Buscar documento, lista ou cliente" placeholder="Buscar documento" className="w-56 max-sm:w-full" value={q} onChange={(e) => setQ(e.target.value)} /><Button variant="primary" icon={Plus} className="ml-auto" onClick={() => app.navigate("editor-de-documento", "novo")}>Novo documento</Button></ClientBar>
      <Table label="Documentos" rows={DOCS.filter((d) => (app.client === "all" || !d.client || d.client === app.client) && naAba(d) && busca(d))} empty={aba === "favoritos" ? "Marque um documento com estrela para ele aparecer aqui." : "Nenhum documento aqui."} onOpen={(d) => app.navigate("editor-de-documento", d.id)}
        columns={[{ id: "f", name: "", label: "Favorito", render: (d) => <IconButton icon={Star} label={d.fav ? `Tirar ${d.title} dos favoritos` : `Favoritar ${d.title}`} aria-pressed={!!d.fav} className={cn("size-7", d.fav && "text-warn [&_svg]:fill-current")} onClick={() => marcar(d, { fav: !d.fav })} /> }, { id: "titulo", name: "Título", render: (d) => <span className="flex items-center gap-2"><FileText size={15} aria-hidden />{d.title || "Sem título"}{d.wiki ? <Badge tone="warn">Wiki</Badge> : null}</span>, sort: (d) => d.title }, { id: "l", name: "Localização", render: (d) => (d.lists?.length ? <span className="flex gap-1">{d.lists.map((l) => <button key={l} type="button" onClick={() => app.navigate("lista", l)}><Badge>{l}</Badge></button>)}</span> : "—") }, { id: "d", name: "Dono", render: (d) => dono(d), sort: dono }, { id: "vi", name: "Visto", render: (d) => (d.seen ? dm(d.seen) : "—") }, { id: "ac", name: "Acesso", render: (d) => (d.private ? "Só eu" : "Equipe toda") }, { id: "c", name: "Cliente", render: (d) => (d.client ? <ClientTag id={d.client} /> : "Interno") }, { id: "p", name: "Páginas", align: "right", render: (d) => d.pages.length }, { id: "u", name: "Atualizado", render: (d) => dm(d.updated), sort: (d) => d.updated },
          { id: "x", name: "Ações", align: "right", render: (d) => <IconButton icon={Trash2} label={`Excluir ${d.title}`} onClick={() => setDrop(d)} /> }]} />
      <Confirm open={!!drop} title="Excluir documento" text={`Excluir “${drop?.title ?? ""}”? Não dá para desfazer.`} action="Excluir" onClose={() => setDrop(null)} onConfirm={() => removeFrom(DOCS, drop!.id)} />
    </div>
  );
}

export function DocEditor() {
  const app = useApp();
  const toast = useToast();
  const [first] = useState<Doc>(() => {
    const [key, list] = app.param.split("|");
    return DOCS.find((d) => d.id === key || d.title === key)
      ?? (key || !DOCS.length ? { id: `d${Date.now()}`, title: !key || key === "novo" ? "Documento sem título" : key, client: "", updated: TODAY, lists: list ? [list] : [], pages: [{ id: "a", title: "Página 1", html: "" }] } : DOCS[0]);
  });
  const [doc, setDoc] = useState(first);
  const [page, setPage] = useState(first.pages[0].id);
  const [side, setSide] = useState("comentarios");
  const [text, setText] = useState("");
  const [share, setShare] = useState(false);
  const [drop, setDrop] = useState<"doc" | "page" | null>(null);
  const [rev, setRev] = useState(0);
  const [vincular, setVincular] = useState(false);
  useEffect(() => { const i = DOCS.findIndex((d) => d.id === first.id); if (i >= 0) DOCS[i].seen = TODAY; }, [first]);
  // Salva sozinho: um documento novo entra na lista na primeira alteração.
  useEffect(() => {
    const i = DOCS.findIndex((d) => d.id === doc.id);
    if (i >= 0 && DOCS[i] !== doc) DOCS[i] = doc;
    else if (i < 0 && doc !== first) DOCS.unshift(doc);
    else return;
    touch();
  }, [doc, first]);
  const change = (patch: Partial<Doc>) => setDoc((d) => ({ ...d, ...patch, updated: TODAY }));
  const versions = doc.versions ?? [], comments = doc.comments ?? [];
  const access: Record<string, string> = doc.access ?? { [ME]: "Pode editar", "Bruno Exemplo": "Pode editar", "Carla Exemplo": "Pode comentar", "Diego Exemplo": "Sem acesso" };
  const current = doc.pages.find((p) => p.id === page) ?? doc.pages[0];
  const setPageData = (patch: Partial<typeof current>) => setDoc((d) => ({ ...d, updated: TODAY, pages: d.pages.map((p) => (p.id === current.id ? { ...p, ...patch } : p)) }));
  return (
    <div className="flex flex-col gap-3">
      <Toolbar>
        <Input aria-label="Título do documento" value={doc.title} onChange={(e) => change({ title: e.target.value })} className="!w-80 text-base font-semibold max-sm:!w-full" />
        <span className="w-52"><Select aria-label="Cliente do documento" value={doc.client} onChange={(e) => change({ client: e.target.value })}><option value="">Interno</option>{CLIENTS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></span>
        <span className="text-xs text-faint">Salvo automaticamente</span>
        <span className="ml-auto flex flex-wrap gap-2"><Button variant="ghost" onClick={() => app.navigate("documentos")}>Todos os documentos</Button><IconButton icon={Star} label={doc.fav ? "Tirar dos favoritos" : "Favoritar"} aria-pressed={!!doc.fav} className={cn(doc.fav && "text-warn [&_svg]:fill-current")} onClick={() => change({ fav: !doc.fav })} /><Button aria-pressed={!!doc.wiki} onClick={() => change({ wiki: !doc.wiki })}>{doc.wiki ? "É wiki" : "Marcar como wiki"}</Button><Button onClick={() => setVincular(true)}>Listas{doc.lists?.length ? ` (${doc.lists.length})` : ""}</Button><Button onClick={() => { change({ archived: !doc.archived }); toast(doc.archived ? "Documento restaurado." : "Documento arquivado."); }}>{doc.archived ? "Desarquivar" : "Arquivar"}</Button><IconButton icon={Trash2} label="Excluir documento" onClick={() => setDrop("doc")} /><Button icon={History} onClick={() => { change({ versions: [{ n: versions.length + 1, when: "agora", who: "Ana Exemplo", pages: doc.pages }, ...versions] }); setSide("versoes"); toast("Versão guardada."); }}>Guardar versão</Button><Button variant="primary" icon={Share2} onClick={() => setShare(true)}>Compartilhar</Button></span>
      </Toolbar>
      <div className="grid items-start gap-3 lg:grid-cols-[13rem_minmax(0,1fr)_16rem]">
        <Card title="Subpáginas" action={<IconButton icon={Plus} label="Nova subpágina" onClick={() => { const id = `p${Date.now()}`; change({ pages: [...doc.pages, { id, title: `Página ${doc.pages.length + 1}`, html: "" }] }); setPage(id); }} />}>
          <ul className="-m-1">{doc.pages.flatMap((p) => (p.parent && doc.pages.some((x) => x.id === p.parent) ? [] : [p, ...doc.pages.filter((x) => x.parent === p.id)])).map((p) => <li key={p.id} className={p.parent ? "pl-4" : undefined}><button type="button" aria-current={p.id === current.id ? "page" : undefined} onClick={() => setPage(p.id)} className={cn("flex min-h-8 w-full items-center gap-2 rounded-lg px-2 text-left", p.id === current.id ? "bg-tint font-semibold text-tint-ink" : "hover:bg-hover")}><FileText size={14} aria-hidden /><span className="truncate">{p.title || "Sem título"}</span></button></li>)}</ul>
          <Button size="sm" variant="ghost" icon={Plus} className="mt-2" onClick={() => { const id = `p${Date.now()}`; change({ pages: [...doc.pages, { id, title: "Nova subpágina", html: "", parent: current.id }] }); setPage(id); }}>Subpágina dentro desta</Button>
          {doc.pages.length > 1 ? <Button size="sm" variant="ghost" icon={Trash2} className="mt-2" onClick={() => setDrop("page")}>Excluir subpágina</Button> : null}
        </Card>
        <div className="flex min-w-0 flex-col gap-2"><Input aria-label="Título da página" value={current.title} onChange={(e) => setPageData({ title: e.target.value })} /><RichEditor key={current.id + rev} label="Conteúdo da página" html={current.html} onChange={(html) => setPageData({ html })} /></div>
        <div>
          <Tabs label="Comentários e versões" value={side} onChange={setSide} items={[{ id: "comentarios", name: "Comentários", count: comments.filter((c) => !c.done).length }, { id: "versoes", name: "Versões", count: versions.length }]} />
          {side === "comentarios" ? (
            <div className="flex flex-col gap-2 pt-2">
              {comments.map((c, i) => <div key={i} className={cn("rounded-lg border border-line bg-surface p-2", c.done && "opacity-60")}><p className="text-xs font-semibold">{c.who}</p><p>{c.text}</p><Button size="sm" variant="ghost" icon={c.done ? CircleCheck : Circle} onClick={() => change({ comments: comments.map((x, j) => (j === i ? { ...x, done: !x.done } : x)) })}>{c.done ? "Resolvido" : "Resolver"}</Button></div>)}
              <Textarea aria-label="Novo comentário no documento" placeholder="Comentar" value={text} onChange={(e) => setText(e.target.value)} />
              <Button className="self-end" disabled={!text.trim()} onClick={() => { change({ comments: [...comments, { who: ME, text: text.trim(), done: false }] }); setText(""); }}>Comentar</Button>
            </div>
          ) : versions.length ? <ul className="divide-y divide-line">{versions.map((v) => <li key={v.n} className="flex items-center gap-2 py-2"><span className="min-w-0 flex-1"><span className="block font-medium">Versão {v.n}</span><span className="text-xs text-faint">{v.who}, {v.when}</span></span><Button size="sm" onClick={() => { change({ pages: v.pages }); setRev(rev + 1); toast(`Versão ${v.n} restaurada.`); }}>Restaurar</Button></li>)}</ul> : <p className="pt-3 text-muted">Nenhuma versão guardada.</p>}
        </div>
      </div>
      <Dialog open={share} onClose={() => setShare(false)} title="Compartilhar documento">
        <div className="flex flex-col gap-3">
          {PEOPLE.map((p) => <div key={p} className="flex items-center gap-2"><Avatar name={p} /><span className="min-w-0 flex-1 truncate">{p}</span><span className="w-40"><Select aria-label={`Acesso de ${p}`} value={access[p]} onChange={(e) => change({ access: { ...access, [p]: e.target.value } })}>{["Pode editar", "Pode comentar", "Só leitura", "Sem acesso"].map((a) => <option key={a}>{a}</option>)}</Select></span></div>)}
          <Field label="Quem pode ver este documento">{(p) => <Select {...p} value={doc.private ? "eu" : "equipe"} onChange={(e) => change({ private: e.target.value === "eu" })}><option value="equipe">Equipe toda (ou as pessoas acima)</option><option value="eu">Só eu</option></Select>}</Field>
          <Switch label="Mostrar no portal do cliente" checked={!!doc.portal} onChange={(portal) => change({ portal })} />
          {doc.portal && !doc.client ? <p className="text-warn">Escolha um cliente para o documento aparecer no portal.</p> : null}
          <Switch label="Qualquer pessoa com o link pode ler" checked={!!doc.publicLink} onChange={(publicLink) => change({ publicLink })} />
          {doc.publicLink ? <Button icon={Copy} onClick={() => copyText(`https://exemplo.com.br/doc/${doc.id}`, toast)}>Copiar link de exemplo</Button> : null}
        </div>
      </Dialog>
      <Dialog open={vincular} onClose={() => setVincular(false)} title="Vincular a listas" footer={<Button variant="primary" onClick={() => setVincular(false)}>Pronto</Button>}>
        {app.spaces.flatMap((s) => s.folders.flatMap((f) => f.lists.map((l) => ({ l, caminho: `${s.name} / ${f.name}` })))).map(({ l, caminho }) => <div key={`${caminho}/${l}`} className="flex min-h-9 items-center gap-2 border-b border-line last:border-0"><Checkbox label={l} checked={!!doc.lists?.includes(l)} onChange={(v) => change({ lists: v ? [...(doc.lists ?? []), l] : (doc.lists ?? []).filter((x) => x !== l) })} /><span className="ml-auto text-xs text-faint">{caminho}</span></div>)}
      </Dialog>
      <Confirm open={drop !== null} title={drop === "page" ? "Excluir subpágina" : "Excluir documento"} text={drop === "page" ? `Excluir “${current.title}”?` : `Excluir “${doc.title}”? Não dá para desfazer.`} action="Excluir" onClose={() => setDrop(null)}
        onConfirm={() => { if (drop === "page") { const pages = doc.pages.filter((p) => p.id !== current.id); change({ pages }); setPage(pages[0].id); } else { removeFrom(DOCS, doc.id); app.navigate("documentos"); } }} />
    </div>
  );
}

/* ---------- Quadros brancos ---------- */
type Item = { id: number; kind: "nota" | "caixa" | "elipse" | "losango" | "triangulo" | "texto" | "linha" | "traco"; x: number; y: number; text?: string; from?: number; to?: number; points?: string; color?: string; stroke?: string; size?: number; scale?: number };
type BoardDoc = { id: string; name: string; client: string; updated: string; items: Item[] };
const note = (id: number, x: number, y: number, text: string, color: string): Item => ({ id, kind: "nota", x, y, text, color });
const BOARDS: BoardDoc[] = [
  { id: "q1", name: "Fluxo de vendas", client: "horizonte", updated: "2026-12-22", items: [note(1, 60, 60, "Anúncio", "#fde68a"), { id: 2, kind: "caixa", x: 280, y: 80, text: "Conversa no WhatsApp" }, note(3, 520, 60, "Venda", "#bbf7d0"), { id: 4, kind: "linha", x: 0, y: 0, from: 1, to: 2 }, { id: 5, kind: "linha", x: 0, y: 0, from: 2, to: 3 }, { id: 6, kind: "texto", x: 80, y: 250, text: "Fluxo de exemplo" }] },
  { id: "q2", name: "Ideias de janeiro", client: "aurora", updated: "2026-12-20", items: [note(1, 80, 70, "Café da manhã", "#fde68a"), note(2, 260, 140, "Encomendas", "#fbcfe8"), note(3, 450, 80, "Bastidores", "#bfdbfe"), note(4, 320, 300, "Receita da semana", "#bbf7d0")] },
  { id: "q3", name: "Organograma de atendimento", client: "", updated: "2026-12-04", items: [{ id: 1, kind: "caixa", x: 380, y: 50, text: "Gestão" }, { id: 2, kind: "caixa", x: 180, y: 220, text: "Atendimento" }, { id: 3, kind: "caixa", x: 580, y: 220, text: "Conteúdo" }, { id: 4, kind: "linha", x: 0, y: 0, from: 1, to: 2 }, { id: 5, kind: "linha", x: 0, y: 0, from: 1, to: 3 }] },
];
export function BoardsScreen() {
  const app = useApp();
  const [drop, setDrop] = useState<BoardDoc | null>(null);
  const shown = BOARDS.filter((b) => app.client === "all" || !b.client || b.client === app.client);
  return (
    <div className="flex flex-col gap-3">
      <ClientBar><Button variant="primary" icon={Plus} className="ml-auto" onClick={() => app.navigate("editor-de-quadro", "novo")}>Novo quadro</Button></ClientBar>
      {!shown.length ? <Card><EmptyState title="Sem quadros" text="Crie o primeiro quadro." /></Card> : null}
      <Grid min="15rem">{shown.map((b) => (
        <div key={b.id} className="relative overflow-hidden rounded-xl border border-line bg-surface hover:border-line-strong">
          <button type="button" onClick={() => app.navigate("editor-de-quadro", b.id)} className="block w-full text-left">
            <svg aria-hidden viewBox="0 0 900 520" className="block h-28 w-full bg-subtle">{b.items.filter((i) => i.kind !== "linha" && i.kind !== "traco").map((i) => <rect key={i.id} x={i.x} y={i.y} width={140} height={80} rx={8} fill={i.kind === "nota" ? i.color : i.kind === "caixa" ? "var(--raised)" : "var(--line-strong)"} stroke="var(--line-strong)" strokeWidth={3} />)}</svg>
            <span className="block p-3 pr-12"><span className="block font-semibold">{b.name}</span><span className="text-xs text-muted">{clientOf(b.client)?.name ?? "Interno"}, {dm(b.updated)}</span></span>
          </button>
          <IconButton icon={Trash2} label={`Excluir quadro ${b.name}`} className="absolute bottom-2 right-2" onClick={() => setDrop(b)} />
        </div>
      ))}</Grid>
      <Confirm open={!!drop} title="Excluir quadro" text={`Excluir “${drop?.name ?? ""}”? Não dá para desfazer.`} action="Excluir" onClose={() => setDrop(null)} onConfirm={() => removeFrom(BOARDS, drop!.id)} />
    </div>
  );
}

const TOOLS = [["selecionar", "Selecionar e mover", MousePointer2], ["nota", "Nota adesiva", StickyNote], ["caixa", "Retângulo", Square], ["elipse", "Elipse", Circle], ["losango", "Losango", Diamond], ["triangulo", "Triângulo", Triangle], ["texto", "Texto", Type], ["linha", "Ligar dois itens", ArrowRight], ["traco", "Desenho livre", PenLine]] as const;
const W = 140, H = 80;
export function BoardEditor({ embedded }: { embedded?: { id: string; name: string } }) {
  const app = useApp();
  // Com o banco, o quadro de dentro da lista é gravado com ela (veja lib/dados-extras).
  const chaveDaLista = embedded && real() ? `quadro:${embedded.id.slice("lista:".length)}` : null;
  const [first] = useState<BoardDoc>(() => (embedded && chaveDaLista ? { ...embedded, client: "", updated: TODAY, items: read<Item[]>(chaveDaLista, []) } : BOARDS.find((b) => b.id === (embedded?.id ?? app.param))
    ?? (embedded ? { ...embedded, client: "", updated: TODAY, items: [] } : app.param === "novo" || !BOARDS.length ? { id: `q${Date.now()}`, name: "Quadro sem título", client: "", updated: TODAY, items: [] } : BOARDS[0])));
  const [name, setName] = useState(first.name);
  const [client, setClient] = useState(first.client);
  const [items, setItems] = useState<Item[]>(first.items);
  const [drop, setDrop] = useState(false);
  const [view, setView] = useState({ x: 0, y: 0, z: 1 });
  const pan = useRef<{ x: number; y: number } | null>(null);
  const hist = useRef<{ passado: Item[][]; futuro: Item[][]; ultimo: Item[]; pular: boolean }>({ passado: [], futuro: [], ultimo: first.items, pular: false });
  useEffect(() => {
    const h = hist.current;
    if (drag.current || draw.current || h.ultimo === items) return;
    if (h.pular) h.pular = false; else { h.passado = [...h.passado.slice(-49), h.ultimo]; h.futuro = []; }
    h.ultimo = items;
  }, [items]);
  const voltar = (frente: boolean) => { const h = hist.current; const de = frente ? h.futuro : h.passado; const alvo = de.pop(); if (!alvo) return; (frente ? h.passado : h.futuro).push(items); h.pular = true; setItems([...alvo]); setSel(null); };
  const mudarSel = (p: Partial<Item>) => setItems((l) => l.map((i) => (i.id === sel ? { ...i, ...p } : i)));
  useEffect(() => {
    if (chaveDaLista && !drag.current && !draw.current && read<Item[]>(chaveDaLista, []) !== items) update<Item[]>(chaveDaLista, [], () => items);
  }, [items, chaveDaLista]);
  // Salva sozinho: um quadro novo entra na lista na primeira alteração.
  useEffect(() => {
    if (chaveDaLista) return;
    const changed = name !== first.name || client !== first.client || items !== first.items;
    const i = BOARDS.findIndex((b) => b.id === first.id);
    if (i < 0 && !changed && !embedded) return;
    const next = { id: first.id, name, client, updated: changed ? TODAY : first.updated, items };
    if (i >= 0) { if (BOARDS[i].name === name && BOARDS[i].client === client && BOARDS[i].items === items) return; BOARDS[i] = next; } else BOARDS.unshift(next);
    touch();
  }, [name, client, items, first, chaveDaLista]);
  const [tool, setTool] = useState<string>("selecionar");
  const [sel, setSel] = useState<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: number; dx: number; dy: number } | null>(null);
  const draw = useRef<number | null>(null);
  const link = useRef<number | null>(null);
  const next = useRef(Math.max(99, ...first.items.map((i) => i.id)) + 1);
  const at = (e: PointerEvent) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse()); return { x: Math.round(p.x), y: Math.round(p.y) }; };
  const add = (i: Omit<Item, "id">) => { const id = next.current++; setItems((l) => [...l, { ...i, id }]); setSel(id); return id; };
  const create = (kind: "nota" | "caixa" | "elipse" | "losango" | "triangulo" | "texto", x: number, y: number) => { add({ kind, x, y, text: kind === "nota" ? "Nova nota" : kind === "texto" ? "Texto" : "Forma", color: kind === "nota" ? "#fde68a" : undefined }); setTool("selecionar"); };
  const down = (e: PointerEvent) => {
    if (tool === "mao") { svg.current!.setPointerCapture(e.pointerId); pan.current = { x: e.clientX, y: e.clientY }; return; }
    const p = at(e);
    const hit = Number((e.target as Element).closest("[data-id]")?.getAttribute("data-id")) || null;
    svg.current!.setPointerCapture(e.pointerId);
    if (tool === "selecionar") { setSel(hit); const it = items.find((i) => i.id === hit); if (it && it.kind !== "linha" && it.kind !== "traco") drag.current = { id: it.id, dx: p.x - it.x, dy: p.y - it.y }; }
    else if (tool === "traco") draw.current = add({ kind: "traco", x: 0, y: 0, points: `${p.x},${p.y}` });
    else if (tool === "linha") { if (!hit) return; if (link.current && link.current !== hit) { add({ kind: "linha", x: 0, y: 0, from: link.current, to: hit }); link.current = null; setTool("selecionar"); } else { link.current = hit; setSel(hit); } }
    else create(tool as "nota", p.x - W / 2, p.y - H / 2);
  };
  const move = (e: PointerEvent) => {
    if (pan.current) { const a = pan.current, escala = 900 / view.z / svg.current!.getBoundingClientRect().width; setView({ ...view, x: view.x - (e.clientX - a.x) * escala, y: view.y - (e.clientY - a.y) * escala }); pan.current = { x: e.clientX, y: e.clientY }; return; }
    const p = at(e);
    if (drag.current) { const d = drag.current; setItems((l) => l.map((i) => (i.id === d.id ? { ...i, x: p.x - d.dx, y: p.y - d.dy } : i))); }
    else if (draw.current) { const id = draw.current; setItems((l) => l.map((i) => (i.id === id ? { ...i, points: `${i.points} ${p.x},${p.y}` } : i))); }
  };
  const up = () => { const mexeu = drag.current || draw.current; drag.current = null; draw.current = null; pan.current = null; if (mexeu) setItems((l) => [...l]); };
  const remove = () => { setItems((l) => l.filter((i) => i.id !== sel && i.from !== sel && i.to !== sel)); setSel(null); };
  const onKey = (e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); voltar(e.shiftKey); return; }
    if (sel === null) return;
    if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); remove(); return; }
    const d: Record<string, [number, number]> = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] };
    if (d[e.key]) { e.preventDefault(); setItems((l) => l.map((i) => (i.id === sel ? { ...i, x: i.x + d[e.key][0], y: i.y + d[e.key][1] } : i))); }
  };
  const selected = items.find((i) => i.id === sel);
  const center = (id?: number) => { const i = items.find((x) => x.id === id); return i ? { x: i.x + W / 2, y: i.y + H / 2 } : null; };
  return (
    <div className="flex flex-col gap-3">
      {chaveDaLista ? <span className="text-xs text-faint">Salvo automaticamente nesta lista</span> : <Toolbar><Input aria-label="Nome do quadro" value={name} onChange={(e) => setName(e.target.value)} className="!w-64 font-semibold" /><span className="w-52"><Select aria-label="Cliente do quadro" value={client} onChange={(e) => setClient(e.target.value)}><option value="">Interno</option>{CLIENTS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></span><span className="text-xs text-faint">Salvo automaticamente</span>{embedded ? <Button variant="ghost" className="ml-auto" onClick={() => app.navigate("editor-de-quadro", first.id)}>Abrir em tela cheia</Button> : <><Button variant="ghost" className="ml-auto" onClick={() => app.navigate("quadros-brancos")}>Todos os quadros</Button><IconButton icon={Trash2} label="Excluir quadro" onClick={() => setDrop(true)} /></>}</Toolbar>}
      <Confirm open={drop} title="Excluir quadro" text={`Excluir “${name}”? Não dá para desfazer.`} action="Excluir" onClose={() => setDrop(false)} onConfirm={() => { removeFrom(BOARDS, first.id); app.navigate("quadros-brancos"); }} />
      <div role="toolbar" aria-label="Ferramentas do quadro" className="flex flex-wrap items-center gap-1 rounded-xl border border-line bg-surface p-1">
        {TOOLS.map(([id, label, icon]) => <IconButton key={id} icon={icon} label={label} active={tool === id} aria-pressed={tool === id} onClick={() => { setTool(id); link.current = null; }} />)}
        <Button size="sm" variant="ghost" aria-pressed={tool === "mao"} onClick={() => setTool(tool === "mao" ? "selecionar" : "mao")}>Mover a tela</Button>
        <Button size="sm" variant="ghost" icon={Plus} onClick={() => create("nota", 120, 140)}>Adicionar nota</Button>
        <Button size="sm" variant="ghost" onClick={() => voltar(false)}>Desfazer</Button><Button size="sm" variant="ghost" onClick={() => voltar(true)}>Refazer</Button>
        <Button size="sm" variant="ghost" aria-label="Diminuir zoom" onClick={() => setView({ ...view, z: Math.max(0.4, view.z / 1.25) })}>−</Button><span className="text-xs tabular-nums">{Math.round(view.z * 100)}%</span><Button size="sm" variant="ghost" aria-label="Aumentar zoom" onClick={() => setView({ ...view, z: Math.min(3, view.z * 1.25) })}>+</Button><Button size="sm" variant="ghost" onClick={() => setView({ x: 0, y: 0, z: 1 })}>Enquadrar tudo</Button>
        {selected && selected.kind !== "linha" ? <>
          <span role="group" aria-label="Preenchimento" className="flex gap-1">{["#fde68a", "#bbf7d0", "#bfdbfe", "#fbcfe8", "#ffffff"].map((c) => <button key={c} type="button" aria-label={`Preencher com ${c}`} onClick={() => mudarSel({ color: c })} className="size-5 rounded-full border border-line-strong" style={{ background: c }} />)}</span>
          <span role="group" aria-label="Cor do traço" className="flex gap-1">{["#1c1d22", "#d64545", "#1d6fe0", "#16a34a"].map((c) => <button key={c} type="button" aria-label={`Traço ${c}`} onClick={() => mudarSel({ stroke: c })} className="size-5 rounded-md border-2" style={{ borderColor: c }} />)}</span>
          <span className="w-28"><Select aria-label="Tamanho do texto" value={selected.size ?? 14} onChange={(e) => mudarSel({ size: Number(e.target.value) })}><option value={12}>Pequeno</option><option value={14}>Médio</option><option value={20}>Grande</option></Select></span>
          <span className="w-28"><Select aria-label="Tamanho do item" value={selected.scale ?? 1} onChange={(e) => mudarSel({ scale: Number(e.target.value) })}><option value={0.75}>75%</option><option value={1}>100%</option><option value={1.5}>150%</option><option value={2}>200%</option></Select></span>
          <Button size="sm" variant="ghost" onClick={() => setItems((l) => [...l.filter((i) => i.id !== sel), selected])}>Trazer para a frente</Button>
          <Button size="sm" variant="ghost" onClick={() => add({ ...selected, x: selected.x + 20, y: selected.y + 20 })}>Duplicar</Button>
        </> : null}
        {selected && selected.text !== undefined ? <Input aria-label="Texto do item selecionado" value={selected.text} onChange={(e) => setItems(items.map((i) => (i.id === sel ? { ...i, text: e.target.value } : i)))} className="!w-56" /> : null}
        <IconButton icon={Trash2} label="Excluir item selecionado" disabled={sel === null} onClick={remove} className="ml-auto" />
      </div>
      <p className="text-xs text-muted">{tool === "linha" ? "Clique no primeiro item e depois no segundo." : "Use Tab para escolher um item, setas para mover e Delete para excluir."}</p>
      <svg ref={svg} viewBox={`${view.x} ${view.y} ${900 / view.z} ${520 / view.z}`} role="application" aria-label={`Quadro ${name}`} onKeyDown={onKey} onPointerDown={down} onPointerMove={move} onPointerUp={up}
        className={cn("w-full touch-none select-none rounded-xl border border-line bg-surface", tool !== "selecionar" && "cursor-crosshair")}>
        <defs><pattern id="dots" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="var(--line-strong)" /></pattern><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--muted)" /></marker></defs>
        <rect width="900" height="520" fill="url(#dots)" />
        {items.filter((i) => i.kind === "linha").map((i) => { const a = center(i.from), b = center(i.to); if (!a || !b) return null; const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, cut = Math.min(len / 2, 78); return <g key={i.id} data-id={i.id} tabIndex={0} role="button" onFocus={() => setSel(i.id)} aria-label="Ligação"><line x1={a.x + (dx / len) * cut} y1={a.y + (dy / len) * cut} x2={b.x - (dx / len) * cut} y2={b.y - (dy / len) * cut} stroke={sel === i.id ? "var(--action)" : "var(--muted)"} strokeWidth={sel === i.id ? 3 : 2} markerEnd="url(#arrow)" /></g>; })}
        {items.filter((i) => i.kind !== "linha").map((i) => (
          <g key={i.id} data-id={i.id} tabIndex={0} role="button" onFocus={() => setSel(i.id)} aria-label={i.kind === "traco" ? "Desenho" : `${i.kind}: ${i.text}`} transform={`translate(${i.x} ${i.y}) scale(${i.kind === "traco" ? 1 : i.scale ?? 1})`} style={{ cursor: tool === "selecionar" ? "move" : undefined }}>
            {i.kind === "traco" ? <polyline points={i.points} fill="none" stroke={sel === i.id ? "var(--action)" : i.stroke ?? "var(--ink)"} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" /> : (
              <>
                {i.kind === "elipse" ? <ellipse cx={W / 2} cy={H / 2} rx={W / 2} ry={H / 2} fill={i.color ?? "var(--raised)"} stroke={sel === i.id ? "var(--action)" : i.stroke ?? "var(--line-strong)"} strokeWidth={sel === i.id ? 2.5 : 1.5} />
                  : i.kind === "losango" || i.kind === "triangulo" ? <polygon points={i.kind === "losango" ? `${W / 2},-8 ${W + 8},${H / 2} ${W / 2},${H + 8} -8,${H / 2}` : `${W / 2},-10 ${W + 6},${H} -6,${H}`} fill={i.color ?? "var(--raised)"} stroke={sel === i.id ? "var(--action)" : i.stroke ?? "var(--line-strong)"} strokeWidth={sel === i.id ? 2.5 : 1.5} />
                  : <rect width={W} height={H} rx={8} fill={i.kind === "nota" ? i.color : i.color ?? (i.kind === "caixa" ? "var(--raised)" : "transparent")} stroke={sel === i.id ? "var(--action)" : i.stroke ?? (i.kind === "caixa" ? "var(--line-strong)" : "transparent")} strokeWidth={sel === i.id ? 2.5 : 1.5} />}
                <foreignObject width={W} height={H}><div className={cn("flex h-full items-center justify-center overflow-hidden p-2 text-center text-sm font-medium", i.kind === "nota" || i.color ? "text-[#1c1d22]" : "text-ink")} style={{ fontSize: i.size }}>{i.text}</div></foreignObject>
              </>
            )}
          </g>
        ))}
      </svg>
      {items.length === 0 ? <p className="text-center text-muted">Quadro vazio. Escolha uma ferramenta ou adicione uma nota.</p> : null}
    </div>
  );
}

/* ---------- Blog ---------- */
export type Article = { id: string; title: string; slug: string; author: string; category: string; client: string; status: string; date: string; excerpt: string; body?: string; cover?: string; keyword?: string };
const AUTHORS = () => [["Ana Exemplo", "Redatora", "Escreve sobre marketing local."], ["Carla Exemplo", "Social media", ""], ["Bruno Exemplo", "Estrategista", ""]].map(([nome, cargo, bio], i): Record<string, string> & { id: string } => ({ id: String(i), nome, cargo, bio }));
export const ARTICLES: Article[] = [
  { id: "a1", title: "Energia solar no inverno amazônico", slug: "energia-solar-no-inverno", author: "Ana Exemplo", category: "Energia", client: "solar", status: "Rascunho", date: "2026-12-31", excerpt: "O que muda na geração quando as chuvas chegam a Belém." },
  { id: "a2", title: "Como escolher a armação para o seu rosto", slug: "como-escolher-armacao", author: "Carla Exemplo", category: "Varejo", client: "vitoria", status: "Publicado", date: "2026-12-15", excerpt: "Um guia rápido para acertar no modelo." },
  { id: "a3", title: "Café da manhã de domingo sem pressa", slug: "cafe-de-domingo", author: "Bruno Exemplo", category: "Alimentação", client: "aurora", status: "Publicado", date: "2026-12-08", excerpt: "Três combinações para a mesa do fim de semana." },
  { id: "a5", title: "Cinco cuidados para conservar o painel solar", slug: "cuidados-com-o-painel-solar", author: "Diego Exemplo", category: "Energia", client: "solar", status: "Publicado", date: "2026-12-02", excerpt: "Limpeza, sombra e revisão: o que olhar ao longo do ano." },
  { id: "a6", title: "Encomendas de fim de ano: como organizar a ceia", slug: "encomendas-de-fim-de-ano", author: "Bruno Exemplo", category: "Alimentação", client: "aurora", status: "Publicado", date: "2026-12-18", excerpt: "Prazos e combinações para pedir com calma." },
  { id: "a4", title: "Check-up de começo de ano", slug: "check-up-de-ano-novo", author: "Ana Exemplo", category: "Saúde", client: "bemviver", status: "Agendado", date: "2027-01-04", excerpt: "Quais exames costumam entrar na rotina anual." },
];
function BrandContext({ client }: { client: string }) {
  const c = clientOf(client)!;
  const [brand, setBrand] = useStored<Record<string, string>>(`marcaBlog:${client}`, { "Sobre a marca": `${c.name}: ${c.segment.toLowerCase()} em Belém. (exemplo)`, "Público do blog": "Moradores da Grande Belém. (exemplo)", "Tom de voz": "Claro, próximo e sem jargão.", "O que evitar": "Promessas de resultado." });
  return (
    <Card title={`Contexto da marca: ${c.name}`} className="max-w-2xl"><div className="flex flex-col gap-3">
      {Object.entries(brand).map(([l, v]) => <Field key={l} label={l}>{(p) => <Textarea {...p} value={v} onChange={(e) => setBrand({ ...brand, [l]: e.target.value })} />}</Field>)}
      <p className="text-xs text-faint">Salvo automaticamente, só para este cliente.</p>
    </div></Card>
  );
}

function ImportArticle({ open, onClose }: { open: boolean; onClose: () => void }) {
  const app = useApp();
  const toast = useToast();
  const [text, setText] = useState("");
  const [source, setSource] = useState("");
  const create = () => {
    const isHtml = /<\w+[^>]*>/.test(text);
    const plain = isHtml ? text.replace(/<(h\d|p|li|br)[^>]*>/gi, "\n").replace(/<[^>]+>/g, "") : text;
    const lines = plain.split("\n").map((l) => l.replace(/^#+\s*/, "").trim()).filter(Boolean);
    const title = lines[0].slice(0, 90);
    const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const id = real() ? `importado-${Date.now()}` : `a${Date.now()}`;
    ARTICLES.push({ id, title, slug: title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), author: ME, category: "Importado", client: app.client === "all" ? "" : app.client, status: "Rascunho", date: TODAY, excerpt: (lines[1] ?? "").slice(0, 160), body: real() ? corpoImportado(text) : lines.slice(1).map((l) => `<p>${escape(l)}</p>`).join("") });
    touch(); toast(real() ? "Texto lido. Para guardar, clique em Salvar rascunho." : "Artigo importado como rascunho."); setText(""); setSource(""); onClose(); app.navigate("editor-de-artigo", id);
  };
  return (
    <Dialog open={open} onClose={onClose} title="Importar artigo" footer={<><Button onClick={onClose}>Cancelar</Button><Button variant="primary" disabled={!text.trim()} onClick={create}>Importar como rascunho</Button></>}>
      <div className="flex flex-col gap-3">
        <Field label="Arquivo de texto, Markdown ou HTML">{(p) => <input {...p} type="file" accept=".txt,.md,.html,.htm,text/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setSource(f.name); void f.text().then(setText); } }} />}</Field>
        <Field label="Ou cole o texto" hint="A primeira linha vira o título.">{(p) => <Textarea {...p} rows={8} value={text} onChange={(e) => { setText(e.target.value); setSource(""); }} />}</Field>
        {source ? <p className="text-muted">Lido de {source}.</p> : null}
      </div>
    </Dialog>
  );
}
const removeArticle = (id: string) => { if (real()) { void excluirArtigo(id); return; } const i = ARTICLES.findIndex((a) => a.id === id); if (i >= 0) ARTICLES.splice(i, 1); touch(); };

export function BlogScreen() {
  const app = useApp();
  const toast = useToast();
  const [tab, setTab] = useState("artigos");
  const [importing, setImporting] = useState(false);
  const [drop, setDrop] = useState<Article | null>(null);
  return (
    <div className="flex flex-col gap-3">
      <ClientBar><Button onClick={() => app.navigate("blog-publico")}>Ver blog público</Button><Button onClick={() => setImporting(true)}>Importar artigo</Button><Button variant="ghost" onClick={() => download("modelo-artigo.md", "# Título do artigo\n\nResumo em uma frase.\n\n## Subtítulo\n\nTexto.\n", "text/markdown;charset=utf-8")}>Baixar modelo</Button><Button variant="primary" icon={Plus} className="ml-auto" onClick={() => app.navigate("editor-de-artigo", "novo")}>Novo artigo</Button></ClientBar>
      <Tabs label="Seções do blog" value={tab} onChange={setTab} items={[{ id: "artigos", name: "Artigos" }, { id: "autores", name: "Autores" }, { id: "marca", name: "Contexto da marca" }, { id: "news", name: "Newsletter" }]} />
      {tab === "artigos" ? <Table label="Artigos" rows={ARTICLES.filter((a) => app.client === "all" || a.client === app.client)} onOpen={(a) => app.navigate("editor-de-artigo", a.id)} empty="Nenhum artigo para este cliente." columns={[{ id: "t", name: "Título", render: (a) => a.title, sort: (a) => a.title }, { id: "c", name: "Cliente", render: (a) => <ClientTag id={a.client} /> }, { id: "a", name: "Autor", render: (a) => a.author }, { id: "s", name: "Situação", render: (a) => <Badge tone={a.status === "Publicado" ? "ok" : a.status === "Agendado" ? "info" : "neutral"}>{a.status}</Badge> }, { id: "d", name: "Data", render: (a) => dm(a.date), sort: (a) => a.date }, { id: "vi", name: "Visitas", align: "right", render: (a) => (a.status === "Publicado" ? a.title.length * 23 : "—") }, { id: "le", name: "Leitura 50%", align: "right", render: (a) => (a.status === "Publicado" ? `${48 + (a.title.length % 25)}%` : "—") }, { id: "ct", name: "Taxa do CTA", align: "right", render: (a) => (a.status === "Publicado" ? `${2 + (a.title.length % 5)},${a.title.length % 9}%` : "—") }, { id: "x", name: "Ações", align: "right", render: (a) => <IconButton icon={Trash2} label={`Excluir ${a.title}`} onClick={() => setDrop(a)} /> }]} /> : null}
      <ImportArticle open={importing} onClose={() => setImporting(false)} />
      <Confirm open={!!drop} title="Excluir artigo" text={`Excluir “${drop?.title ?? ""}”? Não dá para desfazer.`} action="Excluir" onClose={() => setDrop(null)} onConfirm={() => removeArticle(drop!.id)} />
      {tab === "autores" ? <Crud noun="autor" fields={[{ key: "nome", label: "Nome", required: true }, { key: "cargo", label: "Cargo" }, { key: "bio", label: "Sobre", type: "textarea" }]} initial={AUTHORS()} /> : null}
      {tab === "marca" ? <NeedClient>{(id) => <BrandContext key={id} client={id} />}</NeedClient> : null}
      {tab === "news" ? <Newsletter /> : null}
    </div>
  );
}

export function ArticleEditor() {
  const app = useApp();
  const toast = useToast();
  const [authors] = useStored("cadastro:autor", AUTHORS);
  const found = app.param === "novo" ? null : ARTICLES.find((a) => a.id === app.param) ?? ARTICLES[0];
  const [a, setA] = useState(found ?? { id: "novo", title: "", slug: "", author: ME, category: "", client: app.client === "all" ? "" : app.client, status: "Rascunho", date: TODAY, excerpt: "" });
  const [html, setHtml] = useState(found ? found.body ?? `<p>${found.excerpt}</p><h2>Por que isso importa</h2><p>Texto de exemplo do artigo. Explique com exemplos do dia a dia e termine com um convite para falar com a equipe.</p>` : "");
  const [keyword, setKeyword] = useState(found ? found.keyword ?? found.title.split(" ").slice(0, 2).join(" ").toLowerCase() : "");
  const plain = html.replace(/<[^>]+>/g, " ");
  const words = plain.split(/\s+/).filter(Boolean).length;
  const k = keyword.trim().toLowerCase();
  const checks: [string, boolean][] = [
    ["Palavra-chave definida", !!k], ["Palavra-chave no título", !!k && a.title.toLowerCase().includes(k)], ["Título entre 30 e 60 caracteres", a.title.length >= 30 && a.title.length <= 60],
    ["Resumo entre 50 e 160 caracteres", a.excerpt.length >= 50 && a.excerpt.length <= 160], ["Endereço sem espaços nem acentos", /^[a-z0-9-]+$/.test(a.slug)], ["Palavra-chave no texto", !!k && plain.toLowerCase().includes(k)],
    ["Pelo menos um subtítulo", html.includes("<h2")], ["Pelo menos 300 palavras", words >= 300], ["Pelo menos um link", html.includes("<a ")],
  ];
  const score = checks.filter((c) => c[1]).length;
  const set = (p: Partial<typeof a>) => setA({ ...a, ...p });
  const save = (status: string) => { if (real()) { void salvarArtigo(a, html, keyword, status).then((r) => { if (r) setA(r); }); return; } const id = a.id === "novo" ? `a${Date.now()}` : a.id; const next = { ...a, id, status, body: html }; const i = ARTICLES.findIndex((x) => x.id === id); if (i >= 0) ARTICLES[i] = next; else ARTICLES.push(next); setA(next); toast(status === "Publicado" ? "Artigo publicado nesta demonstração." : "Rascunho guardado nesta sessão."); };
  return (
    <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="flex min-w-0 flex-col gap-3">
        <Field label="Título">{(p) => <Input {...p} className="!h-10 text-lg font-semibold" value={a.title} onChange={(e) => set({ title: e.target.value })} />}</Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Cliente">{(p) => <Select {...p} value={a.client} onChange={(e) => set({ client: e.target.value })}><option value="">Sem cliente</option>{CLIENTS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}</Field>
          <Field label="Autor">{(p) => <Select {...p} value={a.author} onChange={(e) => set({ author: e.target.value })}>{[...new Set([a.author, ...authors.map((x) => x.nome)])].filter(Boolean).map((x) => <option key={x}>{x}</option>)}</Select>}</Field>
          <Field label="Categoria">{(p) => <Input {...p} value={a.category} onChange={(e) => set({ category: e.target.value })} />}</Field>
          <Field label="Data de publicação">{(p) => <Input {...p} type="date" value={a.date} onChange={(e) => set({ date: e.target.value })} />}</Field>
          <Field label="Endereço (slug)">{(p) => <Input {...p} value={a.slug} onChange={(e) => set({ slug: e.target.value })} />}</Field>
          <Field label="Palavra-chave">{(p) => <Input {...p} value={keyword} onChange={(e) => setKeyword(e.target.value)} />}</Field>
        </div>
        <Field label="Resumo" hint={`${a.excerpt.length} caracteres`}>{(p) => <Textarea {...p} value={a.excerpt} onChange={(e) => set({ excerpt: e.target.value })} />}</Field>
        {a.cover ? <div className="flex flex-col gap-1.5"><img src={a.cover} alt="Capa do artigo" className="max-h-64 w-full rounded-xl object-cover" /><DeleteAction size="sm" className="self-start" onConfirm={() => set({ cover: "" })}>Remover capa</DeleteAction></div> : <FileDrop label="Enviar imagem de capa" accept="image/*" onFiles={(f) => set({ cover: f[0].url })} />}
        <RichEditor label="Texto do artigo" html={html} onChange={setHtml} />
        <ArtigoExtras id={a.id} titulo={a.title} resumo={a.excerpt} slug={a.slug} outros={ARTICLES.filter((x) => x.id !== a.id).map((x) => x.title)} onStatus={(status) => set({ status })} onVer={() => app.navigate("blog-publico")} />
      </div>
      <div className="flex flex-col gap-3 lg:sticky lg:top-0">
        <Card title="Checklist de SEO" action={<Badge tone={score >= 7 ? "ok" : score >= 4 ? "warn" : "bad"}>{score} de {checks.length}</Badge>}>
          <ul className="flex flex-col gap-1.5">{checks.map(([name, ok]) => <li key={name} className="flex items-center gap-2">{ok ? <CircleCheck size={15} aria-hidden className="shrink-0 text-ok" /> : <Circle size={15} aria-hidden className="shrink-0 text-faint" />}<span className={ok ? "" : "text-muted"}>{name}<span className="sr-only">: {ok ? "feito" : "falta"}</span></span></li>)}</ul>
          <p className="mt-2 text-xs text-faint">{words} palavras no texto</p>
        </Card>
        <Card><div className="flex flex-wrap gap-2"><Button onClick={() => save("Rascunho")}>Salvar rascunho</Button>{a.id !== "novo" ? <DeleteAction onConfirm={() => { removeArticle(a.id); app.navigate("blog"); }}>Excluir artigo</DeleteAction> : null}<Button variant="primary" disabled={!a.title.trim()} onClick={() => save("Publicado")}>Publicar</Button></div></Card>
      </div>
    </div>
  );
}
