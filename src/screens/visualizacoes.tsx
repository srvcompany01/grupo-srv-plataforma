"use client";

/** As visualizações que se adicionam a uma lista: o menu e as telas de cada uma. */
import {
  Activity, CalendarDays, ChartColumn, Check, ChevronLeft, ChevronRight, Code, Download, FileSpreadsheet, FileText, Files, Folder, FormInput, GanttChart, Images, Kanban,
  LayoutDashboard, List, Map as MapIcon, MapPin, Network, Paperclip, PenTool, Plus, Search, Table2, Users, Wand2, type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { addDays, clientOf, daysBetween, dm, PEOPLE, TODAY, type Task } from "@/lib/example";
import { download, downloadFile, toCsv, type FileRef } from "@/lib/files";
import { defaultTheme, TEMPLATES, uid } from "@/lib/forms";
import { real } from "@/lib/dados-reais";
import { useStored } from "@/lib/store";
import { ClientTag, StatusPill, Avatar } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { IconTile, type TileColor } from "@/components/ui/icon-tile";
import { Card, EmptyState } from "@/components/ui/states";
import { StatusRing } from "@/components/ui/status-ring";
import { useToast } from "@/components/ui/toast";
import { useApp } from "@/components/shell/app-context";
import { DeleteButton, DeleteAction, FileDrop, FilePreview } from "@/components/blocks";
import { useForms } from "./formularios-dados";
import { BoardEditor } from "./gestao";

/* ---------- Catálogo ---------- */

type Section = "tarefas" | "arquivos" | "personalizados";
export interface ViewDef { id: string; name: string; icon: LucideIcon; color: TileColor; section: Section; hint: string; words: string; beta?: boolean }
const v = (id: string, name: string, icon: LucideIcon, color: TileColor, section: Section, hint: string, words: string, beta?: boolean): ViewDef => ({ id, name, icon, color, section, hint, words, beta });

/** A ordem segue a leitura do menu: três colunas por linha. */
export const VIEW_DEFS: ViewDef[] = [
  v("lista", "Lista", List, "gray", "tarefas", "Tarefas agrupadas em linhas", "linhas status agrupar"),
  v("gantt", "Gantt", GanttChart, "red", "tarefas", "Início e fim de cada tarefa", "prazo cronograma datas duração planejamento projeto"),
  v("calendario", "Calendário", CalendarDays, "orange", "tarefas", "Por data de vencimento", "data prazo mês semana vencimento agenda publicação"),
  v("kanban", "Quadro", Kanban, "blue", "tarefas", "Cartões em colunas por status", "kanban cartões colunas status arrastar fluxo"),
  v("painel", "Painéis", LayoutDashboard, "violet", "tarefas", "Números e gráficos", "gráficos números indicadores relatório dashboard métricas"),
  v("tabela", "Tabela", Table2, "green", "tarefas", "Planilha com as tarefas", "colunas planilha campos ordenar"),
  v("linha", "Linha do tempo", ChartColumn, "orange", "tarefas", "O que cada pessoa faz ao longo das semanas", "prazo semanas tempo pessoa cronograma"),
  v("atividade", "Atividade", Activity, "blue", "tarefas", "O que mudou na lista", "histórico mudanças quem fez registro"),
  v("carga", "Carga de trabalho", Users, "teal", "tarefas", "Capacidade da equipe", "capacidade sobrecarga horas equipe distribuição"),
  v("mapamental", "Mapa mental", Network, "pink", "tarefas", "Lista, tarefas e subtarefas em ramos", "ideias ramos árvore brainstorm organizar subtarefas"),
  v("equipe", "Equipe", Users, "violet", "tarefas", "Uma coluna para cada pessoa", "pessoas time responsável quem está fazendo"),
  v("mapa", "Mapa", MapIcon, "orange", "tarefas", "Tarefas por bairro", "local bairro endereço região Belém visita gravação"),
  v("galeria", "Galeria", Images, "indigo", "tarefas", "Capas das peças", "imagens artes posts capas fotos vídeos"),
  v("documentos", "Documento", FileText, "blue", "arquivos", "Textos ligados à lista", "texto doc briefing roteiro ata"),
  v("whiteboard", "Whiteboard", PenTool, "yellow", "arquivos", "Quadro branco da lista", "desenho quadro branco notas fluxo rabisco"),
  v("planilha", "Planilha", FileSpreadsheet, "green", "arquivos", "Células e fórmulas", "excel fórmulas contas valores orçamento soma", true),
  v("formulario", "Formulário", FormInput, "indigo", "arquivos", "Respostas viram tarefas aqui", "perguntas captação lead pedido briefing"),
  v("inserir", "Inserir", Code, "black", "arquivos", "Outra página dentro da lista", "incorporar site link embed código"),
  v("colecao", "Coleção", Folder, "orange", "arquivos", "Itens guardados com etiquetas", "biblioteca referências catálogo produtos itens"),
  v("arquivos", "Arquivos", Paperclip, "brown", "personalizados", "Anexos das tarefas e da lista", "anexos fotos pdf upload", true),
];
/** "lista#2" é outra visualização do mesmo tipo. */
export const viewDef = (id: string) => VIEW_DEFS.find((x) => x.id === id.split("#")[0]);

const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const STOP = new Set(["quero", "ver", "das", "dos", "uma", "para", "com", "por", "minha", "meu", "que", "tarefa", "tarefas", "visualizacao", "visualizar", "mostrar", "como", "cada"]);
/** Acha pelo nome ou pela descrição: “ver prazos” leva a Calendário e Gantt. */
export function searchViews(query: string): ViewDef[] {
  const q = plain(query.trim());
  if (!q) return VIEW_DEFS;
  const words = q.split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w));
  return VIEW_DEFS.map((d) => {
    const name = plain(d.name), hay = `${name} ${plain(d.words)} ${plain(d.hint)}`;
    const score = (name.includes(q) ? 100 : 0) + words.reduce((n, w) => n + (name.includes(w) ? 10 : hay.includes(w.slice(0, Math.max(4, w.length - 2))) ? 1 : 0), 0);
    return { d, score };
  }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score).map((x) => x.d);
}

/* ---------- Menu ---------- */

export interface AddOptions { priv: boolean; pin: boolean }

