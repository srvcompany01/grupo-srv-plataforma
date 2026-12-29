"use client";

import { ME } from "@/lib/profile";
import {
  Bot, CalendarDays, CalendarPlus, ChartColumn, ChevronDown, CircleCheck, Columns3, CornerDownRight, FileText, GanttChart, Hash, History, Images, Kanban, LayoutDashboard, Link2, List,
  ListFilter, Mic, MicOff, Phone, PhoneOff, Plus, Save, Search, Send, Settings, Settings2, Star, Table2, Trash2, Upload, Users, Video, VideoOff,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { touch, useStored, update } from "@/lib/store";
import { AlignLeft, ChevronLeft, ChevronRight, Lock, Pencil, Pin, Workflow } from "lucide-react";
import { DOCS } from "./gestao";
import { cn } from "@/lib/cn";
import { addDays, clientOf, CLIENTS, EXEMPLO, daysBetween, dm, PEOPLE, TODAY, type PriorityId, type StatusId, type Task } from "@/lib/example";
import { Avatar, ClientDot, ClientTag, Priority, Progress, StatusPill } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { IconTile } from "@/components/ui/icon-tile";
import { Checkbox, Field, Input, SearchInput, Select, Switch, Textarea } from "@/components/ui/field";
import { MenuItem, MenuLabel, MenuSeparator, Popover } from "@/components/ui/menu";
import { Card, EmptyState, Stat } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { useApp } from "@/components/shell/app-context";
import { Board, Calendar, Check, Confirm, DeleteButton, FormDialog, Grid, Table, Toolbar, type Column, type Ordem, type Tree } from "@/components/blocks";
import { Chart, HBars } from "@/components/blocks/chart";
import { DocumentosDaLista } from "@/components/blocks/documentos-da-lista";
import { abrirCanalDaLista } from "@/lib/dados-gerais";
import { idDaLista, real } from "@/lib/dados-reais";
import { PRIORITIES } from "./tarefa";
import { estiloPreenchido } from "@/dominio/aparencia";
import { StatusPicker, StatusRing } from "@/components/ui/status-ring";
import { STANDARD_OPTIONS, type CustomField, type FieldKind } from "@/lib/lists";
import { itensComSubtarefas, selecaoDoGrupo, subtarefasSoltas, type PrefSubtarefas } from "@/dominio/subtarefas";
import { FieldIcon, FieldsPanel, FieldValue } from "./campos";

type ConfigDaLista = { group: string; status: string; priority: string; owner: string; closed: boolean; sorts: Record<string, Ordem>; sortAll: Ordem;
  nativas: string[]; ocultas: string[]; ordem: string[]; larguras: Record<string, number>; subModo: PrefSubtarefas["modo"]; ocultarMae: boolean; periodo: "month" | "week"; ocultos: string[] };
type Filter = { q: string; status: string; priority: string; owner: string; group: string };
const EMPTY: Filter = { q: "", status: "", priority: "", owner: "", group: "status" };
const savedFilters = (): [string, Filter][] => [["Tudo", EMPTY], ["Minhas urgentes", { ...EMPTY, priority: "urgente", owner: ME }], ["Aguardando aprovação", { ...EMPTY, status: "aprovacao", group: "cliente" }]];
const COLS = [["cliente", "Cliente"], ["status", "Status"], ["prioridade", "Prioridade"], ["vence", "Vencimento"], ["responsavel", "Responsável"], ["formato", "Formato"], ["departamento", "Departamento"]] as const;

import { AutomacoesReais } from "./automacoes";
import { CelulaCliente, CelulaOpcao, CelulaPrioridade, CelulaResponsavel, CelulaStatus, CelulaVencimento } from "./celulas";
import { EditarCampo, EditarPadrao, MenuDaColuna, useColunas } from "./colunas";
import { ExcluirCampo, ExcluirCampoPadrao } from "./excluir-campo";
import { BotaoSubtarefas, NomeDaMae, OpcoesSubtarefas, usePrefSubtarefas } from "./subtarefas";
import { ordemDaFormula, textoDaFormula } from "@/lib/formula-tarefa";
import { PilulasDaTarefa } from "./etiquetas";
import { MenuDaTarefa } from "./menu-tarefa";
import { MenuDoStatus, type AcoesDoGrupo } from "./menu-status";
import { Crumbs, findList } from "./visoes";
import { AddViewMenu, EXTRA, ExtraView, viewDef, ViewTemplates } from "./visualizacoes";
import { AbasDeVistas, AvisoSalvarVista, BotaoAgrupar, CamposDoCartao, Legenda, type Aba } from "./vista-config";
import { nomePadrao, novaInstancia, tipoDaVista, useNomesDeVistas, useVista } from "@/lib/vistas";

/** Botões da linha que só aparecem ao passar o mouse; o lugar fica reservado para a linha não pular. */
const ACAO_DA_LINHA = "!size-5 shrink-0 max-md:!size-9 md:opacity-0 md:focus-visible:opacity-100 md:group-hover:opacity-100";
/** Nome do campo no cabeçalho da coluna. */
const NomeDaColuna = ({ field }: { field: CustomField }) => <span className="inline-flex items-center gap-1.5"><FieldIcon kind={field.kind} field={field} size={18} />{field.name}</span>;
/** Visualizações que mostram tarefas: nelas vale a escolha de subtarefas. */
const COM_SUBTAREFAS = ["lista", "tabela", "kanban", "calendario", "gantt", "galeria", "linha", "mapamental", "equipe", "mapa", "carga", "atividade", "painel", "arquivos"];

const RULES = ["Avisar o responsável no dia do vencimento", "Mover para Em aprovação quando o post for enviado", "Criar a tarefa de publicação quando o cliente aprovar"];

/** Canal de conversa da própria lista. */
function Channel({ list }: { list: string }) {
  const app = useApp();
  const [text, setText] = useState("");
  const [chat, setChat] = useStored<Record<string, { id: number; who: string; text: string; when: string; replies: { who: string; text: string }[] }[]>>("chat", {});
  // Com dados reais, é o mesmo canal que aparece no Chat.
  const messages = real() ? chat[list] ?? [] : app.setupOf(list).messages;
  const send = () => {
    if (!text.trim()) return;
    const nova = { who: ME, text: text.trim(), when: "agora" };
    if (real()) setChat({ ...chat, [list]: [...(chat[list] ?? []), { ...nova, id: Date.now(), replies: [] }] });
    else app.setSetup(list, { messages: [...app.setupOf(list).messages, nova] });
    setText("");
  };
  return (
    <section aria-label={`Canal de ${list}`} className="flex max-w-3xl flex-col rounded-xl border border-line bg-surface">
      <div className="flex min-h-64 flex-col gap-3 p-3">
        {messages.length ? messages.map((m, i) => (
          <div key={i} className="flex gap-2"><Avatar name={m.who} /><div className="min-w-0"><p className="text-xs text-faint"><strong className="text-ink">{m.who}</strong> {m.when}</p><p className="break-words">{m.text}</p></div></div>
        )) : <EmptyState icon={Hash} title="Canal criado" text="Escreva a primeira mensagem para a equipe desta lista." />}
      </div>
      <form className="flex gap-2 border-t border-line p-2" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <Input aria-label="Mensagem para o canal" placeholder={`Mensagem em ${list}`} value={text} onChange={(e) => setText(e.target.value)} />
        <Button type="submit" variant="primary" icon={Send} disabled={!text.trim()}>Enviar</Button>
      </form>
    </section>
  );
}

function Share({ open, onClose, list }: { open: boolean; onClose: () => void; list: string }) {
  const toast = useToast();
  const copy = () => {
    if (EXEMPLO) { toast("Link de exemplo copiado."); return; }
    void navigator.clipboard.writeText(window.location.href).then(() => toast("Link copiado."), () => toast("Não foi possível copiar. Copie o endereço do navegador."));
  };
  return (
    <Dialog open={open} onClose={onClose} title={`Compartilhar ${list}`} footer={<><Button icon={Link2} onClick={copy}>Copiar link</Button><Button variant="primary" onClick={onClose}>Concluir</Button></>}>
      {EXEMPLO ? (
        <ul className="divide-y divide-line">{PEOPLE.map((p, i) => <li key={p} className="flex items-center gap-2 py-1.5"><Avatar name={p} /><span className="min-w-0 flex-1 truncate">{p}</span><span className="w-40"><Select aria-label={`Acesso de ${p}`} defaultValue={i === 3 ? "Pode comentar" : "Pode editar"}><option>Pode editar</option><option>Pode comentar</option><option>Só leitura</option></Select></span></li>)}</ul>
      ) : <p className="text-muted">Quem é da equipe e entra com a própria conta já vê esta lista. O acesso de cada pessoa é definido em Usuários.</p>}
    </Dialog>
  );
}

type Rule = { id: string; text: string; on: boolean };
const TRIGGERS = ["Uma tarefa for criada", "O status mudar para Em aprovação", "O cliente aprovar o post", "O vencimento for hoje", "A tarefa for concluída"];
const ACTIONS = ["avisar o responsável", "mudar o status", "atribuir a uma pessoa", "criar uma subtarefa", "enviar mensagem no canal da lista"];

function AutomacoesDemo({ open, onClose, list }: { open: boolean; onClose: () => void; list: string }) {
  const [rules, setRules] = useStored<Rule[]>(`automacoes:${list}`, () => RULES.map((text, i) => ({ id: String(i), text, on: i === 0 })));
  const [when, setWhen] = useState(TRIGGERS[0]);
  const [then, setThen] = useState(ACTIONS[0]);
  return (
    <Dialog open={open} onClose={onClose} title="Automatizar" footer={<Button variant="primary" onClick={onClose}>Concluir</Button>}>
      <p className="mb-2 text-muted">Regras de exemplo desta lista. Nada é executado nesta demonstração.</p>
      <ul className="flex flex-col divide-y divide-line">{rules.map((r) => <li key={r.id} className="flex items-center gap-2 py-1.5"><Switch label={r.text} checked={r.on} onChange={(on) => setRules(rules.map((x) => (x.id === r.id ? { ...x, on } : x)))} /><IconButton icon={Trash2} label={`Excluir regra ${r.text}`} size={14} className="ml-auto" onClick={() => setRules(rules.filter((x) => x.id !== r.id))} /></li>)}</ul>
      <form className="mt-3 flex flex-col gap-2 rounded-xl border border-line p-3" onSubmit={(e) => { e.preventDefault(); setRules([...rules, { id: String(Date.now()), text: `Quando ${when.charAt(0).toLowerCase()}${when.slice(1)}, ${then}`, on: true }]); }}>
        <p className="font-semibold">Nova regra</p>
        <Field label="Quando">{(p) => <Select {...p} value={when} onChange={(e) => setWhen(e.target.value)}>{TRIGGERS.map((x) => <option key={x}>{x}</option>)}</Select>}</Field>
        <Field label="Então">{(p) => <Select {...p} value={then} onChange={(e) => setThen(e.target.value)}>{ACTIONS.map((x) => <option key={x}>{x}</option>)}</Select>}</Field>
        <Button type="submit" icon={Plus}>Criar regra</Button>
      </form>
    </Dialog>
  );
}

const Automations = EXEMPLO ? AutomacoesDemo : AutomacoesReais;

/** A conversa acontece no Google Meet; o link vai para o canal da lista para a equipe entrar. */
function ChamadaReal({ open, onClose, list }: { open: boolean; onClose: () => void; list: string }) {
  const [link, setLink] = useState("");
  const [erro, setErro] = useState("");
  const [enviado, setEnviado] = useState(false);
  const enviar = () => {
    let u: URL | null = null;
    try { u = new URL(link.trim()); } catch { /* mostrado abaixo */ }
    if (u?.protocol !== "https:") { setErro("Cole o link completo da chamada, começando com https://"); return; }
    setErro(""); setLink(""); setEnviado(true);
    update<Record<string, { id: number; who: string; text: string; when: string; replies: { who: string; text: string }[] }[]>>("chat", {}, (c) => ({ ...c, [list]: [...(c[list] ?? []), { id: Date.now(), who: ME, text: `Chamada aberta: ${u.href}`, when: "agora", replies: [] }] }));
  };
  return (
    <Dialog open={open} onClose={onClose} title={`Chamada: ${list}`} footer={<Button variant="primary" onClick={onClose}>Concluir</Button>}>
      <p className="text-muted">A chamada é feita no Google Meet. Crie a sala, copie o link e envie para o canal desta lista.</p>
      <a href="https://meet.google.com/new" target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 rounded-lg border border-line px-3 py-1.5 font-medium text-link hover:bg-hover"><Video size={14} aria-hidden />Criar sala no Google Meet</a>
      <form className="mt-3 flex items-start gap-2" onSubmit={(e) => { e.preventDefault(); enviar(); }}>
        <div className="min-w-0 flex-1"><Field label="Link da chamada" error={erro || undefined}>{(p) => <Input {...p} type="url" placeholder="https://meet.google.com/…" value={link} onChange={(e) => { setLink(e.target.value); setEnviado(false); }} />}</Field></div>
        <Button type="submit" className="mt-5">Enviar no canal</Button>
      </form>
      <p role="status" className="mt-2 text-xs text-faint">{enviado ? "Link enviado para o canal da lista." : ""}</p>
    </Dialog>
  );
}

/** Chamada de demonstração: não usa câmera nem microfone. */
function Call({ open, onClose, list }: { open: boolean; onClose: () => void; list: string }) {
  const [mic, setMic] = useState(true);
  const [cam, setCam] = useState(false);
  const [secs, setSecs] = useState(0);
  useEffect(() => { if (!open) return; setSecs(0); const i = window.setInterval(() => setSecs((s) => s + 1), 1000); return () => window.clearInterval(i); }, [open]);
  if (!EXEMPLO) return <ChamadaReal open={open} onClose={onClose} list={list} />;
  return (
    <Dialog open={open} onClose={onClose} title={`Chamada: ${list}`} footer={<><Button icon={mic ? Mic : MicOff} aria-pressed={mic} onClick={() => setMic(!mic)}>{mic ? "Microfone ligado" : "Microfone desligado"}</Button><Button icon={cam ? Video : VideoOff} aria-pressed={cam} onClick={() => setCam(!cam)}>{cam ? "Câmera ligada" : "Câmera desligada"}</Button><Button variant="danger" icon={PhoneOff} onClick={onClose}>Encerrar</Button></>}>
      <p role="status" className="mb-2 text-center tabular-nums text-muted">{String(Math.floor(secs / 60)).padStart(2, "0")}:{String(secs % 60).padStart(2, "0")}</p>
      <ul className="grid grid-cols-2 gap-2">{PEOPLE.map((p, i) => <li key={p} className="flex flex-col items-center gap-1 rounded-xl bg-subtle py-4"><Avatar name={p} size={44} /><span className="font-medium">{p}</span><span className="text-xs text-faint">{i === 0 ? "você" : i === 1 ? "na chamada" : "chamando…"}</span></li>)}</ul>
      <p className="mt-2 text-xs text-faint">Demonstração: câmera e microfone não são usados.</p>
    </Dialog>
  );
}
export function taskColumns(visible: string[], order: string[] = ["pendente", "progresso", "aprovacao", "publicado"]): Column<Task>[] {
  const all: Column<Task>[] = [
    { id: "titulo", name: "Tarefa", render: (t) => t.title, sort: (t) => t.title },
    { id: "cliente", name: "Cliente", width: "12rem", render: (t) => <CelulaCliente task={t} />, sort: (t) => clientOf(t.client)?.name ?? "" },
    { id: "status", name: "Status", width: "9.5rem", render: (t) => <CelulaStatus task={t} />, sort: (t) => order.indexOf(t.status) },
    { id: "prioridade", name: "Prioridade", width: "7.5rem", render: (t) => <CelulaPrioridade task={t} />, sort: (t) => PRIORITIES.findIndex((p) => p[0] === t.priority) },
    { id: "vence", name: "Vencimento", width: "8rem", render: (t) => <CelulaVencimento task={t} />, sort: (t) => t.due || "9999" },
    { id: "responsavel", name: "Responsável", width: "8rem", render: (t) => <CelulaResponsavel task={t} />, sort: (t) => t.owners[0] ?? "" },
    { id: "formato", name: "Formato", width: "8rem", render: (t) => <CelulaOpcao task={t} campo="format" />, sort: (t) => t.format },
    { id: "departamento", name: "Departamento", width: "10rem", render: (t) => <CelulaOpcao task={t} campo="department" />, sort: (t) => t.department },
  ];
  return all.filter((c) => c.id === "titulo" || visible.includes(c.id));
}

const Card_ = ({ t, subs, aberta, alternar, nativas, campos }: { t: Task; subs: Task[]; aberta: boolean; alternar: () => void; nativas: string[]; campos: CustomField[] }) => {
  const app = useApp();
  const ver = (id: string) => nativas.includes(id);
  return (
    <>
      <button type="button" onClick={() => app.openTask(t.id)} className="block w-full text-left font-medium hover:text-link">{t.title}</button>
      <NomeDaMae task={t} />
      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">{t.client && ver("cliente") ? <ClientTag id={t.client} /> : null}<PilulasDaTarefa task={t} />{ver("prioridade") ? <Priority level={t.priority} /> : null}{ver("formato") && t.format ? <span className="rounded-md bg-subtle px-1.5 text-xs text-muted">{t.format}</span> : null}{ver("departamento") && t.department ? <span className="rounded-md bg-subtle px-1.5 text-xs text-muted">{t.department}</span> : null}</div>
      <div className="mt-1.5 flex items-center justify-between text-xs text-muted"><span className="tabular-nums">{ver("vence") ? dm(t.due) : ""}</span><span className="flex gap-1">{ver("responsavel") ? t.owners.map((o) => <Avatar key={o} name={o} size={20} />) : null}</span></div>
      <CamposDoCartao task={t} campos={campos} />
      {subs.length ? (
        <div className="mt-1.5">
          <button type="button" aria-expanded={aberta} onClick={alternar} className="flex items-center gap-1 rounded text-xs text-muted hover:text-ink max-md:min-h-9"><ChevronRight size={12} aria-hidden className={cn(aberta && "rotate-90")} />{subs.length} {subs.length === 1 ? "subtarefa" : "subtarefas"}</button>
          {aberta ? <ul className="mt-1 flex flex-col gap-1">{subs.map((c) => <li key={c.id} className="flex items-center gap-1.5 text-xs"><StatusRing status={c.status} list={c.list} size={12} /><button type="button" onClick={() => app.openTask(c.id)} className="min-w-0 flex-1 truncate text-left hover:text-link">{c.title}</button><span className="tabular-nums text-faint">{dm(c.due)}</span></li>)}</ul> : null}
        </div>
      ) : null}
    </>
  );
};

function parseCsv(text: string) {
  const lines = text.trim().split(/\r?\n/).filter(Boolean);
  const sep = lines[0]?.includes(";") ? ";" : ",";
  const cells = (l: string) => (l.match(new RegExp(`("([^"]|"")*"|[^${sep}]*)(${sep}|$)`, "g")) ?? []).map((c) => c.replace(new RegExp(`${sep}$`), "").replace(/^"|"$/g, "").replace(/""/g, '"').trim());
  const head = cells(lines[0] ?? "").map((h) => h.toLowerCase());
  const at = head.findIndex((h) => h.startsWith("t")); // título / tarefa
  if (at < 0) return [];
  const due = head.findIndex((h) => h.startsWith("venc")), cli = head.findIndex((h) => h.startsWith("cliente"));
  return lines.slice(1).map((l) => { const c = cells(l); return { title: c[at] ?? "", due: /^\d{4}-\d\d-\d\d$/.test(c[due] ?? "") ? c[due] : "", client: CLIENTS.find((x) => x.name.toLowerCase() === (c[cli] ?? "").toLowerCase())?.id ?? "" }; }).filter((r) => r.title);
}

export function ImportCsv({ open, onClose, list }: { open: boolean; onClose: () => void; list: string }) {
  const app = useApp();
  const toast = useToast();
  const [text, setText] = useState("");
  const rows = parseCsv(text);
  const sample = "título;cliente;vencimento\nPost de exemplo 1;Padaria Aurora;2027-01-08\nPost de exemplo 2;Solar do Norte;2027-01-11";
  return (
    <Dialog open={open} onClose={onClose} title="Importar CSV" footer={<><Button onClick={onClose}>Cancelar</Button><Button variant="primary" disabled={!rows.length} onClick={() => { rows.forEach((r) => app.addTask({ ...r, list })); toast(real() ? `Importando ${rows.length} ${rows.length === 1 ? "tarefa" : "tarefas"}.` : `${rows.length} tarefas de exemplo importadas.`); setText(""); onClose(); }}>Importar {rows.length || ""}</Button></>}>
      <div className="flex flex-col gap-3">
        <input type="file" accept=".csv,text/csv" aria-label="Escolher arquivo CSV" onChange={(e) => e.target.files?.[0]?.text().then(setText)} />
        <Field label="Ou cole o conteúdo" hint="Colunas: título (obrigatória), cliente e vencimento (AAAA-MM-DD)." error={text && !rows.length ? "Não encontrei a coluna “título” ou nenhuma linha." : undefined}>{(p) => <Textarea {...p} rows={5} value={text} onChange={(e) => setText(e.target.value)} />}</Field>
        {real() ? null : <Button variant="ghost" className="self-start" onClick={() => setText(sample)}>Usar exemplo</Button>}
        {rows.length ? <ul className="divide-y divide-line rounded-lg border border-line">{rows.slice(0, 5).map((r, i) => <li key={i} className="flex gap-2 px-2 py-1"><span className="min-w-0 flex-1 truncate">{r.title}</span><span className="text-muted">{clientOf(r.client)?.name}</span><span>{dm(r.due)}</span></li>)}</ul> : null}
      </div>
    </Dialog>
  );
}

function Gantt({ tasks }: { tasks: Task[] }) {
  const app = useApp();
  const [shift, setShift] = useState(0);
  const [span, setSpan] = useState(28);
  const from = addDays(TODAY, shift - Math.round(span / 4));
  const pos = (d: string) => Math.min(100, Math.max(0, (daysBetween(from, d) / span) * 100));
  return (
    <div className="flex flex-col gap-2">
    <div className="flex flex-wrap items-center gap-1.5">
      <IconButton icon={ChevronLeft} label="Período anterior" onClick={() => setShift(shift - Math.round(span / 2))} />
      <Button size="sm" onClick={() => setShift(0)}>Hoje</Button>
      <IconButton icon={ChevronRight} label="Próximo período" onClick={() => setShift(shift + Math.round(span / 2))} />
      <span className="w-36"><Select aria-label="Escala do Gantt" value={span} onChange={(e) => setSpan(Number(e.target.value))}><option value={14}>2 semanas</option><option value={28}>4 semanas</option><option value={84}>12 semanas</option></Select></span>
      <span className="text-muted">{dm(from)} a {dm(addDays(from, span - 1))}</span>
    </div>
    <div className="overflow-x-auto rounded-xl border border-line bg-surface">
      <div className="min-w-[46rem]">
        <div className="flex border-b border-line text-xs text-faint"><div className="w-56 shrink-0 px-3 py-1.5">Tarefa</div><div className="relative h-7 flex-1">{[0, 1, 2, 3].map((n) => Math.round((n * span) / 4)).map((d) => <span key={d} className="absolute top-1.5" style={{ left: `${(d / span) * 100}%` }}>{dm(addDays(from, d))}</span>)}</div></div>
        {tasks.map((t) => {
          const a = pos(t.start || t.due || TODAY), b = pos(addDays(t.due || t.start || TODAY, 1));
          return (
            <div key={t.id} className="flex items-center border-b border-line last:border-0">
              <button type="button" onClick={() => app.openTask(t.id)} className={cn("w-56 shrink-0 truncate px-3 py-2 text-left hover:text-link", t.parent && "pl-7 text-muted")}>{t.title}</button>
              <div className="relative h-8 flex-1">
                <span aria-hidden className="absolute inset-y-0 w-px bg-action" style={{ left: `${pos(TODAY)}%` }} />
                <button type="button" onClick={() => app.openTask(t.id)} aria-label={`${t.title}: de ${dm(t.start)} a ${dm(t.due)}`} title={`${dm(t.start)} a ${dm(t.due)}`} className="absolute top-2 h-4 rounded" style={{ left: `${a}%`, width: `${Math.max(2, b - a)}%`, background: clientOf(t.client)?.color ?? "var(--s1)" }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
    </div>
  );
}

/** A capa é a arte enviada no post (ou uma imagem anexada). Sem arte, dá para enviar ali mesmo. */
function GalleryCard({ task: t, campos }: { task: Task; campos: CustomField[] }) {
  const app = useApp();
  const media = t.post?.media?.find((m) => m.url) ?? t.attachments.find((a) => a.url && /^(image|video)/.test(a.type ?? ""));
  const send = (file?: File) => {
    if (!file) return;
    const f = { name: file.name, size: `${Math.max(1, Math.round(file.size / 1e3))} KB`, url: URL.createObjectURL(file), type: file.type };
    app.patchTask(t.id, t.post ? { post: { ...t.post, media: [f, ...(t.post.media ?? [])] } } : { attachments: [f, ...t.attachments] }, "enviou a arte");
  };
  return (
    <article className="overflow-hidden rounded-xl border border-line bg-surface">
      <button type="button" onClick={() => app.openTask(t.id)} aria-label={`Abrir ${t.title}`} className="block h-40 w-full text-left">
        {media?.url ? (media.type?.startsWith("video") ? <video src={media.url} muted className="size-full object-cover" /> : <img src={media.url} alt={`Arte de ${t.title}`} className="size-full object-cover" />)
          : <span className="flex size-full items-end p-3 text-white" style={{ background: `linear-gradient(140deg, ${clientOf(t.client)?.color ?? "#d9246d"}, #1c1d22 130%)` }}><span className="text-xs">{t.format ? `${t.format}, sem arte` : "Sem arte"}</span></span>}
      </button>
      <div className="flex flex-col gap-1.5 p-3">
        <p className="font-medium">{t.title}</p><div className="flex flex-wrap gap-1.5">{t.client ? <ClientTag id={t.client} /> : null}<StatusPill status={t.status} list={t.list} /></div>
        <CamposDoCartao task={t} campos={campos} />
        <label className="inline-flex min-h-8 cursor-pointer items-center justify-center rounded-lg border border-line-strong px-2 text-xs font-medium hover:bg-hover focus-within:outline-2 focus-within:outline-action">{media ? "Trocar arte" : "Enviar arte"}<input type="file" accept="image/*,video/*" aria-label={`Enviar arte de ${t.title}`} className="sr-only" onChange={(e) => send(e.target.files?.[0])} /></label>
      </div>
    </article>
  );
}

type DocCurto = { id: string; title: string };

/** Os documentos da tela Documentos ligados a esta lista. */
function ListDocs({ list }: { list: string }) {
  const app = useApp();
  const linked = DOCS.filter((d) => d.lists?.includes(list));
  const free = DOCS.filter((d) => !d.lists?.includes(list));
  const link = (id: string, on: boolean) => { const d = DOCS.find((x) => x.id === id)!; d.lists = on ? [...(d.lists ?? []), list] : (d.lists ?? []).filter((l) => l !== list); touch(); };
  return (
    <Card title="Documentos da lista" action={<Button size="sm" onClick={() => app.navigate("editor-de-documento", `novo|${list}`)}>Novo documento</Button>}>
      {linked.length ? <ul className="divide-y divide-line">{linked.map((d) => <li key={d.id} className="flex items-center gap-2"><button type="button" onClick={() => app.navigate("editor-de-documento", d.id)} className="flex min-h-10 min-w-0 flex-1 items-center gap-2 text-left hover:text-link"><FileText size={15} aria-hidden /><span className="truncate">{d.title}</span></button><Button size="sm" variant="ghost" onClick={() => link(d.id, false)}>Desvincular</Button></li>)}</ul> : <p className="text-muted">Nenhum documento ligado a esta lista.</p>}
      {free.length ? <div className="mt-2 max-w-sm"><Select aria-label="Vincular documento existente" value="" onChange={(e) => link(e.target.value, true)}><option value="" disabled>Vincular documento existente…</option>{free.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}</Select></div> : null}
    </Card>
  );
}

export function ListaScreen() {
  const app = useApp();
  const toast = useToast();
  const lists = app.spaces.flatMap((s) => s.folders.flatMap((f) => f.lists));
  // O endereço pode pedir uma visualização: “lista|planilha”.
  const [wanted, wantedView] = app.param.split("|");
  const list = lists.includes(wanted) ? wanted : lists.includes("Máquina de Conteúdo") ? "Máquina de Conteúdo" : lists[0];
  const setup = app.setupOf(list);
  const [conversas] = useStored<Record<string, unknown[]>>("chat", {});
  const temCanal = setup.channel || (real() && !!conversas[list]);
  const [view, setView] = useState(() => wantedView ?? setup.pinned?.[0] ?? "lista");
  useEffect(() => { if (wantedView) setView(wantedView); }, [app.param]); // eslint-disable-line react-hooks/exhaustive-deps
  const [templates, setTemplates] = useState(false);
  const [q, setQ] = useState("");
  const [saved, setSaved] = useStored("filtrosSalvos", savedFilters());
  const [naming, setNaming] = useState<{ old?: string } | null>(null);
  // Fixadas na frente, na ordem em que foram arrumadas; as outras na ordem da lista. A privada só aparece para quem criou.
  const pinned = setup.pinned ?? [], hidden = setup.privateViews ?? [];
  const visiveis = setup.views.filter((id) => viewDef(id) && (app.role === "Administrador" || !hidden.includes(id)));
  const views = [...pinned.filter((id) => visiveis.includes(id)), ...visiveis.filter((id) => !pinned.includes(id))];
  const current = view === "canal" ? (temCanal ? "canal" : "lista") : views.includes(view) ? view : "lista";
  const tipo = tipoDaVista(current);
  // Cada visualização de cada lista tem a sua configuração. O ponto de partida é o que já estava neste navegador.
  const [legadoColunas] = useColunas(list);
  const [legadoSub] = usePrefSubtarefas(idDaLista(list) ?? list, setup.subMode);
  const vista = useVista<ConfigDaLista>(`${list}|${current}`, {
    group: tipo === "lista" || tipo === "kanban" ? "status" : tipo === "calendario" ? "cliente" : "",
    status: "", priority: "", owner: "", closed: true, sorts: {}, sortAll: null,
    ...legadoColunas, subModo: legadoSub.modo, ocultarMae: legadoSub.ocultarMae, periodo: "month", ocultos: [],
  });
  const cfg = vista.config;
  // A busca também é de cada visualização.
  useEffect(() => { setQ(""); }, [list, current]);
  const f: Filter = { q, status: cfg.status, priority: cfg.priority, owner: cfg.owner, group: cfg.group };
  const setF = ({ q: busca, ...resto }: Filter) => {
    setQ(busca);
    const mudou = Object.fromEntries(Object.entries(resto).filter(([k, v]) => cfg[k as keyof typeof resto] !== v));
    if (Object.keys(mudou).length) vista.mudar(mudou);
  };
  const colunas = cfg, setColunas = vista.mudar;
  const { sorts, sortAll, closed, periodo: mode } = cfg;
  const setSorts = (x: Record<string, Ordem> | ((atual: Record<string, Ordem>) => Record<string, Ordem>)) => vista.mudar({ sorts: typeof x === "function" ? x(cfg.sorts) : x });
  const setSortAll = (x: Ordem) => vista.mudar({ sortAll: x });
  const setClosed = (x: boolean) => vista.mudar({ closed: x });
  const [nomes, guardarNome] = useNomesDeVistas();
  const [renomeando, setRenomeando] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [standardEdit, setStandardEdit] = useState<"format" | "department" | null>(null);
  const [apagar, setApagar] = useState<string | null>(null);
  const [apagarPadrao, setApagarPadrao] = useState<"format" | "department" | null>(null);
  const [padrao, setPadrao] = useStored("opcoesPadrao", STANDARD_OPTIONS);
  const excluida = (col: string) => (col === "formato" && !!padrao.format.excluido) || (col === "departamento" && !!padrao.department.excluido);
  const [rules, setRules] = useState<string | null>(null);
  const [dropField, setDropField] = useState<string | null>(null);
  const [rename, setRename] = useState<Task | null>(null);
  const [sel, setSel] = useState<string[]>([]);
  const [csv, setCsv] = useState(false);
  const [drop, setDrop] = useState(false);
  const [panel, setPanel] = useState(false);
  const [share, setShare] = useState(false);
  const [auto, setAuto] = useState(false);
  const [call, setCall] = useState(false);
  const [search, setSearch] = useState(false);
  const subPref: PrefSubtarefas = { modo: cfg.subModo, ocultarMae: cfg.ocultarMae };
  const flat = subtarefasSoltas(subPref);
  const statuses = app.statusesOf(list);
  const ids = statuses.map((s) => s.id);
  const statusName = (id: string) => statuses.find((s) => s.id === id)?.name ?? id;
  const daLista = app.allTasks.filter((t) => t.list === list && (app.client === "all" || t.client === app.client));
  const all = flat ? itensComSubtarefas(daLista, app.childrenOf, subPref) : app.tasks.filter((t) => t.list === list && (app.client === "all" || t.client === app.client));
  const passa = (t: Task) => (closed || t.status !== "publicado") && (!f.status || t.status === f.status) && (!f.priority || t.priority === f.priority) && (!f.owner || t.owners.includes(f.owner))
    && (t.title.toLowerCase().includes(f.q.toLowerCase()) || (!flat && !t.parent && app.childrenOf(t.id).some((c) => c.title.toLowerCase().includes(f.q.toLowerCase()))));
  const tasks = all.filter(passa);
  // Calendário, gantt, galeria e afins não têm árvore: com as subtarefas expandidas, elas entram logo depois da mãe.
  const itens = flat || subPref.modo !== "expandidas" ? tasks : itensComSubtarefas(daLista, app.childrenOf, subPref, passa);
  const subsOf = (t: Task) => app.childrenOf(t.id).filter((c) => closed || c.status !== "publicado");
  const selected = sel.filter((id) => app.allTasks.some((t) => t.id === id && t.list === list));
  const bulk = (patch: Partial<Task>, what: string) => { selected.forEach((id) => app.patchTask(id, patch, `mudou ${what} em lote`)); toast(`${selected.length} tarefas atualizadas.`); };

  const custom = setup.fields.map((id) => app.fields.find((x) => x.id === id)).filter((x) => !!x);
  const byField = custom.find((x) => x.id === f.group);
  const valueOf = (t: Task, id: string) => { const x = custom.find((c) => c.id === id); return x?.kind === "formula" ? textoDaFormula(x, t, app) : app.values[t.id]?.[id] ?? ""; };
  const week = addDays(TODAY, 7);
  const dueBucket = (d: string) => (!d ? "sem" : d < TODAY ? "atrasadas" : d === TODAY ? "hoje" : d <= week ? "semana" : "depois");
  const groupKey = (t: Task): string => (f.group === "status" ? t.status : f.group === "prioridade" ? t.priority : f.group === "responsavel" ? t.owners[0] ?? "" : f.group === "cliente" ? t.client
    : f.group === "vence" ? dueBucket(t.due) : f.group === "formato" ? t.format : f.group === "departamento" ? t.department : byField ? valueOf(t, byField.id).split("\n")[0] : "");
  const plain = (keys: string[], empty: string): [string, React.ReactNode][] => [...new Set([...keys.filter(Boolean), ""])].map((k) => [k, k || empty]);
  const groups: [string, React.ReactNode][] = f.group === "status" ? statuses.map((s) => [s.id, <span key={s.id} className="inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-xs font-bold uppercase text-white" style={s.cor ? estiloPreenchido(s.cor, s.aparencia) : { background: `var(--tile-${s.color})` }}><StatusRing status={s.id} size={14} inverse list={list} />{s.name}</span>]) : f.group === "prioridade" ? PRIORITIES.map(([p]) => [p, <Priority key={p} level={p} />])
    : f.group === "responsavel" ? plain(PEOPLE, "Sem responsável") : f.group === "cliente" ? [...CLIENTS.map((c): [string, React.ReactNode] => [c.id, <ClientTag key={c.id} id={c.id} />]), ["", "Sem cliente"]]
      : f.group === "vence" ? [["atrasadas", "Atrasadas"], ["hoje", "Hoje"], ["semana", "Próximos 7 dias"], ["depois", "Depois"], ["sem", "Sem vencimento"]]
        : f.group ? plain([...(byField?.options ?? []), ...all.map(groupKey)], "Sem valor") : [["", "Todas"]];
  const family = (rows: Task[]) => rows.flatMap((t) => [t.id, ...(flat ? [] : subsOf(t).map((c) => c.id))]);
  // A tabela do grupo recebe (e devolve) também as subtarefas marcadas; sem isso a caixa delas não marcava nem desmarcava.
  const selection = (inGroup: Task[]) => selecaoDoGrupo(selected, family(inGroup));
  const selFilter = (label: string, key: keyof Filter, options: [string, string][]) => <span className="w-full"><Select aria-label={label} value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })}>{options.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</Select></span>;

  const NUMBERS = ["number", "money", "rating", "progress", "voting"];
  const builtIn = taskColumns(colunas.nativas, ids);
  const available: Column<Task>[] = [
    ...builtIn.filter((c) => c.id !== "titulo" && !excluida(c.id)),
    ...custom.filter((x) => !colunas.ocultas.includes(x.id)).map((field) => ({
      id: field.id, label: field.name, name: <NomeDaColuna field={field} />, width: "11rem",
      render: (t: Task) => <FieldValue field={field} task={t} />, sort: (t: Task) => (field.kind === "formula" ? ordemDaFormula(field, t, app) : NUMBERS.includes(field.kind) ? Number(valueOf(t, field.id) || 0) : valueOf(t, field.id)),
    })),
  ];
  const title = builtIn[0];
  // A coluna Tarefa também muda de lugar; enquanto ninguém mexer, ela é a primeira.
  const place = (id: string) => { const i = colunas.ordem.indexOf(id); return i >= 0 ? i : id === "titulo" ? -1 : colunas.ordem.length; };
  const columns: Column<Task>[] = [
    flat ? { ...title, render: (t: Task) => <span className="block py-1">{t.title}<NomeDaMae task={t} /></span> } : title,
    ...available,
  ].sort((a, b) => place(a.id) - place(b.id));
  const saveOrder = (ids: string[]) => setColunas({ ordem: [...ids, ...colunas.ordem.filter((x) => !ids.includes(x))] });
  const move = (id: string, end: boolean) => { const rest = columns.map((c) => c.id).filter((x) => x !== id); saveOrder(end ? [...rest, id] : [id, ...rest]); };
  const reorder = (from: string, to: string) => {
    const ids = columns.map((c) => c.id), a = ids.indexOf(from), b = ids.indexOf(to);
    if (a < 0 || b < 0) return;
    ids.splice(a, 1); ids.splice(b, 0, from); saveOrder(ids);
  };
  const widths = { valores: colunas.larguras, mudar: (id: string, px: number) => setColunas({ larguras: { ...colunas.larguras, [id]: px } }) };
  const hide = (id: string) => {
    if (custom.some((x) => x.id === id)) setColunas({ ocultas: [...colunas.ocultas, id] });
    else setColunas({ nativas: colunas.nativas.filter((x) => x !== id) });
    toast("Coluna oculta. Para mostrar de novo, abra Campos e colunas.");
  };
  const flip = (order: Ordem | undefined, id: string): Ordem => ({ id, dir: order?.id === id && order.dir === 1 ? -1 : 1 });
  const columnMenu = (groupId: string) => (id: string, close: () => void) => {
    const field = custom.find((x) => x.id === id);
    const local = sorts[groupId] !== undefined ? sorts[groupId] : sortAll;
    const isTitle = id === "titulo";
    const standard = id === "formato" ? "format" : id === "departamento" ? "department" : null;
    return (
      <MenuDaColuna fechar={close} a={{
        classificar: () => setSorts({ ...sorts, [groupId]: flip(local, id) }), sentido: local?.id === id ? local.dir : undefined,
        classificarTudo: () => vista.mudar({ sorts: {}, sortAll: flip(sortAll, id) }), sentidoTudo: sortAll?.id === id ? sortAll.dir : undefined,
        agrupar: isTitle ? undefined : () => setF({ ...f, group: id }),
        editar: field ? () => setEditing(field.id) : id === "status" ? () => app.openStatuses(list) : standard ? () => setStandardEdit(standard) : undefined,
        permissoes: field ? () => setRules(field.name) : undefined,
        inicio: () => move(id, false), fim: () => move(id, true),
        automatizar: isTitle ? undefined : () => setAuto(true),
        ocultar: isTitle ? undefined : () => hide(id),
        duplicar: field ? () => { app.duplicateField(list, field.id); toast(`Campo “${field.name}” duplicado.`); } : undefined,
        remover: field ? () => setDropField(field.id) : undefined,
        excluir: field ? () => setApagar(field.id) : standard ? () => setApagarPadrao(standard) : undefined,
      }} />
    );
  };
  const tableProps = (groupId: string) => ({ onReorder: reorder, larguras: widths, sort: sorts[groupId] !== undefined ? sorts[groupId] : sortAll, onSort: (s: Ordem) => setSorts((x) => ({ ...x, [groupId]: s })), columnMenu: columnMenu(groupId) });
  const isOpen = (t: Task) => setup.open.includes(t.id) !== (subPref.modo === "expandidas");
  const toggle = (t: Task) => app.setSetup(list, { open: setup.open.includes(t.id) ? setup.open.filter((x) => x !== t.id) : [...setup.open, t.id] });
  const addSub = (t: Task) => { app.addTask({ title: "Nova subtarefa", parent: t.id, list, client: t.client }); if (!isOpen(t)) toggle(t); };
  const tree: Tree<Task> = {
    childrenOf: (t) => (flat || t.parent ? [] : subsOf(t)), isOpen: (t) => !flat && isOpen(t), toggle,
    leading: (t) => <StatusPicker status={t.status} label={`Status de ${t.title}`} list={list} onChange={(v) => app.patchTask(t.id, { status: v }, `mudou o status para ${statusName(v)}`)} />,
    // Ordem da linha: setinha, botão de subtarefa, status, renomear, nome e etiquetas.
    antes: (t, depth) => (flat ? null : depth ? <span aria-hidden className="size-5 shrink-0 max-md:size-9" />
      : <IconButton icon={Plus} label={`Adicionar subtarefa em ${t.title}`} size={14} onClick={() => addSub(t)} className={ACAO_DA_LINHA} />),
    depois: (t) => <IconButton icon={Pencil} label={`Renomear ${t.title}`} size={14} onClick={() => setRename(t)} className={ACAO_DA_LINHA} />,
    trailing: (t, depth) => {
      const kids = flat || depth ? [] : app.childrenOf(t.id);
      return (
        <span className="ml-1 flex items-center gap-1">
          {kids.length ? <span className="flex items-center gap-0.5 text-xs tabular-nums text-faint" title="Subtarefas concluídas"><Workflow size={12} aria-hidden />{kids.filter((c) => c.status === "publicado").length}/{kids.length}</span> : null}
          {t.description ? <span title="Tem descrição" className="text-faint"><AlignLeft size={13} aria-hidden /></span> : null}
          {t.client && !colunas.nativas.includes("cliente") ? <ClientTag id={t.client} /> : null}
          <PilulasDaTarefa task={t} />
        </span>
      );
    },
  };
  const chooseSubs = (m: Partial<PrefSubtarefas>) => { vista.mudar({ subModo: m.modo ?? subPref.modo, ocultarMae: m.ocultarMae ?? subPref.ocultarMae }); app.setSetup(list, { open: [] }); setSel([]); };
  const nomeDaVista = (id: string) => nomes[`${list}|${id}`] ?? nomePadrao(id, viewDef(id)?.name ?? id);
  const tabs: Aba[] = [...(temCanal ? [{ id: "canal", name: "Canal", icon: Hash, color: "pink" as const, fixa: true }] : []),
    ...views.map((id) => ({ id, name: nomeDaVista(id), icon: viewDef(id)!.icon, color: viewDef(id)!.color, fixada: pinned.includes(id), privada: hidden.includes(id) }))];
  const data = !["documentos", "atividade", "canal", "whiteboard", "planilha", "formulario", "inserir", "colecao", "arquivos"].includes(tipo);
  const moverAba = (de: string, para: string, fixada: boolean) => {
    const ordem = [...(fixada ? pinned : setup.views)], a = ordem.indexOf(de), b = ordem.indexOf(para);
    if (a < 0 || b < 0) return;
    ordem.splice(a, 1); ordem.splice(b, 0, de);
    app.setSetup(list, fixada ? { pinned: ordem } : { views: ordem });
  };
  const fixar = (id: string) => app.setSetup(list, { pinned: pinned.includes(id) ? pinned.filter((v) => v !== id) : [...pinned, id] });
  const removerVista = (id: string) => {
    app.setSetup(list, { views: setup.views.filter((v) => v !== id), pinned: pinned.filter((v) => v !== id), privateViews: hidden.filter((v) => v !== id) });
    vista.guardar(`${list}|${id}`, undefined); guardarNome(`${list}|${id}`, undefined);
    if (id === current) setView("lista");
  };
  const duplicarVista = (id: string) => {
    const nova = novaInstancia(tipoDaVista(id), [...setup.views, "lista"]);
    const copia = id === current ? cfg : vista.salvas[`${list}|${id}`];
    if (copia) vista.guardar(`${list}|${nova}`, copia);
    guardarNome(`${list}|${nova}`, `${nomeDaVista(id)} (cópia)`);
    app.setSetup(list, { views: [...setup.views, nova] });
    setView(nova);
  };
  /** Pelo menu, escolher um tipo que a lista já tem cria outra visualização dele. */
  const novasVistas = (ids: string[], o?: { priv: boolean; pin: boolean }) => addViews(ids.map((id) => novaInstancia(id, [...setup.views, "lista"])), o);
  const addViews = (add: string[], o: { priv: boolean; pin: boolean } = { priv: false, pin: false }) => {
    const fresh = add.filter((id) => !setup.views.includes(id));
    app.setSetup(list, {
      views: [...setup.views, ...fresh],
      privateViews: o.priv ? [...new Set([...hidden, ...add.filter((id) => id !== "lista")])] : hidden,
      pinned: o.pin ? [...new Set([...pinned, ...add])] : pinned,
    });
    setView(add[0]);
  };
  // Grupos e colunas de status: recolher, ocultar, selecionar tudo (o mesmo menu na lista e no quadro).
  const [recolhidos, setRecolhidos] = useState<string[]>([]);
  const ocultos = cfg.ocultos, setOcultos = (x: string[]) => vista.mudar({ ocultos: x });
  const statusVisiveis = statuses.filter((s) => !ocultos.includes(s.id));
  const recolhe = (k: string, sim: boolean) => setRecolhidos((r) => (sim ? [...new Set([...r, k])] : r.filter((x) => x !== k)));
  const acoesDoStatus = (id: string): AcoesDoGrupo => {
    const chave = `${list}:${current}:${id}`;
    const todas = statusVisiveis.filter((s) => tasks.some((t) => t.status === s.id)).map((s) => `${list}:${current}:${s.id}`);
    const todosRecolhidos = todas.length > 0 && todas.every((k) => recolhidos.includes(k));
    return {
      recolhido: recolhidos.includes(chave), todosRecolhidos,
      recolher: () => recolhe(chave, !recolhidos.includes(chave)),
      recolherTodos: () => setRecolhidos((r) => (todosRecolhidos ? r.filter((x) => !todas.includes(x)) : [...new Set([...r, ...todas])])),
      selecionarTudo: () => setSel((s) => [...new Set([...s, ...family(tasks.filter((t) => t.status === id))])]),
      editar: () => app.openStatuses(list), ocultar: () => setOcultos([...ocultos, id]), automatizar: () => setAuto(true),
    };
  };
  const where = findList(app.spaces, list);
  const groupName: Record<string, string> = { status: "Status", prioridade: "Prioridade", responsavel: "Responsável", cliente: "Cliente", vence: "Vencimento", formato: "Formato", departamento: "Departamento", ...Object.fromEntries(custom.map((x) => [x.id, x.name])), "": "Sem agrupamento" };
  for (const id of ["formato", "departamento"]) if (excluida(id)) delete groupName[id];
  const create = () => app.addTask({ title: "Nova tarefa", list, client: app.client === "all" ? "" : app.client });
  const filtering = !!(f.status || f.priority);

  const camposVisiveis = custom.filter((x) => !colunas.ocultas.includes(x.id));
  const textoDoGrupo = (k: string): string => f.group === "status" ? statusName(k) : f.group === "prioridade" ? PRIORITIES.find(([p]) => p === k)?.[1] ?? "Sem prioridade"
    : f.group === "responsavel" ? k || "Sem responsável" : f.group === "cliente" ? clientOf(k)?.name ?? "Sem cliente"
      : f.group === "vence" ? String(groups.find(([g]) => g === k)?.[1] ?? k) : k || "Sem valor";
  const corDoGrupo = (k: string): string => {
    const s = statuses.find((x) => x.id === k);
    if (f.group === "status") return s?.cor ?? `var(--tile-${s?.color ?? "gray"})`;
    if (f.group === "cliente") return clientOf(k)?.color ?? "var(--tile-gray)";
    if (f.group === "prioridade") return `var(--tile-${({ urgente: "red", alta: "amber", normal: "blue" } as Record<string, string>)[k] ?? "gray"})`;
    const i = groups.findIndex(([g]) => g === k);
    return k ? byField?.coresDasOpcoes?.[k] ?? `var(--tile-${["blue", "pink", "teal", "amber", "violet", "green", "orange", "indigo", "red", "brown"][i % 10]})` : "var(--tile-gray)";
  };
  const secoes: [string, React.ReactNode][] = f.group ? groups.filter(([k]) => tasks.some((t) => groupKey(t) === k)) : [["", "Todas"]];
  // No quadro o agrupamento define as colunas; soltar um cartão muda o valor agrupado.
  const colunasDoQuadro = f.group === "status" || f.group === "vence" ? groups : groups.filter(([k]) => k || tasks.some((t) => !groupKey(t)));
  const doGrupo = (k: string): Partial<Task> | null => f.group === "status" ? { status: k as StatusId } : f.group === "prioridade" ? { priority: k as PriorityId }
    : f.group === "responsavel" ? { owners: k ? [k] : [] } : f.group === "cliente" ? { client: k } : f.group === "formato" ? { format: k } : f.group === "departamento" ? { department: k } : null;
  const moverNoQuadro = (id: string, k: string) => {
    const patch = doGrupo(k);
    if (patch) app.patchTask(id, patch, `moveu para ${textoDoGrupo(k)}`);
    else if (byField && byField.kind !== "formula") app.setValue(id, byField.id, k);
    else toast("Neste agrupamento os cartões não mudam de coluna.");
  };
  const criarNoGrupo = (k: string) => {
    const id = app.addTask({ title: "Nova tarefa", list, client: app.client === "all" ? "" : app.client, ...doGrupo(k) });
    if (byField && k && byField.kind !== "formula") app.setValue(id, byField.id, k);
  };
  /** As visualizações que, agrupadas, se repetem uma vez por grupo. */
  const visao = (itens: Task[], tasks: Task[]) => (
    <>
      {tipo === "galeria" ? <Grid min="14rem">{itens.map((t) => <GalleryCard key={t.id} task={t} campos={camposVisiveis} />)}</Grid> : null}
      {tipo === "gantt" ? <Gantt tasks={itens} /> : null}
      {EXTRA.includes(tipo) ? <ExtraView id={tipo} list={list} tasks={tipo === "mapamental" ? tasks : itens} subtarefas={{ soltas: flat, aberta: isOpen, alternar: toggle }} campos={(t) => <CamposDoCartao task={t} campos={camposVisiveis} />} /> : null}
      {tipo === "carga" ? (
        <Grid min="18rem">{PEOPLE.map((p) => {
          const mine = itens.filter((t) => t.owners.includes(p) && t.status !== "publicado");
          return (
            <Card key={p} title={p} action={<span className="text-xs text-muted">{mine.length} de 5</span>}>
              <Progress value={Math.min(100, mine.length * 20)} label={`Carga de ${p}`} />
              {mine.length > 5 ? <p className="mt-1 text-bad">Acima da capacidade</p> : null}
              <ul className="mt-2 flex flex-col gap-1">{mine.map((t) => <li key={t.id} className="flex items-center gap-2"><ClientDot id={t.client} /><button type="button" onClick={() => app.openTask(t.id)} className="min-w-0 flex-1 truncate text-left hover:text-link">{t.title}</button><span className="text-xs text-faint">{dm(t.due)}</span></li>)}</ul>
            </Card>
          );
        })}</Grid>
      ) : null}
      {tipo === "atividade" ? (
        <Card title="Atividade da lista">
          <ol className="flex flex-col divide-y divide-line">{itensComSubtarefas(app.allTasks.filter((t) => t.list === list), app.childrenOf, subPref).flatMap((t) => [...t.history, ...t.comments.map((c) => ({ ...c, text: `comentou: ${c.text}` }))].map((h, i) => ({ ...h, t, i }))).sort((a, b) => (a.when === "agora" ? -1 : b.when === "agora" ? 1 : 0)).slice(0, 20).map((h) => (
            <li key={h.t.id + h.i + h.text} className="flex items-start gap-2 py-2"><Avatar name={h.who} /><p className="min-w-0 flex-1"><strong>{h.who}</strong> {h.text} em <button type="button" onClick={() => app.openTask(h.t.id)} className="text-link hover:underline">{h.t.title}</button></p><span className="text-xs text-faint">{h.when}</span></li>
          ))}</ol>
        </Card>
      ) : null}
      {tipo === "painel" ? (
        <div className="flex flex-col gap-3">
          <Grid min="10rem"><Stat label="Tarefas" value={String(itens.length)} /><Stat label="Atrasadas" value={String(itens.filter((t) => t.due && t.due < TODAY && t.status !== "publicado").length)} /><Stat label="Em aprovação" value={String(itens.filter((t) => t.status === "aprovacao").length)} /><Stat label="Publicadas" value={String(itens.filter((t) => t.status === "publicado").length)} /></Grid>
          <Grid min="22rem">
            <Card title="Por status"><HBars rows={statuses.map((s) => ({ label: s.name, value: itens.filter((t) => t.status === s.id).length }))} /></Card>
            <Card title="Por cliente"><HBars rows={CLIENTS.map((c) => ({ label: c.name, value: itens.filter((t) => t.client === c.id).length })).filter((r) => r.value)} /></Card>
            <Card title="Vencimentos nos próximos 7 dias"><Chart title="Vencimentos por dia" type="bar" labels={Array.from({ length: 7 }, (_, i) => dm(addDays(TODAY, i)))} series={[{ name: "Tarefas", values: Array.from({ length: 7 }, (_, i) => itens.filter((t) => t.due === addDays(TODAY, i)).length) }]} /></Card>
          </Grid>
        </div>
      ) : null}
    </>
  );

  const switcher = (
    <span className="flex items-center gap-0.5">
      <Popover label="Trocar de lista" role="menu" trigger={(p) => <button type="button" {...p} aria-label={`Lista aberta: ${list}. Trocar de lista`} className="flex min-h-7 items-center gap-1 rounded-md px-1 text-[13px] font-semibold hover:bg-hover max-md:min-h-10"><List size={14} aria-hidden />{list}<ChevronDown size={12} aria-hidden className="text-muted" /></button>}>
        {(close) => <>{lists.map((l) => <MenuItem key={l} icon={List} checked={l === list} onSelect={() => { close(); app.navigate("lista", l); }}>{l}</MenuItem>)}<MenuSeparator /><MenuItem icon={Plus} onSelect={() => { close(); app.newList(where.space, where.folder ?? "Planejamentos"); }}>Nova lista nesta pasta</MenuItem></>}
      </Popover>
      <IconButton icon={Star} label={setup.favorite ? "Tirar dos favoritos" : "Favoritar lista"} aria-pressed={setup.favorite} onClick={() => app.setSetup(list, { favorite: !setup.favorite })} size={14} className={cn("size-6", setup.favorite && "text-[var(--ic-amber)] [&_svg]:fill-current")} />
    </span>
  );

  return (
    <div className="-mt-2 flex flex-col gap-2.5">
      <div className="flex flex-col">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Crumbs {...where} list={list} current={switcher} compacto />
          <div className="ml-auto flex flex-wrap items-center gap-1 max-md:ml-0">
            <Popover label="Chamada" role="menu" align="end" trigger={(p) => <Button {...p} size="sm" variant="ghost" icon={Phone} aria-label="Chamada"><span className="max-sm:sr-only">Chamada</span><ChevronDown size={13} aria-hidden /></Button>}>
              {(close) => <><MenuItem icon={Phone} onSelect={() => { close(); setCall(true); }}>Iniciar chamada agora</MenuItem><MenuItem icon={CalendarPlus} onSelect={() => { close(); app.navigate("agenda"); }}>Agendar reunião</MenuItem></>}
            </Popover>
            <Button size="sm" variant="ghost" icon={Bot} aria-label="Automatizar" onClick={() => setAuto(true)}><span className="max-sm:sr-only">Automatizar</span></Button>
            <Button size="sm" variant="ghost" icon={Users} aria-label="Compartilhar" onClick={() => setShare(true)}><span className="max-sm:sr-only">Compartilhar</span></Button>
            <Popover label="Gerenciar lista" role="menu" align="end" trigger={(p) => <Button {...p} size="sm">Gerenciar</Button>}>
              {(close) => <><MenuItem icon={Columns3} onSelect={() => { close(); setPanel(true); }}>Campos</MenuItem><MenuItem icon={CircleCheck} onSelect={() => { close(); app.openStatuses(list); }}>Configurar status</MenuItem><MenuItem icon={Users} onSelect={() => { close(); app.navigate("espaco", where.space); }}>Membros do espaço</MenuItem><MenuItem icon={Settings2} onSelect={() => { close(); app.navigate("espacos"); }}>Espaços, pastas e listas</MenuItem></>}
            </Popover>
          </div>
        </div>
        <div className="flex items-center gap-1 border-b border-line">
          {temCanal ? null : <Button size="sm" variant="ghost" className="mr-1 shrink-0 !border-line" onClick={() => { if (real()) abrirCanalDaLista(list); else app.setSetup(list, { channel: true }); setView("canal"); toast("Canal criado para esta lista."); }}>Adicionar canal</Button>}
          <div className="min-w-0"><AbasDeVistas abas={tabs} value={current} onChange={setView} mover={moverAba} acoes={{ fixar, renomear: setRenomeando, duplicar: duplicarVista, remover: removerVista }} /></div>
          <AddViewMenu added={[...setup.views, "lista"].map(tipoDaVista)} onAdd={novasVistas} onTemplates={() => setTemplates(true)} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {COM_SUBTAREFAS.includes(tipo) ? (
          <BotaoAgrupar valor={f.group} opcoes={Object.entries(groupName).filter(([id]) => id || tipo !== "kanban")} mudar={(group) => setF({ ...f, group })}
            extra={(close) => <><MenuSeparator /><MenuLabel>Subtarefas</MenuLabel><OpcoesSubtarefas pref={subPref} mudar={chooseSubs} fechar={close} /><MenuSeparator /><MenuItem icon={Settings2} onSelect={() => { close(); app.openStatuses(list); }}>Configurar status</MenuItem></>} />
        ) : null}
        {COM_SUBTAREFAS.includes(tipo) ? <BotaoSubtarefas pref={subPref} mudar={chooseSubs} /> : null}
        {tipo === "calendario" ? <span className="w-32"><Select aria-label="Período do calendário" value={mode} onChange={(e) => vista.mudar({ periodo: e.target.value as "month" | "week" })}><option value="month">Mês</option><option value="week">Semana</option></Select></span> : null}
        <div className="ml-auto flex flex-wrap items-center justify-end gap-0.5">
          {data ? (
            <>
              <IconButton icon={Columns3} label="Campos e colunas" onClick={() => setPanel(true)} />
              <Popover label="Filtros" align="end" className="w-64" trigger={(p) => <IconButton {...p} icon={ListFilter} label={filtering ? "Filtros (ativos)" : "Filtros"} active={filtering} />}>
                {() => (
                  <div className="flex flex-col gap-2 p-1">
                    <Select aria-label="Filtros salvos" value={saved.find(([, v]) => JSON.stringify(v) === JSON.stringify(f))?.[0] ?? ""} onChange={(e) => { const x = saved.find(([n]) => n === e.target.value); if (x) setF(x[1]); }}><option value="" disabled>Filtro sem salvar</option>{saved.map(([n]) => <option key={n}>{n}</option>)}</Select>
                    {selFilter("Status", "status", [["", "Todos os status"], ...statuses.map((x): [string, string] => [x.id, x.name])])}
                    {selFilter("Prioridade", "priority", [["", "Toda prioridade"], ...PRIORITIES])}
                    <Button icon={Save} onClick={() => setNaming({})} disabled={saved.some(([, v]) => JSON.stringify(v) === JSON.stringify(f))}>Salvar filtro</Button>
                    {saved.filter(([n]) => n !== "Tudo").map(([n]) => (
                      <div key={n} className="flex items-center gap-0.5"><button type="button" onClick={() => setF(saved.find(([x]) => x === n)![1])} className="min-h-8 min-w-0 flex-1 truncate rounded-md px-1.5 text-left hover:bg-hover">{n}</button><IconButton icon={Pencil} label={`Renomear filtro ${n}`} size={14} onClick={() => setNaming({ old: n })} /><DeleteButton label={`Excluir filtro ${n}`} size={14} onConfirm={() => setSaved(saved.filter(([x]) => x !== n))} /></div>
                    ))}
                    <Button variant="ghost" onClick={() => setF(EMPTY)}>Limpar filtros</Button>
                  </div>
                )}
              </Popover>
              <IconButton icon={CircleCheck} label="Mostrar concluídas" aria-pressed={closed} active={closed} onClick={() => setClosed(!closed)} />
              <Popover label="Responsável" role="menu" align="end" trigger={(p) => <IconButton {...p} icon={Users} label="Filtrar por responsável" active={!!f.owner} />}>
                {(close) => <>{["", ...PEOPLE].map((n) => <MenuItem key={n} checked={f.owner === n} onSelect={() => { close(); setF({ ...f, owner: n }); }}>{n || "Toda a equipe"}</MenuItem>)}</>}
              </Popover>
              <button type="button" aria-label="Só minhas tarefas" title="Só minhas tarefas" aria-pressed={f.owner === ME} onClick={() => setF({ ...f, owner: f.owner === ME ? "" : ME })} className={cn("flex size-8 items-center justify-center rounded-lg hover:bg-hover max-md:size-10", f.owner === ME && "bg-tint ring-1 ring-action")}><Avatar name={ME} size={20} /></button>
              {search || f.q ? <SearchInput autoFocus aria-label="Buscar tarefa" placeholder="Buscar tarefa" className="w-44" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} onBlur={() => setSearch(false)} /> : <IconButton icon={Search} label="Buscar tarefa" onClick={() => setSearch(true)} />}
              <span aria-hidden className="mx-1 h-5 w-px bg-line" />
            </>
          ) : null}
          <Popover label="Ajustes da visualização" role="menu" align="end" trigger={(p) => <IconButton {...p} icon={Settings} label="Ajustes da visualização" />}>
            {(close) => (
              <>
                <MenuItem icon={Columns3} onSelect={() => { close(); setPanel(true); }}>Campos e colunas</MenuItem>
                <MenuItem icon={Upload} onSelect={() => { close(); setCsv(true); }}>Importar CSV</MenuItem>
                {current !== "canal" ? <MenuItem icon={Pin} onSelect={() => { close(); fixar(current); }}>{pinned.includes(current) ? "Desafixar esta visualização" : "Fixar esta visualização"}</MenuItem> : null}
                {current !== "canal" && current !== "lista" ? <MenuItem icon={Lock} onSelect={() => { close(); app.setSetup(list, { privateViews: hidden.includes(current) ? hidden.filter((v) => v !== current) : [...hidden, current] }); }}>{hidden.includes(current) ? "Tornar visível para a equipe" : "Tornar privada"}</MenuItem> : null}
                {current !== "lista" && current !== "canal" ? <MenuItem icon={Trash2} onSelect={() => { close(); removerVista(current); }}>Remover esta visualização</MenuItem> : null}
                {setup.channel && !real() ? <MenuItem icon={Trash2} onSelect={() => { close(); app.setSetup(list, { channel: false }); setView("lista"); }}>Remover o canal</MenuItem> : null}
              </>
            )}
          </Popover>
          <span className="ml-1 flex">
            <Button variant="primary" icon={Plus} className="rounded-r-none" onClick={create}>Tarefa</Button>
            <Popover label="Mais opções de tarefa" role="menu" align="end" trigger={(p) => <Button {...p} variant="primary" aria-label="Mais opções de tarefa" className="rounded-l-none !border-l-white/40 !px-1.5"><ChevronDown size={14} aria-hidden /></Button>}>
              {(close) => <><MenuItem icon={Plus} onSelect={() => { close(); app.openCreate(); }}>Nova tarefa com detalhes</MenuItem><MenuItem icon={Upload} onSelect={() => { close(); setCsv(true); }}>Importar CSV</MenuItem></>}
            </Popover>
          </span>
        </div>
      </div>
      {selected.length ? (
        <div role="region" aria-label="Edição em lote" className="flex flex-wrap items-center gap-2 rounded-xl bg-tint p-2">
          <strong className="text-tint-ink">{selected.length} {selected.length === 1 ? "selecionada" : "selecionadas"}</strong>
          <span className="w-40"><Select aria-label="Mudar status" value="" onChange={(e) => bulk({ status: e.target.value as StatusId }, "o status")}><option value="" disabled>Status…</option>{statuses.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></span>
          <span className="w-36"><Select aria-label="Mudar prioridade" value="" onChange={(e) => bulk({ priority: e.target.value as PriorityId }, "a prioridade")}><option value="" disabled>Prioridade…</option>{PRIORITIES.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</Select></span>
          <span className="w-44"><Select aria-label="Mudar responsável" value="" onChange={(e) => bulk({ owners: [e.target.value] }, "o responsável")}><option value="" disabled>Responsável…</option>{PEOPLE.map((p) => <option key={p}>{p}</option>)}</Select></span>
          <Input type="date" aria-label="Mudar vencimento" className="!w-40" onChange={(e) => e.target.value && bulk({ due: e.target.value }, "o vencimento")} />
          <Button variant="danger" onClick={() => setDrop(true)}>Excluir</Button>
          <Button variant="ghost" onClick={() => setSel([])}>Limpar seleção</Button>
        </div>
      ) : null}

      {ocultos.some((id) => statuses.some((x) => x.id === id)) && (tipo === "kanban" || (tipo === "lista" && f.group === "status")) ? (
        <p className="flex items-center gap-2 text-xs text-muted">Status ocultos: {statuses.filter((x) => ocultos.includes(x.id)).map((x) => x.name).join(", ")}<Button size="sm" variant="ghost" onClick={() => setOcultos([])}>Mostrar</Button></p>
      ) : null}
      {tipo === "lista" || tipo === "tabela" ? (tasks.length ? <div className={f.group ? "overflow-x-auto" : undefined}><div className={f.group ? "flex flex-col gap-4" : undefined}>
      {f.group ? <Table {...tableProps(f.group)} limpo cabecalho="so" label="Colunas" tree={tree} columns={columns} onAddColumn={() => setPanel(true)} rows={tasks} selected={selection(tasks).marcadas} onSelect={(ids) => setSel(selection(tasks).trocar(ids as string[]))} /> : null}
      {secoes.filter(([k]) => !(tipo === "lista" && f.group === "status" && ocultos.includes(k))).map(([k, label]) => {
        const rows = f.group ? tasks.filter((t) => groupKey(t) === k) : tasks;
        const tabela = <Table {...tableProps(f.group || (tipo === "tabela" ? "tabela" : ""))} limpo cabecalho={f.group ? "sem" : undefined} label={tipo === "tabela" && !f.group ? "Tabela de tarefas" : `Tarefas: ${k || "todas"}`} tree={tree} columns={columns} onAddColumn={() => setPanel(true)} rows={rows} selected={selection(rows).marcadas} onSelect={(ids) => setSel(selection(rows).trocar(ids as string[]))} onOpen={(t) => app.openTask(t.id)} />;
        if (tipo === "tabela" && !f.group) return <div key="tabela">{tabela}</div>;
        const chave = `${list}:${current}:${k}`;
        return (
          <details key={f.group + k} className="group/g" open={!recolhidos.includes(chave)} onToggle={(e) => recolhe(chave, !e.currentTarget.open)}>
            <summary className="flex min-h-8 cursor-pointer list-none items-center gap-2">
              <span className="w-7 shrink-0 pl-3 md:opacity-0 md:focus-within:opacity-100 md:group-hover/g:opacity-100"><Checkbox label="Selecionar o grupo" hideLabel checked={rows.every((t) => selection(rows).marcadas.includes(t.id))} indeterminate={!rows.every((t) => selection(rows).marcadas.includes(t.id)) && selection(rows).marcadas.length > 0} onChange={(v) => setSel(selection(rows).trocar(v ? family(rows) : []))} /></span>
              <ChevronDown size={14} aria-hidden className="ml-3 shrink-0 -rotate-90 text-muted group-open/g:rotate-0" />{f.group === "status"
              ? <MenuDoStatus nome={statusName(k)} acoes={acoesDoStatus(k)}><span className="font-semibold">{label}</span><span className="text-xs text-faint">{rows.length}</span></MenuDoStatus>
              : <><span className="font-semibold">{label}</span><span className="text-xs text-faint">{rows.length}</span></>}</summary>
            {tabela}
          </details>
        );
      })}
      </div></div> : <div className="rounded-xl border border-line bg-surface"><EmptyState title="Nenhuma tarefa" text={all.length ? "Mude os filtros ou o cliente." : "Esta lista ainda está vazia."} action={<Button variant="primary" icon={Plus} onClick={create}>Criar tarefa</Button>} /></div>) : null}
      {tipo === "kanban" ? <Board columns={colunasDoQuadro.filter(([k]) => !(f.group === "status" && ocultos.includes(k))).map(([k, label]) => ({ id: k, label: textoDoGrupo(k), name: f.group === "status" ? <MenuDoStatus nome={statusName(k)} acoes={acoesDoStatus(k)}><StatusPill status={k} list={list} /></MenuDoStatus> : label, abrir: f.group === "status" && recolhidos.includes(`${list}:${current}:${k}`) ? () => recolhe(`${list}:${current}:${k}`, false) : undefined }))} marcado={(t) => selected.includes(t.id)} items={tasks} colOf={groupKey} onMove={moverNoQuadro} onAdd={criarNoGrupo} render={(t) => <Card_ t={t} subs={flat || t.parent ? [] : subsOf(t)} aberta={isOpen(t)} alternar={() => toggle(t)} nativas={colunas.nativas} campos={camposVisiveis} />} /> : null}
      {tipo === "calendario" ? (
        <>
          {f.group ? <Legenda titulo={groupName[f.group]} itens={groups.filter(([k]) => itens.some((t) => t.due && groupKey(t) === k)).map(([k]) => ({ id: k, nome: textoDoGrupo(k), cor: corDoGrupo(k) }))} /> : null}
          <Calendar mode={mode} items={itens.filter((t) => t.due).map((t) => ({ id: t.id, date: t.due, title: t.parent && !flat ? `↳ ${t.title}` : t.title, color: f.group ? corDoGrupo(groupKey(t)) : clientOf(t.client)?.color, detail: camposVisiveis.map((c) => valueOf(t, c.id)).filter(Boolean).join(" · "), onClick: () => app.openTask(t.id) }))} />
        </>
      ) : null}
      {COM_SUBTAREFAS.includes(tipo) && !["lista", "tabela", "kanban", "calendario"].includes(tipo) ? (
        f.group ? groups.filter(([k]) => itens.some((t) => groupKey(t) === k)).map(([k, label]) => (
          <details key={f.group + k} open>
            <summary className="mb-1.5 flex min-h-8 items-center gap-2"><span className="font-semibold">{label}</span><span className="text-xs text-faint">{itens.filter((t) => groupKey(t) === k).length}</span></summary>
            {visao(itens.filter((t) => groupKey(t) === k), tasks.filter((t) => groupKey(t) === k))}
          </details>
        )) : visao(itens, tasks)
      ) : null}
      {EXTRA.includes(tipo) && !COM_SUBTAREFAS.includes(tipo) ? <ExtraView id={tipo} list={list} tasks={itens} subtarefas={{ soltas: flat, aberta: isOpen, alternar: toggle }} /> : null}
      {tipo === "documentos" ? (real() && idDaLista(list) ? <DocumentosDaLista key={list} listaId={idDaLista(list)!} /> : <ListDocs list={list} />) : null}
      <ViewTemplates open={templates} onClose={() => setTemplates(false)} views={setup.views} onApply={(ids) => addViews(ids)} />

      {current === "canal" ? <Channel list={list} /> : null}

      <FieldsPanel open={panel} onClose={() => setPanel(false)} list={list} columns={[...COLS.filter(([id]) => !excluida(id)), ...custom.map((x): [string, string] => [x.id, x.name])]}
        excluidas={COLS.filter(([id]) => excluida(id)).map(([id, n]): [string, string] => [id, n])} onRestaurar={(id) => { const k = id === "formato" ? "format" : "department"; setPadrao({ ...padrao, [k]: { ...padrao[k], excluido: false } }); }}
        visible={[...colunas.nativas, ...custom.map((x) => x.id).filter((id) => !colunas.ocultas.includes(id))]}
        onColumns={(v) => setColunas({ nativas: COLS.map(([id]) => id as string).filter((id) => v.includes(id)), ocultas: custom.map((x) => x.id).filter((id) => !v.includes(id)) })} />
      <EditarCampo campo={custom.find((x) => x.id === editing) ?? null} fechar={() => setEditing(null)} />
      <EditarPadrao campo={standardEdit} fechar={() => setStandardEdit(null)} />
      <ExcluirCampo campo={custom.find((x) => x.id === apagar) ?? null} fechar={() => setApagar(null)} />
      <ExcluirCampoPadrao campo={apagarPadrao} fechar={() => setApagarPadrao(null)} />
      <Dialog open={rules !== null} onClose={() => setRules(null)} title="Privacidade e permissões" footer={<Button variant="primary" onClick={() => setRules(null)}>Entendi</Button>}>
        <p>Hoje, quem pode ver e editar uma tarefa também vê e edita o campo “{rules}”. O banco de dados garante essa regra.</p>
        <p className="mt-2 text-muted">Restringir um campo só a algumas pessoas ainda não existe nesta plataforma.</p>
      </Dialog>
      <Confirm open={dropField !== null} title="Remover desta lista" text={`Tirar o campo “${custom.find((x) => x.id === dropField)?.name ?? ""}” desta lista? Os valores ficam guardados e voltam se você adicionar o campo de novo.`} action="Remover" onClose={() => setDropField(null)} onConfirm={() => app.setSetup(list, { fields: setup.fields.filter((x) => x !== dropField) })} />
      <AvisoSalvarVista aberto={vista.perguntar && current !== "canal"} salvar={() => { vista.salvar(); toast("Visualização salva."); }} reverter={vista.reverter} dispensar={vista.dispensar} />
      <FormDialog open={!!renomeando} title="Renomear visualização" onClose={() => setRenomeando(null)} initial={{ name: renomeando ? nomeDaVista(renomeando) : "" }} fields={[{ key: "name", label: "Nome", required: true }]}
        onSave={({ name }) => renomeando && guardarNome(`${list}|${renomeando}`, name.trim())} />
      <FormDialog open={!!rename} title="Renomear tarefa" onClose={() => setRename(null)} initial={{ name: rename?.title ?? "" }} fields={[{ key: "name", label: "Nome da tarefa", required: true }]}
        onSave={({ name }) => rename && app.patchTask(rename.id, { title: name.trim() }, "renomeou a tarefa")} />
      <MenuDaTarefa renomear={setRename} subtarefa={addSub} />
      <Share open={share} onClose={() => setShare(false)} list={list} />
      <Automations key={list} open={auto} onClose={() => setAuto(false)} list={list} />
      <Call open={call} onClose={() => setCall(false)} list={list} />
      <ImportCsv open={csv} onClose={() => setCsv(false)} list={list} />
      <FormDialog open={!!naming} title={naming?.old ? "Renomear filtro" : "Salvar filtro"} onClose={() => setNaming(null)} initial={{ name: naming?.old ?? "" }} fields={[{ key: "name", label: "Nome do filtro", required: true }]}
        onSave={({ name }) => { setSaved(naming?.old ? saved.map(([n, v]) => (n === naming.old ? [name, v] : [n, v])) : [...saved, [name, f]]); toast(`Filtro “${name}” salvo.`); }} />
      <Confirm open={drop} title="Excluir tarefas" text={`Excluir ${selected.length} tarefas selecionadas? Não dá para desfazer.`} action="Excluir" onClose={() => setDrop(false)} onConfirm={() => { app.removeTasks(selected); setSel([]); }} />
    </div>
  );
}
