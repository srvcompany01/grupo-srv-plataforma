"use client";

/** As visualizações de tarefas de um espaço ou pasta: as mesmas da lista, juntando tudo que está dentro. */
import { ChevronLeft, ChevronRight, CornerDownRight, ListTree, Network, Plus, Search } from "lucide-react";
import { useState } from "react";
import { Board, Calendar, Table, type Column } from "@/components/blocks";
import { Avatar, ClientTag, Priority, Progress, StatusPill } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Input, SearchInput, Select } from "@/components/ui/field";
import { MenuItem, MenuLabel, Popover } from "@/components/ui/menu";
import { Card, EmptyState } from "@/components/ui/states";
import { StatusPicker, StatusRing } from "@/components/ui/status-ring";
import { useToast } from "@/components/ui/toast";
import { agrupar, atrasada, concluida, filtrar, filtroVazio, NOME_PERIODO, PERIODOS, type Filtro } from "@/dominio/painel";
import { addDays, clientOf, CLIENTS, daysBetween, dm, PEOPLE, TODAY, type StatusId } from "@/lib/example";
import type { SubMode } from "@/lib/lists";
import { ME } from "@/lib/profile";
import { load, save } from "@/lib/storage";
import { read, update, useVersion } from "@/lib/store";
import { FieldValue } from "../campos";
import { PilulasDaTarefa } from "../etiquetas";
import { taskColumns } from "../lista";
import { PRIORITIES } from "../tarefa";
import { ExtraView } from "../visualizacoes";
import type { DadosLocal, Local, Task } from "./comum";

const SUB_MODOS: [SubMode, string][] = [["recolhidas", "Subtarefas recolhidas"], ["expandidas", "Subtarefas expandidas"], ["tarefas", "Ver subtarefas como tarefas"]];
const BAIRROS = ["Icoaraci", "Val-de-Cans", "Marambaia", "Pedreira", "Marco", "Umarizal", "Reduto", "Nazaré", "São Brás", "Campina", "Batista Campos", "Cidade Velha", "Jurunas", "Guamá"];
/** Visualizações que mostram tarefas e por isso têm a barra de filtros. */
export const VISTAS_DE_TAREFAS = ["lista", "tabela", "kanban", "calendario", "gantt", "galeria", "linha", "atividade", "carga", "mapamental", "equipe", "mapa"];

type Preferencias = { agrupar: string; sub: SubMode };

function Cartaozinho({ t, dados }: { t: Task; dados: DadosLocal }) {
  return (
    <>
      <button type="button" onClick={() => dados.app.openTask(t.id)} className="block w-full text-left font-medium hover:text-link">{t.title}</button>
      <p className="text-xs text-faint">{t.list}</p>
      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">{t.client ? <ClientTag id={t.client} /> : null}<PilulasDaTarefa task={t} /><Priority level={t.priority} /></div>
      <div className="mt-1.5 flex items-center justify-between text-xs text-muted"><span className="tabular-nums">{dm(t.due)}</span><span className="flex gap-1">{t.owners.map((o) => <Avatar key={o} name={o} size={20} />)}</span></div>
    </>
  );
}