export function AddViewMenu({ added, onAdd, onTemplates }: { added: string[]; onAdd: (ids: string[], o: AddOptions) => void; onTemplates: () => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [priv, setPriv] = useState(false);
  const [pin, setPin] = useState(false);
  const [box, setBox] = useState<{ left: number; top: number; width: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const close = (focus = true) => { setOpen(false); if (focus) button.current?.focus(); };
  const show = () => {
    const r = button.current!.getBoundingClientRect();
    const width = Math.min(608, window.innerWidth - 16);
    const top = Math.max(8, Math.min(r.bottom + 6, window.innerHeight - 520));
    setBox(window.innerWidth < 768 ? null : { left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)), top, width });
    setQ(""); setPriv(false); setPin(false); setOpen(true);
  };
  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector("input")?.focus();
    const outside = (e: PointerEvent) => { const t = e.target as Node; if (!panel.current?.contains(t) && !button.current?.contains(t)) setOpen(false); };
    const resize = () => setOpen(false);
    document.addEventListener("pointerdown", outside);
    window.addEventListener("resize", resize);
    return () => { document.removeEventListener("pointerdown", outside); window.removeEventListener("resize", resize); };
  }, [open]);

  const pick = (id: string) => { close(false); if (id === "meus-modelos") onTemplates(); else onAdd([id], { priv, pin }); };
  const found = searchViews(q);
  const Item = ({ id, name, icon, color, beta, hint }: { id: string; name: string; icon: LucideIcon; color: TileColor; beta?: boolean; hint: string }) => {
    const has = added.includes(id);
    return (
      <button type="button" data-view={id} title={hint} onClick={() => pick(id)} aria-label={has ? `${name}, já adicionada` : name}
        className="flex min-h-10 min-w-0 items-center gap-2 rounded-lg px-1.5 text-left hover:bg-hover max-md:min-h-11">
        <IconTile icon={icon} color={color} size={24} />
        <span className="min-w-0 truncate">{name}</span>
        {beta ? <span className="shrink-0 rounded bg-subtle px-1 text-[10px] font-semibold text-muted">Beta</span> : null}
        {has ? <Check size={14} aria-hidden className="ml-auto shrink-0 text-muted" /> : null}
      </button>
    );
  };
  const grid = (items: ReactNode) => <div className="grid grid-cols-3 gap-x-2 gap-y-0.5 max-md:grid-cols-2">{items}</div>;
  const section = (s: Section) => VIEW_DEFS.filter((d) => d.section === s).map((d) => <Item key={d.id} {...d} />);
  const heading = "px-1.5 pb-1.5 pt-3 text-xs font-medium text-muted";

  return (
    <>
      <button ref={button} type="button" aria-label="Adicionar visualização" aria-haspopup="dialog" aria-expanded={open} onClick={() => (open ? close() : show())}
        className="flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 text-[13px] text-muted hover:bg-hover hover:text-ink max-md:h-10">
        <Plus size={14} aria-hidden /><span className="max-sm:sr-only">Visualização</span>
      </button>
      {open ? (
        <div ref={panel} role="dialog" aria-label="Adicionar visualização" onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); } }}
          style={box ? { left: box.left, top: box.top, width: box.width, maxHeight: `calc(100dvh - ${box.top + 8}px)` } : undefined}
          className={cn("fixed z-40 flex flex-col overflow-y-auto rounded-2xl border border-line bg-raised shadow-pop", !box && "inset-x-2 bottom-2 max-h-[85dvh]")}>
          <div className="p-3 pb-0">
            <label className="flex h-11 items-center gap-2 rounded-xl border border-line-strong bg-surface px-3 focus-within:border-action">
              <Search size={17} aria-hidden className="shrink-0 text-faint" />
              <input aria-label="Pesquise ou descreva sua visualização" placeholder="Pesquise ou descreva sua visualização" value={q} onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && found[0]) { e.preventDefault(); pick(found[0].id); } }}
                className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-faint focus-visible:outline-none max-md:text-[16px]" />
            </label>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-subtle px-3 py-1.5">
              <label className="flex min-h-8 cursor-pointer items-center gap-2"><input type="checkbox" checked={priv} onChange={(e) => setPriv(e.target.checked)} className="size-4 accent-[var(--action)]" />Visualização privada</label>
              <label className="flex min-h-8 cursor-pointer items-center gap-2"><input type="checkbox" checked={pin} onChange={(e) => setPin(e.target.checked)} className="size-4 accent-[var(--action)]" />Fixar visualização</label>
              <Button size="sm" icon={Wand2} className="ml-auto" onClick={() => { close(false); onTemplates(); }}>Modelos</Button>
            </div>
          </div>
          <div className="px-3 pb-3">
            {q.trim() ? (
              <>
                <p role="status" className={heading}>{found.length ? `Resultados (${found.length})` : "Nada com essa descrição. Tente “prazos”, “equipe” ou “arquivos”."}</p>
                {grid(found.map((d) => <Item key={d.id} {...d} />))}
              </>
            ) : (
              <>
                <p className={heading}>Visualizações para tarefas</p>{grid(section("tarefas"))}
                <p className={cn(heading, "mt-2 border-t border-line")}>Arquivos</p>{grid(section("arquivos"))}
                <p className={cn(heading, "mt-2 border-t border-line")}>Personalizados</p>
                {grid(<><Item id="meus-modelos" name="Meus modelos" icon={Wand2} color="pink" hint="Conjuntos de visualizações que você salvou" />{section("personalizados")}</>)}
              </>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}

/* ---------- Modelos de visualização ---------- */

const READY: [string, string, string[]][] = [
  ["Conteúdo", "Produção e calendário de posts", ["kanban", "calendario", "galeria"]],
  ["Projeto", "Prazos e capacidade", ["gantt", "linha", "carga"]],
  ["Comercial", "Funil e captação", ["kanban", "tabela", "formulario"]],
  ["Equipe", "Quem faz o quê", ["equipe", "carga", "atividade"]],
];

export function ViewTemplates({ open, onClose, views, onApply }: { open: boolean; onClose: () => void; views: string[]; onApply: (ids: string[]) => void }) {
  const toast = useToast();
  const [mine, setMine] = useStored<{ id: string; name: string; views: string[] }[]>("modelosVisualizacao", []);
  const [name, setName] = useState("");
  const names = (ids: string[]) => ids.map((i) => viewDef(i)?.name).filter(Boolean).join(", ");
  const row = (title: string, hint: string, ids: string[], extra?: ReactNode) => (
    <li key={title} className="flex flex-wrap items-center gap-2 py-2">
      <span className="min-w-0 flex-1"><span className="block font-medium">{title}</span><span className="block text-xs text-muted">{hint}</span></span>
      <Button size="sm" onClick={() => { onApply(ids); onClose(); toast(`Modelo “${title}” aplicado.`); }}>Usar</Button>{extra}
    </li>
  );
  return (
    <Dialog open={open} onClose={onClose} title="Modelos de visualização" footer={<Button onClick={onClose}>Fechar</Button>}>
      <h3 className="font-semibold">Prontos</h3>
      <ul className="divide-y divide-line">{READY.map(([n, hint, ids]) => row(n, `${hint}: ${names(ids)}`, ids))}</ul>
      <h3 className="mt-3 font-semibold">Meus modelos</h3>
      {mine.length ? <ul className="divide-y divide-line">{mine.map((m) => row(m.name, names(m.views), m.views, <DeleteButton label={`Excluir modelo ${m.name}`} size={14} onConfirm={() => setMine((all) => all.filter((x) => x.id !== m.id))} />))}</ul>
        : <p className="py-2 text-muted">Você ainda não salvou nenhum modelo.</p>}
      <form className="mt-2 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; setMine((all) => [...all, { id: uid("mv"), name: name.trim(), views }]); setName(""); toast("Modelo salvo."); }}>
        <div className="min-w-0 flex-1"><Field label="Salvar as visualizações desta lista como modelo" hint={names(views)}>{(p) => <Input {...p} placeholder="Nome do modelo" value={name} onChange={(e) => setName(e.target.value)} />}</Field></div>
        <Button type="submit" variant="primary" disabled={!name.trim()} className="mb-5">Salvar</Button>
      </form>
    </Dialog>
  );
}

/* ---------- Linha do tempo (uma faixa por pessoa) ---------- */

function Timeline({ tasks }: { tasks: Task[] }) {
  const app = useApp();
  const [shift, setShift] = useState(0);
  const [span, setSpan] = useState(21);
  const from = addDays(TODAY, shift - 7);
  const end = addDays(from, span);
  const start = (t: Task) => t.start || t.due || TODAY;
  const last = (t: Task) => (t.due && t.due >= start(t) ? t.due : start(t));
  const pos = (d: string) => (daysBetween(from, d) / span) * 100;
  const rows = [...PEOPLE, ""].map((person) => {
    const lanes: string[] = [];
    const items = tasks.filter((t) => (t.owners[0] ?? "") === person && last(t) >= from && start(t) < end)
      .sort((a, b) => start(a).localeCompare(start(b)))
      .map((t) => { let lane = lanes.findIndex((busy) => busy < start(t)); if (lane < 0) lane = lanes.length; lanes[lane] = last(t); return { t, lane }; });
    return { person, items, lanes: Math.max(1, lanes.length) };
  }).filter((r) => r.person || r.items.length);
  const marks = Array.from({ length: Math.ceil(span / 7) }, (_, i) => i * 7);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <IconButton icon={ChevronLeft} label="Semanas anteriores" onClick={() => setShift(shift - 7)} />
        <Button size="sm" onClick={() => setShift(0)}>Hoje</Button>
        <IconButton icon={ChevronRight} label="Próximas semanas" onClick={() => setShift(shift + 7)} />
        <span className="w-36"><Select aria-label="Período da linha do tempo" value={span} onChange={(e) => setSpan(Number(e.target.value))}><option value={14}>2 semanas</option><option value={21}>3 semanas</option><option value={42}>6 semanas</option></Select></span>
        <span className="text-muted">{dm(from)} a {dm(addDays(end, -1))}</span>
      </div>
      <div className="overflow-x-auto rounded-xl border border-line bg-surface">
        <div className="min-w-[48rem]">
          <div className="flex border-b border-line text-xs text-muted"><div className="w-44 shrink-0 px-3 py-1.5">Pessoa</div><div className="relative h-7 flex-1">{marks.map((d) => <span key={d} className="absolute top-1.5" style={{ left: `${(d / span) * 100}%` }}>{dm(addDays(from, d))}</span>)}</div></div>
          {rows.map(({ person, items, lanes }) => (
            <div key={person || "-"} className="flex border-b border-line last:border-0">
              <div className="flex w-44 shrink-0 items-center gap-2 px-3 py-2">{person ? <Avatar name={person} /> : null}<span className="truncate">{person || "Sem responsável"}</span></div>
              <div role="list" aria-label={`Tarefas de ${person || "ninguém"}`} className="relative flex-1 border-l border-line" style={{ height: lanes * 30 + 10 }}>
                {marks.map((d) => <span key={d} aria-hidden className="absolute inset-y-0 w-px bg-line" style={{ left: `${(d / span) * 100}%` }} />)}
                <span aria-hidden className="absolute inset-y-0 w-0.5 bg-action" style={{ left: `${pos(TODAY)}%` }} />
                {items.map(({ t, lane }) => {
                  const a = Math.max(0, pos(start(t))), b = Math.min(100, pos(addDays(last(t), 1)));
                  return (
                    <div role="listitem" key={t.id}>
                      <button type="button" onClick={() => app.openTask(t.id)} title={`${t.title}: ${dm(start(t))} a ${dm(last(t))}`} aria-label={`${t.title}: de ${dm(start(t))} a ${dm(last(t))}`}
                        className="absolute flex h-6 items-center gap-1 overflow-hidden rounded-md border border-line-strong bg-raised px-1 text-left text-xs shadow-sm hover:border-action" style={{ left: `${a}%`, width: `${Math.max(3, b - a)}%`, top: 5 + lane * 30 }}>
                        <span aria-hidden className="h-4 w-1 shrink-0 rounded-full" style={{ background: clientOf(t.client)?.color ?? "var(--s1)" }} /><span className="truncate">{t.title}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
      {!rows.some((r) => r.items.length) ? <p className="text-center text-muted">Nenhuma tarefa neste período.</p> : null}
    </div>
  );
}

/* ---------- Mapa mental ---------- */

const BRANCH = "relative py-1 pl-5 before:absolute before:left-0 before:top-0 before:h-full before:w-px before:bg-line-strong first:before:top-1/2 first:before:h-1/2 last:before:h-1/2 only:before:hidden after:absolute after:left-0 after:top-1/2 after:h-px after:w-5 after:bg-line-strong";

export interface SubtarefasDaTela { soltas: boolean; aberta: (t: Task) => boolean; alternar: (t: Task) => void }

function MindMap({ list, tasks, subtarefas }: { list: string; tasks: Task[]; subtarefas?: SubtarefasDaTela }) {
  const app = useApp();
  const [shut, setShut] = useState<string[]>([]);
  const abrir = (t: Task) => (subtarefas ? subtarefas.aberta(t) : !shut.includes(t.id));
  const alternar = (t: Task) => (subtarefas ? subtarefas.alternar(t) : setShut((s) => (s.includes(t.id) ? s.filter((x) => x !== t.id) : [...s, t.id])));
  const node = (t: Task, sub?: boolean) => (
    <span className={cn("flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface py-1 pl-1.5 pr-1", sub && "border-dashed")}>
      <StatusRing status={t.status} list={list} size={14} />
      <button type="button" onClick={() => app.openTask(t.id)} className="max-w-64 truncate text-left hover:text-link">{t.title}</button>
      {!sub && !t.parent ? <IconButton icon={Plus} size={13} label={`Novo ramo em ${t.title}`} className="size-6" onClick={() => { app.addTask({ title: "Nova subtarefa", parent: t.id, list, client: t.client }); if (!abrir(t)) alternar(t); }} /> : null}
    </span>
  );
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-surface p-4">
      <div className="flex min-w-max items-center">
        <span className="rail-gradient flex max-w-56 items-center gap-2 rounded-xl px-3 py-2 font-semibold text-white"><Network size={16} aria-hidden /><span className="truncate">{list}</span></span>
        <span aria-hidden className="h-px w-5 bg-line-strong" />
        <ul>
          {tasks.map((t) => {
            const subs = subtarefas?.soltas ? [] : app.childrenOf(t.id), open = abrir(t);
            return (
              <li key={t.id} className={BRANCH}>
                <div className="flex items-center">
                  {node(t)}
                  {subs.length ? <button type="button" aria-expanded={open} aria-label={`${open ? "Recolher" : "Abrir"} ramos de ${t.title}`} onClick={() => alternar(t)} className="mx-1 flex size-6 items-center justify-center rounded-full border border-line-strong text-xs font-semibold text-muted hover:bg-hover">{open ? "−" : subs.length}</button> : null}
                  {subs.length && open ? <ul>{subs.map((c) => <li key={c.id} className={BRANCH}>{node(c, true)}</li>)}</ul> : null}
                </div>
              </li>
            );
          })}
          <li className={BRANCH}><Button size="sm" icon={Plus} onClick={() => app.addTask({ title: "Nova tarefa", list, client: app.client === "all" ? "" : app.client })}>Tarefa</Button></li>
        </ul>
      </div>
    </div>
  );
}

/* ---------- Equipe ---------- */

function TeamBoard({ list, tasks, campos }: { list: string; tasks: Task[]; campos?: (t: Task) => ReactNode }) {
  const app = useApp();
  return (
    <div className="flex gap-3 overflow-x-auto pb-1">
      {[...PEOPLE, ""].map((person) => {
        const mine = tasks.filter((t) => (t.owners[0] ?? "") === person);
        if (!person && !mine.length) return null;
        const done = mine.filter((t) => t.status === "publicado").length;
        const late = mine.filter((t) => t.status !== "publicado" && t.due && t.due < TODAY).length;
        return (
          <section key={person || "-"} aria-label={person || "Sem responsável"} className="flex w-64 shrink-0 flex-col gap-2 rounded-xl bg-subtle p-2">
            <header className="flex items-center gap-2">{person ? <Avatar name={person} size={28} /> : null}<div className="min-w-0"><h3 className="truncate font-semibold">{person || "Sem responsável"}</h3><p className="text-xs text-muted">{mine.length - done} abertas, {done} concluídas{late ? <span className="font-semibold text-bad">, {late} atrasadas</span> : null}</p></div></header>
            {mine.map((t) => (
              <article key={t.id} className="rounded-lg border border-line bg-surface p-2">
                <button type="button" onClick={() => app.openTask(t.id)} className="block w-full text-left font-medium hover:text-link">{t.title}</button>
                <div className="my-1.5 flex flex-wrap items-center gap-1.5">{t.client ? <ClientTag id={t.client} /> : null}<StatusPill status={t.status} list={list} />{t.due ? <span className="text-xs tabular-nums text-muted">{dm(t.due)}</span> : null}</div>
                {campos?.(t)}
                <Select aria-label={`Responsável de ${t.title}`} value={t.owners[0] ?? ""} onChange={(e) => app.patchTask(t.id, { owners: e.target.value ? [e.target.value] : [] }, "mudou o responsável")}><option value="">Sem responsável</option>{PEOPLE.map((p) => <option key={p}>{p}</option>)}</Select>
              </article>
            ))}
            <Button size="sm" variant="ghost" icon={Plus} onClick={() => app.addTask({ title: "Nova tarefa", list, owners: person ? [person] : [], client: app.client === "all" ? "" : app.client })}>Tarefa</Button>
          </section>
        );
      })}
    </div>
  );
}

/* ---------- Mapa ---------- */

/** Posições aproximadas num desenho de 900 x 520. Não é um mapa em escala. */
const PLACES: Record<string, [number, number]> = {
  "Icoaraci": [330, 45], "Val-de-Cans": [380, 125], "Marambaia": [640, 135], "Pedreira": [500, 190], "Marco": [610, 240], "Umarizal": [360, 245], "Reduto": [285, 270], "Nazaré": [430, 300],
  "São Brás": [540, 330], "Campina": [265, 335], "Batista Campos": [380, 375], "Cidade Velha": [265, 415], "Jurunas": [345, 455], "Guamá": [545, 440],
};

function TaskMap({ list, tasks }: { list: string; tasks: Task[] }) {
  const app = useApp();
  const spots = Object.keys(PLACES);
  const [where, setWhere] = useStored<Record<string, string>>(`mapa:${list}`, () => Object.fromEntries((real() ? [] : tasks.slice(0, 6)).map((t, i) => [t.id, ["Umarizal", "Nazaré", "Umarizal", "Marco", "Cidade Velha", "Pedreira"][i]])));
  const [only, setOnly] = useState("");
  const shown = only ? tasks.filter((t) => where[t.id] === only) : tasks;
  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <figure className="overflow-hidden rounded-xl border border-line bg-surface">
        <svg viewBox="0 0 900 520" role="group" aria-label="Mapa ilustrativo de Belém com as tarefas por bairro" className="block w-full">
          <rect width="900" height="520" fill="var(--subtle)" />
          <path d="M0 0H250C225 80 290 110 270 180C250 240 190 280 200 360C206 420 230 450 300 500C420 480 520 505 640 480C740 462 830 490 900 470V520H0Z" style={{ fill: "color-mix(in srgb, var(--tile-blue) 22%, var(--surface))" }} />
          <g stroke="var(--line)" strokeWidth="10" fill="none" opacity=".9"><path d="M300 290L860 200M290 340L760 380M420 90L460 470M580 100L600 470M300 200L720 120" /></g>
          <text x="40" y="250" className="fill-[var(--muted)]" fontSize="18">Baía do Guajará</text>
          <text x="600" y="505" className="fill-[var(--muted)]" fontSize="18">Rio Guamá</text>
          {spots.map((name) => {
            const [x, y] = PLACES[name], n = tasks.filter((t) => where[t.id] === name).length, on = only === name;
            return (
              <g key={name} transform={`translate(${x} ${y})`} role={n ? "button" : undefined} tabIndex={n ? 0 : undefined} aria-pressed={n ? on : undefined} aria-label={n ? `${name}: ${n} ${n === 1 ? "tarefa" : "tarefas"}` : undefined}
                className={n ? "cursor-pointer" : undefined} onClick={() => n && setOnly(on ? "" : name)} onKeyDown={(e) => { if (n && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); setOnly(on ? "" : name); } }}>
                {n ? <><circle r="17" fill="var(--action)" stroke={on ? "var(--ink)" : "#fff"} strokeWidth="3" /><text textAnchor="middle" y="6" fontSize="17" fontWeight="700" fill="#fff">{n}</text></> : <circle r="4" fill="var(--line-strong)" />}
                <text textAnchor="middle" y={n ? 34 : 20} fontSize="15" className={n ? "fill-[var(--ink)]" : "fill-[var(--muted)]"} fontWeight={n ? 600 : 400}>{name}</text>
              </g>
            );
          })}
        </svg>
        <figcaption className="border-t border-line px-3 py-1.5 text-xs text-muted">Mapa ilustrativo, sem escala. Clique num número para ver só as tarefas daquele bairro.</figcaption>
      </figure>
      <Card title={only ? `Tarefas em ${only}` : "Local de cada tarefa"} action={only ? <Button size="sm" variant="ghost" onClick={() => setOnly("")}>Ver todas</Button> : undefined}>
        <ul className="flex max-h-96 flex-col gap-2 overflow-y-auto p-3">
          {shown.map((t) => (
            <li key={t.id} className="flex flex-col gap-1">
              <button type="button" onClick={() => app.openTask(t.id)} className="flex items-center gap-1.5 text-left hover:text-link"><MapPin size={14} aria-hidden className="shrink-0 text-muted" /><span className="truncate">{t.title}</span></button>
              <Select aria-label={`Bairro de ${t.title}`} value={where[t.id] ?? ""} onChange={(e) => setWhere((w) => ({ ...w, [t.id]: e.target.value }))}><option value="">Sem local</option>{spots.map((s) => <option key={s}>{s}</option>)}</Select>
            </li>
          ))}
          {!shown.length ? <li className="text-muted">Nenhuma tarefa aqui.</li> : null}
        </ul>
      </Card>
    </div>
  );
}

/* ---------- Planilha ---------- */

const COLS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const toNumber = (s: string): number | null => {
  const t = s.trim().replace(/^R\$\s*/, "");
  if (!/^-?(\d{1,3}(\.\d{3})+|\d+)([,.]\d+)?$/.test(t)) return null;
  return Number(t.includes(",") || /^-?\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, "").replace(",", ".") : t);
};

/** Fórmulas sem executar código: números, células, + - * / ( ), SOMA, MÉDIA, MIN, MAX e CONT. */
export function cellValue(grid: string[][], row: number, col: number, seen: string[] = []): number | string {
  const raw = grid[row]?.[col] ?? "";
  if (!raw.startsWith("=")) { const n = toNumber(raw); return n ?? raw; }
  const key = `${row}:${col}`;
  if (seen.includes(key) || seen.length > 60) return "#CICLO";
  const tokens = plain(raw.slice(1)).toUpperCase().match(/[A-Z]+\d+|[A-Z]+|\d+([,.]\d+)?|[-+*/():;]|\S/g) ?? [];
  let at = 0;
  const fail = (code: string): never => { throw code; };
  const ref = (t: string): [number, number] => [Number(t.slice(1)) - 1, COLS.indexOf(t[0])];
  const read = (r: number, c: number) => cellValue(grid, r, c, [...seen, key]);
  const num = (r: number, c: number): number => { const x = read(r, c); if (x === "") return 0; if (typeof x !== "number") return fail(String(x).startsWith("#") ? String(x) : "#VALOR"); return x; };
  const expect = (t: string) => { if (tokens[at++] !== t) fail("#ERRO"); };
  const factor = (): number => {
    const t = tokens[at++] ?? fail("#ERRO");
    if (t === "-") return -factor();
    if (t === "(") { const x = expr(); expect(")"); return x; }
    if (/^\d/.test(t)) return Number(t.replace(",", "."));
    if (/^[A-Z]\d+$/.test(t)) return num(...ref(t));
    if (["SOMA", "MEDIA", "MIN", "MINIMO", "MAX", "MAXIMO", "CONT"].includes(t)) {
      expect("(");
      const values: number[] = [];
      do {
        if (/^[A-Z]\d+$/.test(tokens[at] ?? "") && tokens[at + 1] === ":") {
          const [r1, c1] = ref(tokens[at]), [r2, c2] = ref(tokens[at + 2] ?? fail("#ERRO"));
          at += 3;
          for (let r = Math.min(r1, r2); r <= Math.min(Math.max(r1, r2), grid.length - 1); r++) for (let c = Math.min(c1, c2); c <= Math.max(c1, c2); c++) { const x = read(r, c); if (typeof x === "number") values.push(x); else if (x.startsWith("#")) fail(x); }
        } else values.push(expr());
      } while (tokens[at] === ";" && ++at);
      expect(")");
      if (t === "CONT") return values.length;
      if (!values.length) return 0;
      const total = values.reduce((a, b) => a + b, 0);
      return t === "SOMA" ? total : t === "MEDIA" ? total / values.length : t.startsWith("MIN") ? Math.min(...values) : Math.max(...values);
    }
    return fail("#ERRO");
  };
  const term = (): number => { let x = factor(); while (tokens[at] === "*" || tokens[at] === "/") { const op = tokens[at++], y = factor(); if (op === "/" && y === 0) fail("#DIV/0"); x = op === "*" ? x * y : x / y; } return x; };
  const expr = (): number => { let x = term(); while (tokens[at] === "+" || tokens[at] === "-") { const op = tokens[at++], y = term(); x = op === "+" ? x + y : x - y; } return x; };
  try { const x = expr(); return at === tokens.length ? x : "#ERRO"; } catch (e) { return typeof e === "string" ? e : "#ERRO"; }
}
const shownValue = (x: number | string) => (typeof x === "number" ? x.toLocaleString("pt-BR", { maximumFractionDigits: 2 }) : x);

export const SHEET_SEED = (): string[][] => (real() ? Array.from({ length: 6 }, () => ["", "", "", ""]) : [
  ["Item", "Quantidade", "Valor unitário", "Total"], ["Carrossel", "8", "120", "=B2*C2"], ["Vídeo curto", "4", "250", "=B3*C3"], ["Stories", "20", "25", "=B4*C4"],
  ["Total", "=SOMA(B2:B4)", "", "=SOMA(D2:D4)"], ["", "", "", ""], ["", "", "", ""],
]);

function Sheet({ list }: { list: string }) {
  const [grid, setGrid] = useStored<string[][]>(`planilha:${list}`, SHEET_SEED);
  const [focus, setFocus] = useState<[number, number]>([0, 0]);
  const [editing, setEditing] = useState(false);
  const width = grid[0]?.length ?? 0;
  const set = (r: number, c: number, value: string) => setGrid((g) => g.map((row, i) => (i === r ? row.map((x, j) => (j === c ? value : x)) : row)));
  const move = (r: number, c: number) => document.querySelector<HTMLInputElement>(`[data-cell="${r}-${c}"]`)?.focus();
  const name = `${COLS[focus[1]]}${focus[0] + 1}`;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex h-8 w-14 items-center justify-center rounded-lg border border-line bg-surface text-xs font-semibold">{name}</span>
        <Input aria-label={`Conteúdo da célula ${name}`} value={grid[focus[0]]?.[focus[1]] ?? ""} onChange={(e) => set(focus[0], focus[1], e.target.value)} className="!w-64 max-sm:!w-40" />
        <Button size="sm" icon={Plus} onClick={() => setGrid((g) => [...g, Array(width).fill("")])}>Linha</Button>
        <Button size="sm" icon={Plus} disabled={width >= COLS.length} onClick={() => setGrid((g) => g.map((r) => [...r, ""]))}>Coluna</Button>
        <Button size="sm" icon={Download} onClick={() => download(`${list}.csv`, toCsv(grid.map((r, i) => r.map((_, j) => shownValue(cellValue(grid, i, j))))), "text/csv;charset=utf-8")}>Exportar CSV</Button>
        <DeleteAction size="sm" title="Limpar planilha" onConfirm={() => setGrid((g) => g.map((r) => r.map(() => "")))}>Limpar</DeleteAction>
      </div>
      <div className="overflow-auto rounded-xl border border-line bg-surface">
        <table className="border-collapse text-sm" aria-label={`Planilha de ${list}`}>
          <thead><tr><th className="w-10 border-b border-r border-line bg-subtle"><span className="sr-only">Linha</span></th>{grid[0]?.map((_, c) => <th key={c} scope="col" className="min-w-36 border-b border-r border-line bg-subtle py-1 text-xs font-semibold text-muted">{COLS[c]}</th>)}</tr></thead>
          <tbody>{grid.map((row, r) => (
            <tr key={r}><th scope="row" className="border-b border-r border-line bg-subtle text-xs font-semibold text-muted">{r + 1}</th>
              {row.map((raw, c) => {
                const active = editing && focus[0] === r && focus[1] === c, value = cellValue(grid, r, c);
                return (
                  <td key={c} className="border-b border-r border-line p-0">
                    <input data-cell={`${r}-${c}`} aria-label={`Célula ${COLS[c]}${r + 1}`} value={active ? raw : shownValue(value)} onChange={(e) => set(r, c, e.target.value)}
                      onFocus={() => { setFocus([r, c]); setEditing(true); }} onBlur={() => setEditing(false)}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === "ArrowDown") { e.preventDefault(); move(r + 1, c); } else if (e.key === "ArrowUp") { e.preventDefault(); move(r - 1, c); } }}
                      className={cn("h-8 w-full bg-transparent px-2 outline-none focus:bg-tint focus-visible:-outline-offset-2 max-md:h-11 max-md:text-[16px]", typeof value === "number" && !active && "text-right tabular-nums", typeof value === "string" && value.startsWith("#") && "text-bad", r === 0 && "font-semibold")} />
                  </td>
                );
              })}
            </tr>
          ))}</tbody>
        </table>
      </div>
      <p className="text-xs text-muted">Fórmulas começam com = (exemplo: =SOMA(B2:B4) ou =B2*C2). Separe itens de uma função com ponto e vírgula.</p>
    </div>
  );
}

/* ---------- Formulário ---------- */

function ListForms({ list }: { list: string }) {
  const app = useApp();
  const [forms, setForms] = useForms();
  const linked = forms.filter((f) => f.lead.task && f.lead.list === list);
  const others = forms.filter((f) => !linked.includes(f));
  const link = (id: string, on: boolean) => setForms(forms.map((f) => (f.id === id ? { ...f, lead: { ...f.lead, task: on, list: on ? list : f.lead.list } } : f)));
  const create = () => {
    const id = uid("form");
    const client = app.client === "all" ? "" : app.client;
    setForms([{ id, name: `Formulário de ${list}`, client, status: "Rascunho", updated: TODAY, steps: TEMPLATES[0].make(), theme: defaultTheme(clientOf(client)?.color), thanks: "Recebemos suas respostas. Vamos falar com você em breve.", pixel: "", gtag: "", utm: true, bio: false, bioLabel: list, lead: { task: true, list, owner: "Ana Exemplo" }, base: 0 }, ...forms]);
    app.navigate("formularios", id);
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-auto text-muted">Cada resposta destes formulários vira uma tarefa em {list}.</p>
        {others.length ? <span className="w-64"><Select aria-label="Vincular formulário existente" value="" onChange={(e) => link(e.target.value, true)}><option value="" disabled>Vincular formulário existente…</option>{others.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</Select></span> : null}
        <Button variant="primary" icon={Plus} onClick={create}>Novo formulário</Button>
      </div>
      {linked.length ? (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{linked.map((f) => (
          <li key={f.id} className="overflow-hidden rounded-xl border border-line bg-surface">
            <div aria-hidden className="h-2" style={{ background: f.theme.color }} />
            <div className="flex flex-col gap-2 p-3">
              <p className="font-semibold">{f.name}</p>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted">{f.client ? <ClientTag id={f.client} /> : null}<span>{f.status}</span><span>{f.steps.length} etapas</span></div>
              <div className="flex flex-wrap gap-1.5"><Button size="sm" variant="primary" onClick={() => app.navigate("formularios", f.id)}>Editar</Button><Button size="sm" onClick={() => app.navigate("formularios", `${f.id}|relatorio`)}>Relatório</Button><Button size="sm" variant="ghost" onClick={() => link(f.id, false)}>Desvincular</Button></div>
            </div>
          </li>
        ))}</ul>
      ) : <div className="rounded-xl border border-line bg-surface"><EmptyState icon={FormInput} title="Nenhum formulário nesta lista" text="Crie um novo ou vincule um que já existe." /></div>}
    </div>
  );
}

/* ---------- Inserir ---------- */

function Embeds({ list }: { list: string }) {
  const [items, setItems] = useStored<{ id: string; title: string; url: string }[]>(`inserir:${list}`, []);
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const add = () => {
    let u: URL;
    try { u = new URL(url.trim()); } catch { setError("Cole o endereço completo, começando com https://"); return; }
    if (u.protocol !== "https:") { setError("Por segurança, só endereços https://"); return; }
    setItems((l) => [...l, { id: uid("in"), title: title.trim() || u.hostname, url: u.href }]);
    setUrl(""); setTitle(""); setError("");
  };
  return (
    <div className="flex flex-col gap-3">
      <form className="flex flex-wrap items-start gap-2 rounded-xl border border-line bg-surface p-3" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <div className="min-w-56 flex-1"><Field label="Endereço da página" error={error || undefined}>{(p) => <Input {...p} type="url" placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} />}</Field></div>
        <div className="w-52 max-sm:w-full"><Field label="Título (opcional)">{(p) => <Input {...p} value={title} onChange={(e) => setTitle(e.target.value)} />}</Field></div>
        <Button type="submit" variant="primary" icon={Plus} className="mt-5">Inserir</Button>
      </form>
      {items.map((i) => (
        <Card key={i.id} title={i.title} action={<span className="flex items-center gap-1"><a href={i.url} target="_blank" rel="noreferrer" className="rounded-md px-2 py-1 text-xs font-medium text-link hover:bg-hover">Abrir em nova aba</a><DeleteButton label={`Remover ${i.title}`} size={14} onConfirm={() => setItems((l) => l.filter((x) => x.id !== i.id))} /></span>}>
          <iframe title={i.title} src={i.url} sandbox="allow-scripts allow-same-origin allow-forms allow-popups" loading="lazy" className="block h-80 w-full bg-white" />
          <p className="border-t border-line px-3 py-1.5 text-xs text-muted">Se o quadro ficar em branco, a página não permite ser incorporada (a prévia também bloqueia páginas de fora). Use “Abrir em nova aba”.</p>
        </Card>
      ))}
      {!items.length ? <div className="rounded-xl border border-line bg-surface"><EmptyState icon={Code} title="Nada inserido ainda" text="Cole o endereço de uma planilha, apresentação, painel ou site para ver dentro da lista." /></div> : null}
    </div>
  );
}