function Gantt({ tarefas, abrir }: { tarefas: Task[]; abrir: (id: string) => void }) {
  const [desvio, setDesvio] = useState(0);
  const [dias, setDias] = useState(28);
  const de = addDays(TODAY, desvio - Math.round(dias / 4));
  const pos = (d: string) => Math.min(100, Math.max(0, (daysBetween(de, d) / dias) * 100));
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <IconButton icon={ChevronLeft} label="Período anterior" onClick={() => setDesvio(desvio - Math.round(dias / 2))} />
        <Button size="sm" onClick={() => setDesvio(0)}>Hoje</Button>
        <IconButton icon={ChevronRight} label="Próximo período" onClick={() => setDesvio(desvio + Math.round(dias / 2))} />
        <span className="w-36"><Select aria-label="Escala do Gantt" value={dias} onChange={(e) => setDias(Number(e.target.value))}><option value={14}>2 semanas</option><option value={28}>4 semanas</option><option value={84}>12 semanas</option></Select></span>
        <span className="text-muted">{dm(de)} a {dm(addDays(de, dias - 1))}</span>
      </div>
      <div className="overflow-x-auto rounded-xl border border-line bg-surface">
        <div className="min-w-[46rem]">
          {tarefas.map((t) => {
            const a = pos(t.start || t.due || TODAY), b = pos(addDays(t.due || t.start || TODAY, 1));
            return (
              <div key={t.id} className="flex items-center border-b border-line last:border-0">
                <button type="button" onClick={() => abrir(t.id)} className="w-56 shrink-0 truncate px-3 py-2 text-left hover:text-link">{t.title}</button>
                <div className="relative h-8 flex-1">
                  <span aria-hidden className="absolute inset-y-0 w-px bg-action" style={{ left: `${pos(TODAY)}%` }} />
                  <button type="button" onClick={() => abrir(t.id)} aria-label={`${t.title}: de ${dm(t.start)} a ${dm(t.due)}`} title={`${dm(t.start)} a ${dm(t.due)}`} className="absolute top-2 h-4 rounded" style={{ left: `${a}%`, width: `${Math.max(2, b - a)}%`, background: clientOf(t.client)?.color ?? "var(--s1)" }} />
                </div>
              </div>
            );
          })}
          {!tarefas.length ? <EmptyState title="Nenhuma tarefa" text="Nenhuma tarefa para os filtros escolhidos." /> : null}
        </div>
      </div>
    </div>
  );
}