/* ---------- Coleção ---------- */

type Piece = { id: string; name: string; kind: string; link: string; note: string };
const KINDS = ["Referência", "Produto", "Ideia", "Contato"];

function Collection({ list }: { list: string }) {
  const [items, setItems] = useStored<Piece[]>(`colecao:${list}`, real() ? [] : [
    { id: "c1", name: "Paleta de verão", kind: "Referência", link: "", note: "Cores quentes para as peças de janeiro." },
    { id: "c2", name: "Kit café da manhã", kind: "Produto", link: "", note: "Foto de cima, mesa de madeira." },
    { id: "c3", name: "Série “bastidores”", kind: "Ideia", link: "", note: "Um vídeo curto por semana." },
  ]);
  const [filter, setFilter] = useState("");
  const [form, setForm] = useState<Piece | null>(null);
  const [tried, setTried] = useState(false);
  const open = (p?: Piece) => { setTried(false); setForm(p ?? { id: "", name: "", kind: KINDS[0], link: "", note: "" }); };
  const save = () => {
    if (!form!.name.trim()) { setTried(true); return; }
    setItems((l) => (form!.id ? l.map((x) => (x.id === form!.id ? form! : x)) : [...l, { ...form!, id: uid("c") }]));
    setForm(null);
  };
  const shown = items.filter((i) => !filter || i.kind === filter);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-48"><Select aria-label="Filtrar por etiqueta" value={filter} onChange={(e) => setFilter(e.target.value)}><option value="">Todas as etiquetas</option>{KINDS.map((k) => <option key={k}>{k}</option>)}</Select></span>
        <Button variant="primary" icon={Plus} className="ml-auto" onClick={() => open()}>Novo item</Button>
      </div>
      {shown.length ? (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{shown.map((i) => (
          <li key={i.id} className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3">
            <div className="flex items-center gap-2"><IconTile icon={Folder} color="orange" size={24} /><p className="min-w-0 flex-1 truncate font-semibold">{i.name}</p><span className="rounded-md bg-subtle px-1.5 text-xs text-muted">{i.kind}</span></div>
            {i.note ? <p className="text-muted">{i.note}</p> : null}
            {/^https:\/\//.test(i.link) ? <a href={i.link} target="_blank" rel="noreferrer" className="truncate text-link">{i.link}</a> : null}
            <div className="mt-auto flex items-center gap-1"><Button size="sm" onClick={() => open(i)}>Editar</Button><DeleteButton label={`Excluir ${i.name}`} size={14} onConfirm={() => setItems((l) => l.filter((x) => x.id !== i.id))} /></div>
          </li>
        ))}</ul>
      ) : <div className="rounded-xl border border-line bg-surface"><EmptyState icon={Folder} title="Coleção vazia" text="Guarde referências, produtos, ideias e contatos desta lista." /></div>}
      <Dialog open={!!form} onClose={() => setForm(null)} title={form?.id ? "Editar item" : "Novo item"} footer={<><Button onClick={() => setForm(null)}>Cancelar</Button><Button variant="primary" onClick={save}>Salvar</Button></>}>
        {form ? (
          <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); save(); }}>
            <Field label="Nome" error={tried && !form.name.trim() ? "Dê um nome ao item." : undefined}>{(p) => <Input {...p} autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}</Field>
            <Field label="Etiqueta">{(p) => <Select {...p} value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>{KINDS.map((k) => <option key={k}>{k}</option>)}</Select>}</Field>
            <Field label="Link (https://)">{(p) => <Input {...p} type="url" value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} />}</Field>
            <Field label="Observação">{(p) => <Textarea {...p} rows={3} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />}</Field>
            <button type="submit" className="sr-only" tabIndex={-1}>Salvar</button>
          </form>
        ) : null}
      </Dialog>
    </div>
  );
}

/* ---------- Arquivos ---------- */

function ListFiles({ list, tasks }: { list: string; tasks: Task[] }) {
  const app = useApp();
  const [own, setOwn] = useStored<FileRef[]>(`arquivos:${list}`, real() ? [] : [{ name: "Briefing do mês.pdf", size: "240 KB" }]);
  const [open, setOpen] = useState<FileRef | null>(null);
  // Com as subtarefas já na lista, cada tarefa entra uma vez só.
  const all = [...new Map([...tasks, ...tasks.flatMap((t) => app.childrenOf(t.id))].map((t) => [t.id, t])).values()];
  const rows = [
    ...own.map((f, i) => ({ f, from: "Lista", task: "", remove: () => setOwn((l) => l.filter((_, j) => j !== i)) })),
    ...all.flatMap((t) => t.attachments.map((f, i) => ({ f: f as FileRef, from: t.title, task: t.id, remove: () => app.patchTask(t.id, { attachments: t.attachments.filter((_, j) => j !== i) }, `removeu o arquivo ${f.name}`) }))),
  ];
  return (
    <div className="flex flex-col gap-3">
      <FileDrop label="Enviar arquivo para a lista" onFiles={(f) => setOwn((l) => [...f, ...l])} />
      {rows.length ? (
        <ul aria-label={`Arquivos de ${list}`} className="divide-y divide-line rounded-xl border border-line bg-surface">
          {rows.map((r, i) => (
            <li key={`${r.f.name}-${i}`} className="flex flex-wrap items-center gap-2 px-3 py-1.5">
              <Files size={16} aria-hidden className="shrink-0 text-muted" />
              <button type="button" onClick={() => setOpen(r.f)} className="min-w-0 flex-1 truncate text-left font-medium hover:text-link">{r.f.name}</button>
              {r.task ? <button type="button" onClick={() => app.openTask(r.task)} className="max-w-56 truncate text-xs text-muted hover:text-link">{r.from}</button> : <span className="text-xs text-muted">{r.from}</span>}
              <span className="w-16 text-right text-xs tabular-nums text-muted">{r.f.size}</span>
              <IconButton icon={Download} label={`Baixar ${r.f.name}`} size={14} onClick={() => downloadFile(r.f)} />
              <DeleteButton label={`Excluir ${r.f.name}`} size={14} onConfirm={r.remove} />
            </li>
          ))}
        </ul>
      ) : <div className="rounded-xl border border-line bg-surface"><EmptyState icon={Paperclip} title="Nenhum arquivo" text="Os anexos das tarefas e o que você enviar aqui aparecem nesta visualização." /></div>}
      <FilePreview file={open} onClose={() => setOpen(null)} />
    </div>
  );
}