function MapaMental({ local, dados, tarefas }: { local: Local; dados: DadosLocal; tarefas: Task[] }) {
  const ramo = "relative ml-4 border-l border-line-strong pl-3 before:absolute before:left-0 before:top-4 before:h-px before:w-3 before:bg-line-strong";
  const no = (t: Task, sub: boolean) => (
    <span className="my-0.5 inline-flex max-w-full items-center gap-2 rounded-lg border border-line bg-surface px-2 py-1">
      <StatusRing status={t.status} list={t.list} size={14} />
      <button type="button" onClick={() => dados.app.openTask(t.id)} className={sub ? "truncate text-left text-muted hover:text-link" : "truncate text-left hover:text-link"}>{t.title}</button>
    </span>
  );
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-surface p-3">
      <span className="rail-gradient inline-flex items-center gap-2 rounded-xl px-3 py-2 font-semibold text-white"><Network size={16} aria-hidden />{local.pasta ?? local.espaco}</span>
      <ul>
        {local.pastas.map((p) => (
          <li key={p.name} className={ramo}>
            {local.pasta ? null : <span className="my-1 inline-block rounded-lg bg-subtle px-2 py-1 font-semibold">{p.name}</span>}
            <ul>
              {p.lists.map((l) => (
                <li key={l} className={ramo}>
                  <details>
                    <summary className="cursor-pointer py-1 font-medium">{l} <span className="text-xs text-faint">{tarefas.filter((t) => t.list === l && !t.parent).length}</span></summary>
                    <ul>{tarefas.filter((t) => t.list === l && !t.parent).map((t) => <li key={t.id} className={ramo}>{no(t, false)}<ul>{dados.app.childrenOf(t.id).map((c) => <li key={c.id} className={ramo}>{no(c, true)}</li>)}</ul></li>)}</ul>
                  </details>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** O bairro de cada tarefa é o mesmo que se marca no Mapa da lista dela. */
function Mapa({ dados, tarefas }: { dados: DadosLocal; tarefas: Task[] }) {
  useVersion();
  const onde = (t: Task) => read<Record<string, string>>(`mapa:${t.list}`, {})[t.id] ?? "";
  const grupos = [...BAIRROS, ""].map((b) => ({ b, lista: tarefas.filter((t) => onde(t) === b) })).filter((g) => g.lista.length);
  if (!grupos.length) return <div className="rounded-xl border border-line bg-surface"><EmptyState title="Nenhuma tarefa" text="Nenhuma tarefa para os filtros escolhidos." /></div>;
  return (
    <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(18rem,1fr))" }}>
      {grupos.map((g) => (
        <Card key={g.b} title={g.b || "Sem local"} action={<span className="text-xs text-muted">{g.lista.length}</span>}>
          <ul className="flex max-h-72 flex-col gap-2 overflow-y-auto">
            {g.lista.map((t) => (
              <li key={t.id} className="flex flex-col gap-1">
                <button type="button" onClick={() => dados.app.openTask(t.id)} className="truncate text-left hover:text-link">{t.title}</button>
                <Select aria-label={`Bairro de ${t.title}`} value={g.b} onChange={(e) => update<Record<string, string>>(`mapa:${t.list}`, {}, (m) => ({ ...m, [t.id]: e.target.value }))}><option value="">Sem local</option>{BAIRROS.map((s) => <option key={s}>{s}</option>)}</Select>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}

/** Barra de filtros + a visualização de tarefas escolhida. */
export function VistaDeTarefas({ vista, local, dados, chave }: { vista: string; local: Local; dados: DadosLocal; chave: string }) {
  const { app } = dados;
  const toast = useToast();
  const [f, setF] = useState<Filtro>(() => filtroVazio({ concluidas: true, subtarefas: false }));
  const [busca, setBusca] = useState("");
  const [sel, setSel] = useState<Preferencias>(() => load<Preferencias>(`local-pref:${chave}`, { agrupar: "status", sub: "recolhidas" }));
  const [abertas, setAbertas] = useState<string[]>([]);
  const [modo, setModo] = useState<"month" | "week">("month");
  const preferir = (p: Partial<Preferencias>) => setSel((s) => { const n = { ...s, ...p }; save(`local-pref:${chave}`, n); return n; });
  const separadas = sel.sub === "tarefas";
  const q = busca.trim().toLocaleLowerCase("pt-BR");
  const bate = (t: Task) => !q || t.title.toLocaleLowerCase("pt-BR").includes(q) || (!separadas && app.childrenOf(t.id).some((c) => c.title.toLocaleLowerCase("pt-BR").includes(q)));
  const tarefas = filtrar(dados.tarefas, { ...f, subtarefas: separadas }, TODAY).filter(bate);

  const subsDe = (t: Task) => app.childrenOf(t.id).filter((c) => f.concluidas || !concluida(c));
  const aberta = (t: Task) => abertas.includes(t.id) !== (sel.sub === "expandidas");
  const alternar = (t: Task) => setAbertas((a) => (a.includes(t.id) ? a.filter((x) => x !== t.id) : [...a, t.id]));
  const temStatus = (t: Task, s: string) => app.statusesOf(t.list).some((x) => x.id === s);
  const mudarStatus = (id: string, s: string) => {
    const t = app.allTasks.find((x) => x.id === id);
    if (!t) return;
    if (!temStatus(t, s)) { toast(`A lista ${t.list} não tem o status “${dados.rotulo("status", s)}”.`); return; }
    app.patchTask(id, { status: s as StatusId }, `mudou o status para ${dados.rotulo("status", s)}`);
  };
  const criar = (lista: string, parte: Partial<Task> = {}) => app.openTask(app.addTask({ title: "Nova tarefa", list: lista, client: f.cliente || (app.client === "all" ? "" : app.client), ...parte }));

  const tree = {
    childrenOf: (t: Task) => (separadas || t.parent ? [] : subsDe(t)), isOpen: (t: Task) => !separadas && aberta(t), toggle: alternar,
    leading: (t: Task) => <StatusPicker status={t.status} label={`Status de ${t.title}`} list={t.list} onChange={(v) => mudarStatus(t.id, v)} />,
  };
  const base = taskColumns(["cliente", "status", "prioridade", "vence", "responsavel"], dados.status.map((s) => s.id));
  const titulo: Column<Task> = separadas ? { ...base[0], render: (t) => <span className="block py-1">{t.title}{t.parent ? <span className="flex items-center gap-1 text-xs font-normal text-muted"><CornerDownRight size={11} aria-hidden />{app.allTasks.find((x) => x.id === t.parent)?.title}</span> : null}</span> } : base[0];
  const colunaLista: Column<Task> = { id: "lista", name: "Lista", width: "11rem", render: (t) => <button type="button" onClick={(e) => { e.stopPropagation(); app.navigate("lista", t.list); }} className="truncate text-left text-muted hover:text-link">{t.list}</button>, sort: (t) => t.list };
  const colunas: Column<Task>[] = [titulo, colunaLista, ...base.slice(1)];
  const colunasDaTabela: Column<Task>[] = [...colunas, ...dados.campos.map((c): Column<Task> => ({ id: c.id, name: c.name, width: "11rem", render: (t) => (app.setupOf(t.list).fields.includes(c.id) ? <FieldValue field={c} task={t} /> : <span className="text-faint">—</span>), sort: (t) => dados.ctx.valor(t.id, c.id) }))];

  const opcoesDeGrupo: [string, string][] = [...dados.dimensoes.filter((d) => d[0] !== "data"), ["", "Sem agrupamento"]];
  const grupos = sel.agrupar ? agrupar(tarefas, sel.agrupar, dados.ctx, { ordem: dados.ordem(sel.agrupar) }) : [{ chave: "", tarefas }];
  const vazio = <div className="rounded-xl border border-line bg-surface"><EmptyState title="Nenhuma tarefa" text={dados.tarefas.length ? "Mude os filtros ou o cliente." : "Ainda não há tarefas aqui dentro."} /></div>;

  const escolha = (rotulo: string, valor: string, opcoes: [string, string][], parte: (v: string) => Partial<Filtro>) => (
    <span className="w-40 max-sm:w-[calc(50%-0.25rem)]"><Select aria-label={rotulo} value={valor} onChange={(e) => setF({ ...f, ...parte(e.target.value) })}>{opcoes.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</Select></span>
  );
  const menuDeListas = (parte: Partial<Task> = {}) => (
    <Popover label="Nova tarefa em qual lista" role="menu" align="end" className="max-h-72 overflow-y-auto" trigger={(p) => <Button {...p} variant="primary" icon={Plus}>Tarefa</Button>}>
      {(close) => <><MenuLabel>Criar em qual lista?</MenuLabel>{local.listas.map((l) => <MenuItem key={l} onSelect={() => { close(); criar(l, parte); }}>{l}</MenuItem>)}{!local.listas.length ? <MenuItem onSelect={() => { close(); app.navigate("espacos"); }}>Criar uma lista primeiro</MenuItem> : null}</>}
    </Popover>
  );
  /** Coluna do quadro: cria na lista filtrada ou na primeira que tem aquele status. */
  const listaPara = (status?: string) => (f.lista || local.listas.find((l) => !status || app.statusesOf(l).some((s) => s.id === status)));

  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Filtros" className="flex flex-wrap items-center gap-2">
        {vista === "lista" ? <span className="w-48 max-sm:w-full"><Select aria-label="Agrupar por" value={sel.agrupar} onChange={(e) => preferir({ agrupar: e.target.value })}>{opcoesDeGrupo.map(([v, n]) => <option key={v} value={v}>{v ? `Agrupar: ${n}` : n}</option>)}</Select></span> : null}
        {escolha("Filtrar por cliente", f.cliente ?? "", [["", "Todos os clientes"], ...CLIENTS.map((c): [string, string] => [c.id, c.name])], (v) => ({ cliente: v }))}
        {escolha("Filtrar por status", f.status ?? "", [["", "Todos os status"], ...dados.status.map((s): [string, string] => [s.id, s.name])], (v) => ({ status: v }))}
        {escolha("Filtrar por lista", f.lista ?? "", [["", "Todas as listas"], ...local.listas.map((l): [string, string] => [l, l])], (v) => ({ lista: v }))}
        {escolha("Filtrar por responsável", f.responsavel ?? "", [["", "Toda a equipe"], ...PEOPLE.map((p): [string, string] => [p, p])], (v) => ({ responsavel: v }))}
        {escolha("Filtrar por prioridade", f.prioridade ?? "", [["", "Toda prioridade"], ...PRIORITIES], (v) => ({ prioridade: v }))}
        {dados.etiquetas.length ? escolha("Filtrar por etiqueta", f.etiqueta ?? "", [["", "Todas as etiquetas"], ...dados.etiquetas.map((e): [string, string] => [e, e])], (v) => ({ etiqueta: v })) : null}
        {escolha("Filtrar por prazo", f.periodo ?? "", PERIODOS.map((p) => [p, NOME_PERIODO[p]]), (v) => ({ periodo: v as Filtro["periodo"] }))}
        <label className="flex min-h-8 items-center gap-1.5"><input type="checkbox" checked={f.concluidas} onChange={(e) => setF({ ...f, concluidas: e.target.checked })} className="size-4 accent-[var(--action)]" />Concluídas</label>
        <label className="flex min-h-8 items-center gap-1.5"><input type="checkbox" checked={f.responsavel === ME} onChange={(e) => setF({ ...f, responsavel: e.target.checked ? ME : "" })} className="size-4 accent-[var(--action)]" />Só minhas</label>
        <Popover label="Exibição das subtarefas" role="menu" trigger={(p) => <IconButton {...p} icon={ListTree} label="Exibição das subtarefas" active={sel.sub !== "recolhidas"} />}>
          {(close) => <>{SUB_MODOS.map(([m, n]) => <MenuItem key={m} checked={sel.sub === m} onSelect={() => { close(); setAbertas([]); preferir({ sub: m }); }}>{n}</MenuItem>)}</>}
        </Popover>
        <span className="ml-auto flex items-center gap-2 max-sm:w-full">
          {vista === "calendario" ? <span className="w-28"><Select aria-label="Período do calendário" value={modo} onChange={(e) => setModo(e.target.value as "month" | "week")}><option value="month">Mês</option><option value="week">Semana</option></Select></span> : null}
          <SearchInput aria-label="Buscar tarefa" placeholder="Buscar tarefa" className="w-44 max-sm:flex-1" value={busca} onChange={(e) => setBusca(e.target.value)} />
          {menuDeListas()}
        </span>
      </div>

      {vista === "lista" ? (tarefas.length ? grupos.map((g, i) => (
        <details key={sel.agrupar + g.chave} open>
          <summary className="mb-1.5 flex min-h-8 items-center gap-2">
            <span aria-hidden className="size-2.5 rounded-full" style={{ background: dados.cor(sel.agrupar, g.chave, i) }} />
            <span className="font-semibold">{sel.agrupar ? dados.rotulo(sel.agrupar, g.chave) : "Todas"}</span><span className="text-xs text-faint">{g.tarefas.length}</span>
          </summary>
          <Table label={`Tarefas: ${g.chave || "todas"}`} tree={tree} columns={colunas} rows={g.tarefas} onOpen={(t) => app.openTask(t.id)} />
        </details>
      )) : vazio) : null}
      {vista === "tabela" ? <Table label="Tabela de tarefas" tree={tree} columns={colunasDaTabela} rows={tarefas} onOpen={(t) => app.openTask(t.id)} empty="Nenhuma tarefa para os filtros escolhidos." /> : null}
      {vista === "kanban" ? <Board columns={dados.status.map((s) => ({ id: s.id, label: s.name, name: <StatusPill status={s.id} list={listaPara(s.id)} /> }))} items={tarefas} colOf={(t) => t.status} onMove={mudarStatus} onAdd={(s) => { const l = listaPara(s); if (l) criar(l, { status: s }); }} render={(t) => <Cartaozinho t={t} dados={dados} />} /> : null}
      {vista === "equipe" ? <Board columns={[...PEOPLE, ""].map((p) => ({ id: p, label: p || "Sem responsável", name: p || "Sem responsável" }))} items={tarefas} colOf={(t) => t.owners[0] ?? ""} onMove={(id, p) => app.patchTask(id, { owners: p ? [p] : [] }, p ? `passou a tarefa para ${p}` : "tirou o responsável")} onAdd={(p) => { const l = listaPara(); if (l) criar(l, { owners: p ? [p] : [] }); }} render={(t) => <Cartaozinho t={t} dados={dados} />} /> : null}
      {vista === "calendario" ? <Calendar mode={modo} items={tarefas.filter((t) => t.due).map((t) => ({ id: t.id, date: t.due, title: t.title, color: clientOf(t.client)?.color, onClick: () => app.openTask(t.id) }))} /> : null}
      {vista === "gantt" ? <Gantt tarefas={tarefas} abrir={app.openTask} /> : null}
      {vista === "galeria" ? (tarefas.length ? (
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(14rem,1fr))" }}>
          {tarefas.map((t) => {
            const arte = t.post?.media?.find((m) => m.url) ?? t.attachments.find((a) => a.url && /^(image|video)/.test(a.type ?? ""));
            return (
              <article key={t.id} className="overflow-hidden rounded-xl border border-line bg-surface">
                <button type="button" onClick={() => app.openTask(t.id)} aria-label={`Abrir ${t.title}`} className="block h-40 w-full text-left">
                  {arte?.url ? (arte.type?.startsWith("video") ? <video src={arte.url} muted className="size-full object-cover" /> : <img src={arte.url} alt={`Arte de ${t.title}`} className="size-full object-cover" />)
                    : <span className="flex size-full items-end p-3 text-white" style={{ background: `linear-gradient(140deg, ${clientOf(t.client)?.color ?? "#d9246d"}, #1c1d22 130%)` }}><span className="text-xs">{t.list}, sem arte</span></span>}
                </button>
                <div className="flex flex-col gap-1.5 p-3"><p className="font-medium">{t.title}</p><div className="flex flex-wrap gap-1.5">{t.client ? <ClientTag id={t.client} /> : null}<StatusPill status={t.status} list={t.list} /></div></div>
              </article>
            );
          })}
        </div>
      ) : vazio) : null}
      {vista === "linha" ? <ExtraView id="linha" list="" tasks={tarefas} /> : null}
      {vista === "carga" ? (
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(18rem,1fr))" }}>{PEOPLE.map((p) => {
          const minhas = tarefas.filter((t) => t.owners.includes(p) && !concluida(t));
          return (
            <Card key={p} title={p} action={<span className="text-xs text-muted">{minhas.length} {minhas.length === 1 ? "aberta" : "abertas"}</span>}>
              <Progress value={Math.min(100, minhas.length * 20)} label={`Carga de ${p}`} />
              {minhas.length > 5 ? <p className="mt-1 text-bad">Acima da capacidade</p> : null}
              <ul className="mt-2 flex max-h-72 flex-col gap-1 overflow-y-auto">{minhas.map((t) => <li key={t.id} className="flex items-center gap-2"><button type="button" onClick={() => app.openTask(t.id)} className="min-w-0 flex-1 truncate text-left hover:text-link">{t.title}</button><span className={atrasada(t, TODAY) ? "text-xs font-semibold text-bad" : "text-xs text-faint"}>{dm(t.due)}</span></li>)}</ul>
            </Card>
          );
        })}</div>
      ) : null}
      {vista === "atividade" ? <Card title="Atividade">{atividadeDe(tarefas, dados)}</Card> : null}
      {vista === "mapamental" ? <MapaMental local={local} dados={dados} tarefas={tarefas} /> : null}
      {vista === "mapa" ? <Mapa dados={dados} tarefas={tarefas} /> : null}
    </div>
  );
}

function atividadeDe(tarefas: Task[], dados: DadosLocal) {
  const itens = tarefas.flatMap((t) => [...t.history, ...t.comments.map((c) => ({ ...c, text: `comentou: ${c.text}` }))].map((h) => ({ ...h, t })))
    .sort((a, b) => Number(b.when === "agora") - Number(a.when === "agora") || dados.ctx.criada(b.t.id).localeCompare(dados.ctx.criada(a.t.id))).slice(0, 50);
  if (!itens.length) return <p className="text-muted">Sem atividade.</p>;
  return <ol className="flex flex-col divide-y divide-line">{itens.map((h, i) => <li key={i} className="flex items-start gap-2 py-2"><Avatar name={h.who} /><p className="min-w-0 flex-1"><strong>{h.who}</strong> {h.text} em <button type="button" onClick={() => dados.app.openTask(h.t.id)} className="text-link hover:underline">{h.t.title}</button></p><span className="text-xs text-faint">{h.when}</span></li>)}</ol>;
}