/** Visualizações novas. As que já existiam continuam na tela da lista. */
export function ExtraView({ id, list, tasks, subtarefas, campos }: { id: string; list: string; tasks: Task[]; subtarefas?: SubtarefasDaTela; campos?: (t: Task) => ReactNode }) {
  if (id === "linha") return <Timeline tasks={tasks} />;
  if (id === "mapamental") return <MindMap list={list} tasks={tasks} subtarefas={subtarefas} />;
  if (id === "equipe") return <TeamBoard list={list} tasks={tasks} campos={campos} />;
  if (id === "mapa") return <TaskMap key={list} list={list} tasks={tasks} />;
  if (id === "whiteboard") return <BoardEditor key={list} embedded={{ id: `lista:${list}`, name: `Quadro de ${list}` }} />;
  if (id === "planilha") return <Sheet key={list} list={list} />;
  if (id === "formulario") return <ListForms list={list} />;
  if (id === "inserir") return <Embeds key={list} list={list} />;
  if (id === "colecao") return <Collection key={list} list={list} />;
  if (id === "arquivos") return <ListFiles key={list} list={list} tasks={tasks} />;
  return null;
}

export const EXTRA = ["linha", "mapamental", "equipe", "mapa", "whiteboard", "planilha", "formulario", "inserir", "colecao", "arquivos"];
